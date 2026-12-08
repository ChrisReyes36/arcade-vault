"use client";

import { useState, useTransition } from "react";
import { sendContactMessage, type ContactResult } from "@/app/acerca-de/actions";

type ErrorReason = Extract<ContactResult, { ok: false }>["reason"];

// Mismos límites que valida el servidor en app/acerca-de/actions.ts.
// Allí no se pueden exportar (archivo "use server"), así que se repiten aquí.
const NAME_MAX = 80;
const EMAIL_MAX = 254;
const MSG_MAX = 2000;

const ERROR_TEXT: Record<ErrorReason, string> = {
  invalid: "[ERROR] Revisa los campos e inténtalo de nuevo.",
  failed: "[ERROR] No se pudo enviar el mensaje. Inténtalo de nuevo más tarde.",
};

const EMPTY_FORM = { name: "", email: "", msg: "" };

export default function ContactForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sent, setSent] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [error, setError] = useState<ErrorReason | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    if (!form.name.trim() || !form.email.trim() || !form.msg.trim()) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }

    // Lee los campos del DOM (incluido el honeypot "website"). No se usa
    // <form action> para que React no vacíe los campos si el envío falla.
    const data = new FormData(e.currentTarget);
    const name = form.name.trim();
    setError(null);

    startTransition(async () => {
      let result: ContactResult;
      try {
        result = await sendContactMessage(data);
      } catch {
        // La llamada a la acción falló antes de llegar al servidor (sin conexión).
        result = { ok: false, reason: "failed" };
      }
      // Las actualizaciones tras un await se marcan de nuevo como transición.
      startTransition(() => {
        if (result.ok) setSent(name);
        else setError(result.reason);
      });
    });
  };

  return (
    <form className={"contact-form" + (shake ? " shake" : "")} onSubmit={onSubmit}>
      {!sent ? (
        <>
          <div className="field">
            <label>NOMBRE</label>
            <input
              name="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="px_kai"
              maxLength={NAME_MAX}
            />
          </div>
          <div className="field">
            <label>CORREO ELECTRÓNICO</label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="jugador@vault.gg"
              maxLength={EMAIL_MAX}
            />
          </div>
          <div className="field">
            <label>MENSAJE</label>
            <textarea
              name="msg"
              rows={5}
              value={form.msg}
              onChange={(e) => setForm({ ...form, msg: e.target.value })}
              placeholder="Cuéntanos qué tienes en mente…"
              maxLength={MSG_MAX}
            ></textarea>
          </div>

          {/* Honeypot: los humanos no lo ven; si llega relleno, el servidor lo descarta. */}
          <div className="hp-field" aria-hidden="true">
            <label>NO RELLENAR</label>
            <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>

          {error && (
            <div className="form-error" role="alert">
              {ERROR_TEXT[error]}
            </div>
          )}
          <button className="btn xl press" type="submit" disabled={pending} style={{ width: "100%" }}>
            {pending ? "▶  ENVIANDO…" : "▶  ENVIAR MENSAJE"}
          </button>
        </>
      ) : (
        <div className="terminal-success">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">VAULT-OS // TERMINAL</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {sent.toUpperCase()}.
              <span className="caret">_</span>
            </div>
            <div style={{ marginTop: 18 }}>
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setSent(null);
                  setError(null);
                  setForm(EMPTY_FORM);
                }}
              >
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
