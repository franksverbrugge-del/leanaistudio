import { BELMOMENTEN, LEAD_TYPES, ONDERWERPEN, type LeadType } from "@/content/lead";

/*
  Server-side controle van een aanvraag. Vertrouwt niets van de client:
  alles wordt opgeschoond, ingekort en gecontroleerd.
*/

export interface Lead {
  type: LeadType;
  naam: string;
  bedrijf: string;
  email: string;
  telefoon: string;
  website: string;
  onderwerp: string;
  bericht: string;
  belmoment: string;
  scan: string;
}

const MAX: Record<Exclude<keyof Lead, "type">, number> = {
  naam: 100,
  bedrijf: 150,
  email: 254,
  telefoon: 30,
  website: 300,
  onderwerp: 100,
  bericht: 4000,
  belmoment: 50,
  scan: 4000,
};

// Stuurtekens eruit (behalve regeleinde en tab in lange tekstvelden).
const CONTROL_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const CONTROL_SINGLELINE = /[\u0000-\u001F\u007F]+/g;

function text(value: unknown, multiline = false): string {
  if (typeof value !== "string") return "";
  const normalized = value.normalize("NFC").replace(/\r\n?/g, "\n");
  return multiline
    ? normalized.replace(CONTROL_MULTILINE, "").trim()
    : normalized.replace(CONTROL_SINGLELINE, " ").replace(/\s+/g, " ").trim();
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const PHONE = /^\+?[\d\s().-]{6,30}$/;

function normalizeUrl(raw: string): string | null {
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withProtocol);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export type ValidationResult =
  | { ok: true; lead: Lead }
  | { ok: false; fields: Record<string, string> };

export function validateLead(body: Record<string, unknown>): ValidationResult {
  const type: LeadType = LEAD_TYPES.includes(body.type as LeadType)
    ? (body.type as LeadType)
    : "contact";

  const lead: Lead = {
    type,
    naam: text(body.naam),
    bedrijf: text(body.bedrijf),
    email: text(body.email).toLowerCase(),
    telefoon: text(body.telefoon),
    website: text(body.website),
    onderwerp: text(body.onderwerp),
    bericht: text(body.bericht, true),
    belmoment: text(body.belmoment),
    scan: text(body.scan, true),
  };

  const fields: Record<string, string> = {};

  if (lead.naam.length < 2) fields.naam = "Vul je naam in.";
  if (!lead.email) fields.email = "Vul je e-mailadres in.";
  else if (lead.email.length > MAX.email || !EMAIL.test(lead.email))
    fields.email = "Dit e-mailadres lijkt niet te kloppen.";
  if (lead.telefoon && !PHONE.test(lead.telefoon))
    fields.telefoon = "Dit telefoonnummer lijkt niet te kloppen.";

  if (lead.website) {
    const url = normalizeUrl(lead.website);
    if (url) lead.website = url;
    else fields.website = "Dit webadres lijkt niet te kloppen.";
  } else if (type === "websitecheck") {
    fields.website = "Vul het adres van je website in.";
  }

  // Keuzevelden: alleen bekende waarden, anders leeg laten.
  if (!(ONDERWERPEN as readonly string[]).includes(lead.onderwerp)) lead.onderwerp = "";
  if (!(BELMOMENTEN as readonly string[]).includes(lead.belmoment)) lead.belmoment = "";

  for (const [key, max] of Object.entries(MAX) as [keyof typeof MAX, number][]) {
    if (lead[key].length > max && !fields[key]) {
      fields[key] = `Dit veld is te lang (maximaal ${max} tekens).`;
    }
  }

  return Object.keys(fields).length ? { ok: false, fields } : { ok: true, lead };
}

/*
  Eenvoudige inhoudscontrole op spam. Geeft true bij een vrijwel zekere bot.
  Bewust ruim: een echte aanvraag met een of twee links komt er gewoon door.
*/
export function looksLikeSpam(lead: Lead): boolean {
  const links = (s: string) => (s.match(/https?:\/\/|www\./gi) ?? []).length;
  if (links(lead.naam) > 0 || links(lead.bedrijf) > 0) return true;
  if (links(lead.bericht) > 3) return true;
  if (/<a\s+href|\[url=|\[link=/i.test(lead.bericht)) return true;
  return false;
}
