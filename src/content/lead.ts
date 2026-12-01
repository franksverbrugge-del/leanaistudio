/*
  Vaste keuzes van de aanvraagformulieren. Gedeeld door het formulier (client)
  en de controle op de server, zodat beide altijd dezelfde waarden kennen.
  Hier staan geen geheimen: dit bestand komt ook in de browser terecht.
*/

export const LEAD_TYPES = ["contact", "websitecheck", "scan"] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const ONDERWERPEN = [
  "Een nieuwe website",
  "Mijn website vernieuwen",
  "Een webapplicatie of maatwerk",
  "Automatiseren met AI",
  "Beheer of onderhoud",
  "Weet ik nog niet",
] as const;

export const BELMOMENTEN = ["Ochtend", "Middag", "Maakt niet uit", "Liever per mail"] as const;

/** Veldnaam van het verborgen lokveld tegen spambots. */
export const HONEYPOT_FIELD = "bedrijfsnaam_extra";

/** Veldnaam voor de tijd (ms) tussen het tonen en versturen van het formulier. */
export const TIMING_FIELD = "_t";

/** Foutcodes die de server teruggeeft. */
export type LeadErrorCode = "invalid" | "rate_limited" | "delivery" | "bad_request" | "forbidden";

export interface LeadResponse {
  ok: boolean;
  error?: LeadErrorCode;
  /** Per veld een leesbare melding, alleen bij error "invalid". */
  fields?: Record<string, string>;
}
