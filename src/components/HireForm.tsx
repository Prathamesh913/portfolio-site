// HireForm — contact as a terminal-style composer.
//
// The form is written in the site's own language: a command prompt, header
// rows split by the same dividers as the experience list, a quiet bordered
// send. No boxes, no shadows — mono type and hairlines only.
//
// Delivery goes through the same dual-endpoint pattern as the Currently
// section (Vercel /api/contact, then the Netlify function mirror). The
// destination address is intentionally visible in the `to:` row — a form
// that hides where it sends is a form that looks broken.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { play, start, type Handle } from "../lib/portfolio-sound";
import { CmdlineToast, type ToastMessage } from "./CmdlineToast";
import { CONTACT_EMAIL } from "../data/profile";
import { translate, useLang, type Lang } from "../lib/i18n";
import { effectiveReducedMotion } from "../lib/preferences";

const ENDPOINTS = ["/api/contact", "/.netlify/functions/contact"];
const TIMEOUT_MS = 10_000;

type SendState = "idle" | "sending" | "sent" | "error";

function statusText(lang: Lang, state: SendState): string {
  switch (state) {
    case "sending":
      return translate(lang, "hire.sending");
    case "error":
      return translate(lang, "hire.error");
    default:
      return "";
  }
}

export function HireForm() {
  const lang = useLang();
  const [state, setState] = useState<SendState>("idle");
  // The success receipt replaces the composer entirely; focus moves to it so
  // the outcome is announced and the keyboard lands somewhere sensible. On
  // any failure the composer stays exactly as typed — a draft must never be
  // lost to a network error.
  const [receipt, setReceipt] = useState<{ subject: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const swapTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<ToastMessage>(null);
  const receiptRef = useRef<HTMLParagraphElement>(null);
  const sendingCueRef = useRef<Handle | null>(null);

  useEffect(() => {
    if (receipt) receiptRef.current?.focus();
  }, [receipt]);

  useEffect(() => () => {
    if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === "sending") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setState("sending");
    sendingCueRef.current?.release();
    sendingCueRef.current = start("hold", { effect: "whisper" });

    const payload = JSON.stringify({
      from: String(data.get("from") ?? ""),
      subject: String(data.get("subject") ?? ""),
      message: String(data.get("message") ?? ""),
      // Honeypot: bots fill every field. Humans never see this one, so a
      // non-empty value means the submission is discarded server-side.
      trap: String(data.get("trap") ?? ""),
    });

    for (const url of ENDPOINTS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: payload,
          signal: controller.signal,
        });
        if (res.ok) {
          // Receipt replaces the composer; the strip flashes the same event
          // for anyone whose eyes have left the form.
          const subject = String(data.get("subject") ?? "").trim();
          form.reset();
          setState("sent");
          if (effectiveReducedMotion()) {
            setReceipt({ subject });
          } else {
            setLeaving(true);
            swapTimerRef.current = window.setTimeout(() => {
              setReceipt({ subject });
              setLeaving(false);
              swapTimerRef.current = null;
            }, 160);
          }
          setToast({ text: translate(lang, "hire.toastSent"), tone: "info", silent: true });
          sendingCueRef.current?.release();
          sendingCueRef.current = null;
          play("confirm", { variant: "bloom" });
          return;
        }
        // 503 = this endpoint exists but has no mail key; the mirror would
        // answer the same, so stop instead of doubling the wait.
        if (res.status === 503) {
          break;
        }
      } catch {
        // Network/timeout on this endpoint — try the next one.
      } finally {
        clearTimeout(timer);
      }
    }
    sendingCueRef.current?.release();
    sendingCueRef.current = null;
    setState("error");
    setToast({
      text: translate(lang, "hire.toastError"),
      tone: "error",
      silent: true,
    });
    play("deny", { variant: "base" });
  };

  return (
    <section className="hire" aria-label={translate(lang, "contact.aria")}>
      {receipt ? (
        /* Success: the composer is replaced by its own delivery receipt —
           the mechanism reports its outcome, no overlay needed. */
        <div className="hire__receipt" role="status" aria-live="polite">
          <p className="hire__receipt-line" ref={receiptRef} tabIndex={-1}>
            <span className="hire__receipt-prompt" aria-hidden="true">&gt;</span>{" "}
            {translate(lang, "hire.delivered", { email: CONTACT_EMAIL })}
          </p>
          {receipt.subject && <p className="hire__receipt-subject">“{receipt.subject}”</p>}
          <button
            className="hire__again"
            type="button"
            data-pf-sound="press"
            onClick={() => {
              setReceipt(null);
              setState("idle");
            }}
          >
            {translate(lang, "hire.again")}
          </button>
        </div>
      ) : (
        <div className={`hire__swap${leaving ? " is-leaving" : ""}`}>
          <p className="hire__intro">{translate(lang, "hire.intro")}</p>
          <form className="hire__form" onSubmit={onSubmit}>
        <div className="hire__row">
          <span className="hire__label" id="hire-to">{translate(lang, "hire.to")}</span>
          <span className="hire__value" aria-labelledby="hire-to">{CONTACT_EMAIL}</span>
        </div>
        <div className="hire__row">
          <label className="hire__label" htmlFor="hire-from">{translate(lang, "hire.from")}</label>
          <input
            className="hire__input"
            id="hire-from"
            name="from"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            data-pf-sound="scribe"
          />
        </div>
        <div className="hire__row">
          <label className="hire__label" htmlFor="hire-subject">{translate(lang, "hire.subjectLabel")}</label>
          <input
            className="hire__input"
            id="hire-subject"
            name="subject"
            type="text"
            required
            maxLength={120}
            placeholder={translate(lang, "hire.subjectPlaceholder")}
            data-pf-sound="scribe"
          />
        </div>
        <div className="hire__body">
          <label className="sr-only" htmlFor="hire-message">{translate(lang, "hire.messageSr")}</label>
          <textarea
            className="hire__textarea"
            id="hire-message"
            name="message"
            required
            rows={4}
            maxLength={4000}
            placeholder={translate(lang, "hire.messagePlaceholder")}
            data-pf-sound="scribe"
          />
        </div>
        <div className="hire__foot">
          <p className="hire__status" role="status" aria-live="polite">{statusText(lang, state)}</p>
          <button className="hire__send" type="submit" data-pf-sound="press" data-pf-release disabled={state === "sending"}>
            {translate(lang, "hire.send")}
          </button>
        </div>
        <input className="hire__trap" type="text" name="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        </form>
        </div>
      )}

      <CmdlineToast message={toast} />
    </section>
  );
}
