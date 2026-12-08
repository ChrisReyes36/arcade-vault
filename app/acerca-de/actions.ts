"use server";

import { Resend } from "resend";

// Resultado de la acción. El visitante solo recibe un motivo genérico;
// la causa real de un fallo se registra con console.error en el servidor.
export type ContactResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "failed" };

// Límites del formulario. Un archivo "use server" solo puede exportar funciones
// async, así que el cliente no puede importarlos: si cambian, actualizar también
// los maxLength de components/contact-form.tsx.
const NAME_MAX = 80;
const EMAIL_MAX = 254;
const MSG_MAX = 2000;

const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FAILED: ContactResult = { ok: false, reason: "failed" };
const INVALID: ContactResult = { ok: false, reason: "invalid" };

function text(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

// Una Server Action es un endpoint POST al que se puede llamar sin pasar por
// el navegador: todo se valida aquí, sin fiarse de los maxLength del cliente.
export async function sendContactMessage(formData: FormData): Promise<ContactResult> {
  // Honeypot: un humano no ve el campo "website"; si llega relleno es un bot.
  // Se responde éxito para no darle pistas, pero no se envía nada.
  const trap = formData.get("website");
  if (trap && (typeof trap !== "string" || trap.trim() !== "")) return { ok: true };

  // Los saltos de línea del nombre se eliminan: el nombre va en el asunto del correo.
  const name = text(formData, "name")?.replace(/[\r\n]+/g, " ").trim();
  const email = text(formData, "email")?.trim();
  const msg = text(formData, "msg")?.trim();

  if (!name || !email || !msg) return INVALID;
  if (name.length > NAME_MAX || email.length > EMAIL_MAX || msg.length > MSG_MAX) return INVALID;
  if (!EMAIL_RE.test(email)) return INVALID;

  // Las variables se leen aquí, no a nivel de módulo, para que el build no dependa de ellas.
  // Un valor vacío (por ejemplo CONTACT_FROM_EMAIL= copiado de .env.example) cuenta como no definido.
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.CONTACT_TO_EMAIL?.trim();
  const from = process.env.CONTACT_FROM_EMAIL?.trim() || DEFAULT_FROM;

  if (!apiKey || !to) {
    const missing = [!apiKey && "RESEND_API_KEY", !to && "CONTACT_TO_EMAIL"].filter(Boolean);
    console.error(`[contacto] Falta configuración: define ${missing.join(" y ")} en .env.local.`);
    return FAILED;
  }

  try {
    // Resend lanza en el constructor si no hay key, por eso se instancia aquí dentro.
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\n\n${msg}`,
    });

    if (error) {
      console.error("[contacto] Resend rechazó el envío:", error);
      return FAILED;
    }
  } catch (err) {
    console.error("[contacto] Error inesperado al enviar con Resend:", err);
    return FAILED;
  }

  return { ok: true };
}
