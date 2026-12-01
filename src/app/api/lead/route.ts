import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { HONEYPOT_FIELD, TIMING_FIELD, type LeadErrorCode, type LeadResponse } from "@/content/lead";
import { looksLikeSpam, validateLead, type Lead } from "@/lib/lead-validation";
import { sendLeadNotification } from "@/lib/lead-email";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/*
  Ontvangt aanvragen van het contactformulier, de websitecheck en de automatiseringsscan.

  Volgorde:
  1. Basiscontroles: JSON, maximale grootte, herkomst (Origin) en rate limit per IP.
  2. Spamfilters: lokveld (honeypot), te snel ingevuld, linkspam. Bots krijgen een
     nep-succes terug, zodat ze niet leren wat ze anders moeten doen.
  3. Validatie per veld. Fouten gaan per veld terug naar het formulier.
  4. Opslaan in Supabase (tabel leads) als reservekopie, als dat is ingesteld.
  5. Meldingsmail via Resend naar NOTIFICATION_EMAIL, met Reply-To op de bezoeker.
     Lukt de mail niet, dan krijgt de bezoeker een foutmelding met alternatieven.

  RESEND_API_KEY wordt alleen hier op de server gelezen en komt nooit in de browser.
*/

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const MAX_BODY_BYTES = 20_000;
const MIN_FILL_MS = 2_500;
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;

function reply(status: number, error?: LeadErrorCode, extra?: Partial<LeadResponse>, headers?: Record<string, string>) {
  const body: LeadResponse = error ? { ok: false, error, ...extra } : { ok: true };
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

function allowedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const add = (h: string | null | undefined) => {
    if (!h) return;
    hosts.add(h);
    hosts.add(h.startsWith("www.") ? h.slice(4) : `www.${h}`);
  };
  add(request.headers.get("host"));
  add(request.headers.get("x-forwarded-host"));
  try {
    add(new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://leanaistudio.nl").host);
  } catch {
    // ongeldige NEXT_PUBLIC_SITE_URL: dan alleen de host van het verzoek
  }
  return hosts;
}

function sourcePage(request: Request, hosts: Set<string>): string {
  const referer = request.headers.get("referer");
  if (!referer) return "het formulier";
  try {
    const url = new URL(referer);
    return hosts.has(url.host) ? url.pathname : "het formulier";
  } catch {
    return "het formulier";
  }
}

async function storeLead(lead: Lead): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { error } = await supabase.from("leads").insert({ ...lead });
    if (error) console.error("[lead] Opslaan in Supabase mislukt:", error.message);
    return !error;
  } catch (err) {
    console.error("[lead] Opslaan in Supabase mislukt:", err);
    return false;
  }
}

export async function POST(request: Request) {
  // 1. Basiscontroles
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return reply(415, "bad_request");
  }
  const declaredSize = Number(request.headers.get("content-length") ?? 0);
  if (declaredSize > MAX_BODY_BYTES) return reply(413, "bad_request");

  const hosts = allowedHosts(request);
  const origin = request.headers.get("origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      // ongeldige origin valt hieronder af
    }
    if (!hosts.has(originHost)) return reply(403, "forbidden");
  }

  const limit = rateLimit(`lead:${clientIp(request)}`, RATE_LIMIT, RATE_WINDOW_MS);
  if (!limit.allowed) {
    return reply(429, "rate_limited", undefined, { "Retry-After": String(limit.retryAfterSeconds) });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return reply(413, "bad_request");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply(400, "bad_request");
    body = parsed as Record<string, unknown>;
  } catch {
    return reply(400, "bad_request");
  }

  // 2. Spamfilters: stil afwijzen
  const honeypot = body[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim()) {
    console.info("[lead] Spam afgevangen: lokveld ingevuld");
    return reply(200);
  }
  const fillTime = Number(body[TIMING_FIELD]);
  if (!Number.isFinite(fillTime) || fillTime < MIN_FILL_MS) {
    console.info("[lead] Spam afgevangen: formulier te snel of zonder tijdmeting verstuurd");
    return reply(200);
  }

  // 3. Validatie
  const result = validateLead(body);
  if (!result.ok) return reply(422, "invalid", { fields: result.fields });
  const lead = result.lead;

  if (looksLikeSpam(lead)) {
    console.info("[lead] Spam afgevangen: inhoud");
    return reply(200);
  }

  // 4. Reservekopie en 5. melding, tegelijk
  const meta = { page: sourcePage(request, hosts), receivedAt: new Date() };
  const [stored, mail] = await Promise.all([storeLead(lead), sendLeadNotification(lead, meta)]);

  if (!mail.ok) {
    console.error(`[lead] Mail versturen mislukt (${mail.reason}). Opgeslagen in Supabase: ${stored ? "ja" : "nee"}`);
    return reply(502, "delivery");
  }

  console.info(`[lead] Aanvraag verstuurd (${lead.type}), Resend id ${mail.id}`);
  return reply(200);
}
