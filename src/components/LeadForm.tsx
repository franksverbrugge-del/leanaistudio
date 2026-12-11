"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { company } from "@/content/site";
import { BELMOMENTEN, HONEYPOT_FIELD, ONDERWERPEN } from "@/content/lead";
import { submitLead } from "@/lib/submit-lead";

type Variant = "contact" | "websitecheck";
type Status = "idle" | "sending" | "done" | "error";

const inputClass =
  "mt-1.5 block w-full rounded-lg border border-line-strong bg-surface px-3.5 py-3 text-base text-ink placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span id={id} className="mt-1.5 block text-sm font-normal text-red-700">
      {message}
    </span>
  );
}

export default function LeadForm({ variant = "contact" }: { variant?: Variant }) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const startedAt = useRef(0);
  const doneRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const isCheck = variant === "websitecheck";

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  // Na versturen de melding in beeld brengen, ook op mobiel waar die buiten beeld kan vallen.
  useEffect(() => {
    const target = status === "done" ? doneRef.current : status === "error" ? errorRef.current : null;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  }, [status]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setFieldErrors({});
    const form = new FormData(e.currentTarget);
    const payload: Record<string, string> = { type: variant };
    form.forEach((value, key) => {
      if (typeof value === "string") payload[key] = value.trim();
    });
    const result = await submitLead(payload, startedAt.current);
    if (result.ok) {
      setStatus("done");
    } else {
      setErrorMessage(result.message);
      setFieldErrors(result.fields);
      setStatus("error");
    }
  }

  const invalid = (name: string) =>
    fieldErrors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-fout` } : {};

  if (status === "done") {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        style={{ outline: "none" }}
        className="rounded-2xl border border-accent/30 bg-accent-soft/60 p-8"
      >
        <p className="font-display text-2xl font-semibold text-ink">Dank je, we hebben het ontvangen.</p>
        <p className="mt-3 leading-relaxed text-ink-soft">
          {isCheck
            ? "Binnen twee werkdagen krijg je van ons een persoonlijke video met de drie grootste verbeterpunten voor je website."
            : "We nemen binnen één werkdag contact met je op, op het moment dat jij hebt aangegeven."}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate={false}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-ink">
          Naam <span className="text-accent">*</span>
          <input name="naam" required minLength={2} maxLength={100} autoComplete="name" className={inputClass} {...invalid("naam")} />
          <FieldError id="naam-fout" message={fieldErrors.naam} />
        </label>
        <label className="block text-sm font-medium text-ink">
          Bedrijf
          <input name="bedrijf" maxLength={150} autoComplete="organization" className={inputClass} {...invalid("bedrijf")} />
          <FieldError id="bedrijf-fout" message={fieldErrors.bedrijf} />
        </label>
        <label className="block text-sm font-medium text-ink">
          E-mail <span className="text-accent">*</span>
          <input name="email" type="email" required maxLength={254} autoComplete="email" className={inputClass} {...invalid("email")} />
          <FieldError id="email-fout" message={fieldErrors.email} />
        </label>
        <label className="block text-sm font-medium text-ink">
          Telefoon
          <input name="telefoon" type="tel" maxLength={30} autoComplete="tel" className={inputClass} {...invalid("telefoon")} />
          <FieldError id="telefoon-fout" message={fieldErrors.telefoon} />
        </label>
      </div>

      {isCheck ? (
        <label className="block text-sm font-medium text-ink">
          Adres van je website <span className="text-accent">*</span>
          <input
            name="website"
            type="url"
            required
            maxLength={300}
            placeholder="https://www.jouwbedrijf.nl"
            className={inputClass}
            {...invalid("website")}
          />
          <FieldError id="website-fout" message={fieldErrors.website} />
        </label>
      ) : (
        <label className="block text-sm font-medium text-ink">
          Waar gaat het over?
          <select name="onderwerp" className={inputClass} defaultValue="Weet ik nog niet">
            {ONDERWERPEN.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      )}

      <label className="block text-sm font-medium text-ink">
        {isCheck ? "Wat wil je dat je website oplevert?" : "Vertel kort waar je mee zit"}
        <textarea
          name="bericht"
          rows={4}
          maxLength={4000}
          className={inputClass}
          {...invalid("bericht")}
          placeholder={
            isCheck
              ? "Bijvoorbeeld: meer offerteaanvragen, beter gevonden worden in de regio"
              : "Bijvoorbeeld: onze site is verouderd, of we zijn veel tijd kwijt aan offertes"
          }
        />
        <FieldError id="bericht-fout" message={fieldErrors.bericht} />
      </label>

      {!isCheck && (
        <fieldset>
          <legend className="text-sm font-medium text-ink">Wanneer mogen we je bellen?</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {BELMOMENTEN.map((opt, i) => (
              <label
                key={opt}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
              >
                <input type="radio" name="belmoment" value={opt} defaultChecked={i === 2} className="accent-accent" />
                {opt}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* Honeypot tegen spam: mensen zien dit veld niet */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Laat dit leeg
          <input name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <p className="text-sm leading-relaxed text-muted">
        We gebruiken je gegevens alleen om contact met je op te nemen over je vraag. Lees
        onze{" "}
        <Link href="/privacy" className="text-ink underline underline-offset-4">
          privacyverklaring
        </Link>
        .
      </p>

      {status === "error" && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          style={{ outline: "none" }}
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMessage} Probeer het nog eens, of mail direct naar{" "}
          <a href={`mailto:${company.email}`} className="font-semibold underline">
            {company.email}
          </a>
          {company.phone ? ` of bel ${company.phone}` : ""}.
        </p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="inline-flex w-full items-center justify-center rounded-lg bg-accent px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-accent-dark disabled:opacity-60 sm:w-auto"
      >
        {status === "sending"
          ? "Bezig met versturen..."
          : isCheck
            ? "Vraag de gratis websitecheck aan"
            : "Verstuur, we bellen je terug"}
      </button>
    </form>
  );
}
