import type { Lead } from "@/lib/lead-validation";
import type { LeadType } from "@/content/lead";

/*
  Meldingsmail van een nieuwe aanvraag, verstuurd via de Resend API.
  Alleen server-side gebruiken: leest RESEND_API_KEY en NOTIFICATION_EMAIL.
*/

const FROM = "Lean AI Studio <noreply@leanaistudio.nl>";
const SUBJECT = "Nieuwe aanvraag via LeanAIStudio.nl";
const RESEND_URL = "https://api.resend.com/emails";

const TYPE_LABEL: Record<LeadType, string> = {
  contact: "Contactformulier",
  websitecheck: "Gratis websitecheck",
  scan: "Automatiseringsscan",
};

const FIELD_LABEL: [keyof Lead, string][] = [
  ["naam", "Naam"],
  ["bedrijf", "Bedrijf"],
  ["email", "E-mail"],
  ["telefoon", "Telefoon"],
  ["website", "Website"],
  ["onderwerp", "Onderwerp"],
  ["belmoment", "Terugbellen"],
];

const C = {
  paper: "#f7f5f0",
  surface: "#ffffff",
  ink: "#0f172a",
  inkSoft: "#334155",
  muted: "#55606e",
  line: "#e3dfd5",
  accent: "#2563eb",
  accentSoft: "#e8eefc",
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export interface LeadMeta {
  page: string;
  receivedAt: Date;
}

/** Ontvangers uit NOTIFICATION_EMAIL, kommagescheiden. Ongeldige adressen vallen af. */
export function notificationRecipients(): string[] {
  const raw = process.env.NOTIFICATION_EMAIL || process.env.LEAD_TO_EMAIL || "";
  const list = raw
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
  return [...new Set(list)].slice(0, 50);
}

export function leadSubject(lead: Lead): string {
  return lead.bedrijf ? `${SUBJECT}: ${lead.bedrijf}` : SUBJECT;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("nl-NL", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Europe/Amsterdam",
  }).format(d);
}

function fieldValueHtml(key: keyof Lead, value: string): string {
  if (key === "email")
    return `<a href="mailto:${esc(value)}" style="color:${C.accent};text-decoration:none">${esc(value)}</a>`;
  if (key === "telefoon")
    return `<a href="tel:${esc(value.replace(/[^\d+]/g, ""))}" style="color:${C.accent};text-decoration:none">${esc(value)}</a>`;
  if (key === "website")
    return `<a href="${esc(value)}" style="color:${C.accent};text-decoration:none">${esc(value)}</a>`;
  return esc(value);
}

function button(href: string, label: string, primary: boolean): string {
  const bg = primary ? C.accent : C.surface;
  const fg = primary ? "#ffffff" : C.ink;
  const border = primary ? C.accent : C.line;
  return `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 18px;border-radius:8px;border:1px solid ${border};background:${bg};color:${fg};font-family:${FONT};font-size:14px;font-weight:600;text-decoration:none">${esc(label)}</a>`;
}

function textBlock(title: string, body: string): string {
  return `
    <tr><td style="padding:8px 32px 0">
      <p style="margin:0 0 8px;font-family:${FONT};font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:${C.muted}">${esc(title)}</p>
      <div style="padding:16px 18px;border-radius:10px;background:${C.paper};border:1px solid ${C.line};font-family:${FONT};font-size:15px;line-height:1.6;color:${C.ink};white-space:pre-wrap;word-break:break-word">${esc(body)}</div>
    </td></tr>`;
}

export function leadHtml(lead: Lead, meta: LeadMeta): string {
  const rows = FIELD_LABEL.filter(([key]) => lead[key])
    .map(
      ([key, label]) => `
        <tr>
          <td style="padding:10px 16px 10px 0;border-bottom:1px solid ${C.line};width:130px;vertical-align:top;font-family:${FONT};font-size:14px;color:${C.muted}">${label}</td>
          <td style="padding:10px 0;border-bottom:1px solid ${C.line};vertical-align:top;font-family:${FONT};font-size:15px;color:${C.ink};word-break:break-word">${fieldValueHtml(key, lead[key])}</td>
        </tr>`,
    )
    .join("");

  const replySubject = `Re: ${leadSubject(lead)}`;
  const buttons = [
    button(`mailto:${lead.email}?subject=${encodeURIComponent(replySubject)}`, `Beantwoord ${lead.naam.split(" ")[0]}`, true),
    lead.telefoon ? button(`tel:${lead.telefoon.replace(/[^\d+]/g, "")}`, `Bel ${lead.telefoon}`, false) : "",
  ].join("");

  const preheader = [lead.naam, lead.bedrijf, lead.onderwerp].filter(Boolean).join(", ");

  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(leadSubject(lead))}</title>
</head>
<body style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}">
  <tr><td align="center" style="padding:32px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${C.surface};border:1px solid ${C.line};border-radius:14px;overflow:hidden">
      <tr><td style="background:${C.ink};padding:20px 32px">
        <span style="font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff">Lean AI Studio</span>
      </td></tr>
      <tr><td style="padding:28px 32px 4px">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${C.accentSoft};font-family:${FONT};font-size:12px;font-weight:600;color:${C.accent}">${TYPE_LABEL[lead.type]}</span>
        <h1 style="margin:14px 0 4px;font-family:${FONT};font-size:22px;line-height:1.3;color:${C.ink}">Nieuwe aanvraag${lead.bedrijf ? ` van ${esc(lead.bedrijf)}` : ""}</h1>
        <p style="margin:0;font-family:${FONT};font-size:14px;color:${C.muted}">${esc(formatDate(meta.receivedAt))}</p>
      </td></tr>
      <tr><td style="padding:16px 32px 8px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
      </td></tr>
      ${lead.bericht ? textBlock("Bericht", lead.bericht) : ""}
      ${lead.scan ? textBlock("Antwoorden uit de scan", lead.scan) : ""}
      <tr><td style="padding:24px 32px 20px">${buttons}</td></tr>
      <tr><td style="padding:16px 32px 24px;border-top:1px solid ${C.line};font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted}">
        Verstuurd via ${esc(meta.page)} op leanaistudio.nl. Antwoorden op deze mail gaat direct naar ${esc(lead.email)}.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export function leadText(lead: Lead, meta: LeadMeta): string {
  const lines = [
    `${leadSubject(lead)}`,
    `${TYPE_LABEL[lead.type]}, ${formatDate(meta.receivedAt)}`,
    "",
    ...FIELD_LABEL.filter(([key]) => lead[key]).map(([key, label]) => `${label}: ${lead[key]}`),
  ];
  if (lead.bericht) lines.push("", "Bericht:", lead.bericht);
  if (lead.scan) lines.push("", "Antwoorden uit de scan:", lead.scan);
  lines.push("", `Verstuurd via ${meta.page} op leanaistudio.nl.`);
  return lines.join("\n");
}

export type SendResult = { ok: true; id: string } | { ok: false; reason: string };

export async function sendLeadNotification(lead: Lead, meta: LeadMeta): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: "RESEND_API_KEY ontbreekt" };
  const to = notificationRecipients();
  if (!to.length) return { ok: false, reason: "NOTIFICATION_EMAIL ontbreekt of is ongeldig" };

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to,
        reply_to: lead.email,
        subject: leadSubject(lead),
        html: leadHtml(lead, meta),
        text: leadText(lead, meta),
        tags: [{ name: "type", value: lead.type }],
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
    if (!res.ok || !data.id) {
      return { ok: false, reason: `Resend ${res.status}: ${data.name ?? ""} ${data.message ?? ""}`.trim() };
    }
    return { ok: true, id: data.id };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}
