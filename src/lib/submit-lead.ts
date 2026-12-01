import { TIMING_FIELD, type LeadResponse } from "@/content/lead";

/*
  Verstuurt een aanvraag naar /api/lead vanuit de browser en vertaalt het antwoord
  naar iets wat het formulier kan tonen. Bevat geen geheimen.
*/

export type SubmitResult =
  | { ok: true }
  | { ok: false; message: string; fields: Record<string, string> };

const MESSAGES: Record<string, string> = {
  rate_limited:
    "Je hebt in korte tijd al een paar aanvragen verstuurd. Wacht een paar minuten.",
  invalid: "Een paar velden kloppen nog niet. Kijk ze even na.",
  delivery: "Je aanvraag kwam niet bij ons aan door een storing aan onze kant.",
  default: "Er ging iets mis bij het versturen.",
};

export async function submitLead(
  payload: Record<string, string>,
  startedAt: number,
): Promise<SubmitResult> {
  try {
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, [TIMING_FIELD]: Date.now() - startedAt }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<LeadResponse>;
    if (res.ok && data.ok) return { ok: true };
    return {
      ok: false,
      message: MESSAGES[data.error ?? ""] ?? MESSAGES.default,
      fields: data.fields ?? {},
    };
  } catch {
    return {
      ok: false,
      message: "Er ging iets mis bij het versturen. Controleer je internetverbinding.",
      fields: {},
    };
  }
}
