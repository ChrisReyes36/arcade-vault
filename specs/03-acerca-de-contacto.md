# SPEC 03 — Acerca de y formulario de contacto con Resend

> **Status:** Aprobado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-12-08
> **Objective:** Implementar en `/acerca-de` la página "Acerca de" de `references/templates/home-about/about.jsx`, con un formulario de contacto que envía el mensaje por correo con Resend desde una Server Action.

---

## Por qué existe esta spec

SPEC 02 portó el Home del template `references/templates/home-about/` y dejó fuera "Acerca de" y su enlace del nav "para no dejar un enlace roto". Esta spec cierra ese pendiente: agrega la página, el enlace y el envío real del formulario de contacto.

Es la primera funcionalidad con servidor y servicio externo del proyecto: introduce una Server Action, la dependencia `resend` y variables de entorno. Además modifica un criterio de SPEC 02: el nav pasa de Inicio · Biblioteca · Salón de la Fama a Inicio · Biblioteca · Salón de la Fama · Acerca de.

El template solo simula el envío (`setSent(name)`). Aquí el envío es real, por lo que aparecen estados que el template no tiene (envío en curso y error). Todo lo demás se porta tal cual.

---

## Alcance

**Dentro:**

- Página `app/acerca-de/page.tsx` (server component) con las secciones del template, en este orden: hero "ACERCA DE ARCADE VAULT" con misión y 3 destacados, divisor de píxeles, y sección "CONTÁCTANOS" con texto de introducción, 3 avisos y formulario.
- Formulario `components/contact-form.tsx` (client) con NOMBRE, CORREO ELECTRÓNICO y MENSAJE; validación de campos vacíos con sacudida (`shake`) y pantalla de éxito tipo terminal "VAULT-OS // TERMINAL", como en `about.jsx`.
- Server Action `sendContactMessage` en `app/acerca-de/actions.ts` que valida los datos en el servidor y envía un correo de texto plano con Resend al equipo, con `replyTo` del visitante.
- Estados nuevos respecto al template: botón "ENVIANDO…" deshabilitado durante el envío y línea de error dentro del formulario (con los valores conservados) cuando el envío falla.
- Protección anti-spam: campo honeypot oculto y límites de longitud validados en servidor.
- Iconos `HEART`, `BROWSER` y `PLANT` en `components/about-art.tsx`, copiados del template.
- Enlace "Acerca de" en el nav de escritorio y en el panel móvil, activo en `/acerca-de`.
- Estilos del bloque "ABOUT PAGE" portados a `app/globals.css` desde `references/templates/home-about/styles.css`, más los estilos de los estados nuevos y el soporte de `prefers-reduced-motion`.
- Reutilizar `components/reveal-observer.tsx` de SPEC 02 para la animación `.reveal`.
- Dependencia `resend`, y `.env.example` versionado con las variables `RESEND_API_KEY`, `CONTACT_TO_EMAIL` y `CONTACT_FROM_EMAIL`.
- Diseño de UI guiado por `/frontend-design` y por el template como referencia visual.

**Fuera de alcance (para futuras specs):**

- Correo de confirmación al visitante.
- Guardar los mensajes (base de datos, `localStorage` o bandeja en la app).
- Rate limiting, CAPTCHA (Turnstile, reCAPTCHA) o cualquier servicio anti-abuso externo.
- Plantilla HTML o React Email para el correo.
- Verificar un dominio propio en Resend (tarea operativa; esta spec solo deja el remitente configurable).
- Funcionamiento del formulario sin JavaScript (mejora progresiva).
- Enlace a "Acerca de" en el footer.
- Autenticación real y sistema de créditos.
- Tests automatizados (no hay runner configurado).

---

## Modelo de datos

La feature no agrega datos persistentes. Define el contrato de la Server Action, los límites de validación y las variables de entorno.

```ts
// app/acerca-de/actions.ts ("use server")
export type ContactResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "failed" };

// FormData esperado: name, email, msg, website (honeypot, debe venir vacío)
export async function sendContactMessage(formData: FormData): Promise<ContactResult>;
```

Límites (constantes en `actions.ts`; el cliente usa los mismos valores en `maxLength`):

| Campo   | Regla                                              |
| ------- | -------------------------------------------------- |
| `name`  | Tras `trim()`, de 1 a 80 caracteres                |
| `email` | Tras `trim()`, de 1 a 254 caracteres, formato válido |
| `msg`   | Tras `trim()`, de 1 a 2000 caracteres              |

Variables de entorno (solo servidor, sin prefijo `NEXT_PUBLIC_`):

| Variable             | Uso                                                               | Valor por defecto                      |
| -------------------- | ----------------------------------------------------------------- | -------------------------------------- |
| `RESEND_API_KEY`     | API key de Resend                                                 | Ninguno; la proporciona el usuario después |
| `CONTACT_TO_EMAIL`   | Destinatario de los mensajes                                      | Ninguno                                |
| `CONTACT_FROM_EMAIL` | Remitente                                                         | `Arcade Vault <onboarding@resend.dev>` |

Correo enviado (texto plano):

- Asunto: `[Arcade Vault] Mensaje de <nombre>`, con los saltos de línea del nombre eliminados.
- `replyTo`: el correo del visitante.
- Cuerpo: líneas `Nombre:` y `Correo:` seguidas del mensaje.

Convenciones:

- El visitante nunca ve la causa real de un fallo; solo `reason: "failed"` o `"invalid"`. La causa se registra con `console.error` en el servidor.
- Un honeypot relleno devuelve `{ ok: true }` sin llamar a Resend.
- El cliente traduce `reason` a texto: `"invalid"` → "[ERROR] Revisa los campos e inténtalo de nuevo."; `"failed"` → "[ERROR] No se pudo enviar el mensaje. Inténtalo de nuevo más tarde."

---

## Plan de implementación

Antes de escribir código Next.js, leer las guías relevantes en `node_modules/next/dist/docs/`: `01-app/01-getting-started/07-mutating-data.md`, `01-app/02-guides/forms.md`, `01-app/02-guides/environment-variables.md` y lo referente a `cacheComponents`.

1. Instalar `resend` con `npm install resend`. Crear `.env.example` con las tres variables sin valor y agregar `!.env.example` a `.gitignore`. Verificar con `npm run build` y con `git check-ignore .env.local` (debe seguir ignorado).
2. Portar a `app/globals.css` el bloque "ABOUT PAGE" de `references/templates/home-about/styles.css` (incluye `.btn.press:active`, `.terminal-success` y `.term-*`). Agregar estilos propios: `.btn:disabled` (opacidad reducida y cursor `not-allowed`), `.form-error` (línea de error al estilo terminal, color magenta) y `.hp-field` (honeypot fuera de pantalla). Ampliar el bloque `@media (prefers-reduced-motion: reduce)` existente para quitar la animación de `.div-pixels span`, `.contact-form.shake`, `.term-body .caret` y `.about.fade-in`. Verificar con `npm run build`.
3. Crear `components/about-art.tsx` con `HighlightIcon` (`HEART`, `BROWSER`, `PLANT`), copiado del template. Sin estado ni `"use client"`.
4. Crear `app/acerca-de/actions.ts` con `sendContactMessage`: ignora el honeypot, valida y recorta los campos con los límites del modelo de datos, lee las variables de entorno dentro de la función, instancia `Resend` dentro de la función y envía con `resend.emails.send`. Si falta `RESEND_API_KEY` o `CONTACT_TO_EMAIL`, o Resend devuelve `error`, registra la causa con `console.error` y devuelve `{ ok: false, reason: "failed" }`. Verificar con `npx tsc --noEmit` el nombre del campo `replyTo` contra los tipos del paquete instalado.
5. Crear `components/contact-form.tsx` (client) portando el formulario de `about.jsx`: estado controlado `{ name, email, msg }`, `sent`, `shake`, validación de campos vacíos con sacudida de 400 ms, pantalla de éxito con `GRACIAS, <NOMBRE EN MAYÚSCULAS>.` y botón "ENVIAR OTRO MENSAJE". Agregar: `maxLength` en los tres campos, input honeypot `website` con `tabIndex={-1}`, `autoComplete="off"` y `aria-hidden`, y `useTransition` para llamar a `sendContactMessage(formData)` desde `onSubmit` (no con `<form action>`, para que React no vacíe los campos al fallar). Durante el envío el botón muestra "▶  ENVIANDO…" y queda deshabilitado; si `ok` es `false` se muestra la línea `.form-error` sobre el botón y se conservan los valores.
6. Crear `app/acerca-de/page.tsx` (server component) con la estructura del template dentro de `<div className="about fade-in">`: hero con kicker "▸ ACERCA DE", título, misión y los 3 destacados; divisor con 24 píxeles; sección de contacto con intro, los 3 avisos y `<ContactForm />`. Agregar `<RevealObserver />` y un `<noscript>` con `<style>{".reveal { opacity: 1; transform: none; }"}</style>`, igual que el Home. Los textos son literales del componente. La ruta ya es accesible por URL.
7. Actualizar `components/nav.tsx`: agregar "Acerca de" (`/acerca-de`, activo cuando `pathname.startsWith("/acerca-de")`) después de "Salón de la Fama" en escritorio y, en el panel móvil, antes de "Iniciar Sesión".
8. Revisar `/acerca-de` en 375 px, 768 px y 1280 px con Playwright, guardando screenshots en `.playwright-screenshots/`, y compararla a 1280 px con el About del template renderizado desde `references/templates/home-about/arcade-vault-standalone.html`. Revisar también con `prefers-reduced-motion: reduce` emulado. Ajustar `app/globals.css` solo si hay desbordes, solapes o clases faltantes.
9. Verificar el envío con Playwright. Sin `.env.local`: el formulario muestra el error y conserva los valores. Con una `RESEND_API_KEY` y `CONTACT_TO_EMAIL` reales en `.env.local` (las proporciona el usuario): llega el correo. Si al implementar no hay key disponible, dejar sin marcar los criterios de envío real y decirlo en el resumen final.
10. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores y sin `RESEND_API_KEY` definida.
- [ ] `/acerca-de` muestra, en orden, "ACERCA DE ARCADE VAULT", los 3 destacados, el divisor, "CONTÁCTANOS" con sus 3 avisos y el formulario con NOMBRE, CORREO ELECTRÓNICO, MENSAJE y "▶  ENVIAR MENSAJE".
- [ ] Los textos visibles de `/acerca-de` coinciden literalmente con los de `about.jsx`, salvo los estados nuevos de envío y error.
- [ ] A 1280 px, la página no muestra diferencias de layout, tipografía ni color respecto al About del template, más allá de los estados nuevos.
- [ ] El nav muestra Inicio, Biblioteca, Salón de la Fama y Acerca de; "Acerca de" está activo solo en `/acerca-de`.
- [ ] El panel móvil muestra Inicio, Biblioteca, Salón de la Fama, Acerca de e Iniciar Sesión.
- [ ] Enviar con cualquiera de los tres campos vacío (o solo espacios) sacude el formulario y no genera ninguna petición al servidor.
- [ ] Con datos válidos y claves reales, llega un correo a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Mensaje de <nombre>`, `replyTo` igual al correo ingresado y cuerpo con nombre, correo y mensaje.
- [ ] Tras un envío exitoso aparece el terminal "VAULT-OS // TERMINAL" con "MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, <NOMBRE EN MAYÚSCULAS>."
- [ ] "ENVIAR OTRO MENSAJE" vuelve al formulario con los tres campos vacíos.
- [ ] Mientras el envío está en curso, el botón muestra "ENVIANDO…" y está deshabilitado.
- [ ] Sin `RESEND_API_KEY` o sin `CONTACT_TO_EMAIL`, el formulario muestra "[ERROR] No se pudo enviar el mensaje. Inténtalo de nuevo más tarde.", conserva los valores, no muestra el terminal de éxito y el servidor registra la causa con `console.error`.
- [ ] Si Resend devuelve un error, el comportamiento es el del criterio anterior.
- [ ] El mensaje de error mostrado al visitante no incluye la API key ni detalles de la configuración.
- [ ] Con el campo oculto `website` relleno, el formulario muestra el éxito y no llega ningún correo.
- [ ] Con `maxLength` removido en el navegador, un nombre de 81 caracteres, un mensaje de 2001 caracteres o un correo con formato inválido devuelven "[ERROR] Revisa los campos e inténtalo de nuevo." y no envían correo.
- [ ] `grep -r "RESEND_API_KEY" .next/static` no devuelve resultados tras `npm run build`.
- [ ] `.env.example` está versionado con las tres variables y `git check-ignore .env.local` sigue devolviendo la ruta.
- [ ] Con `prefers-reduced-motion: reduce` emulado, todas las secciones `.reveal` tienen opacidad 1 desde la carga y ningún elemento dentro de `.about` tiene una animación CSS activa.
- [ ] A 375 px no hay scroll horizontal en `/acerca-de`; los destacados y el bloque de contacto pasan a una columna.
- [ ] La consola no muestra errores ni warnings de hidratación en `/acerca-de`.

---

## Decisiones tomadas y descartadas

- **Sí:** ruta `/acerca-de`. Coincide con el texto del nav y con el idioma del resto de rutas (`/juegos`, `/salon`).
- **No:** `/about` o `/acerca`. La primera rompe la convención de rutas en español; la segunda es menos legible.
- **Sí:** Server Action para el envío. La API key nunca llega al cliente, no hay endpoint HTTP que mantener y es el patrón de la guía de Next 16.
- **No:** Route Handler `POST /api/contacto`. Agrega superficie pública sin que nada externo vaya a consumirlo.
- **Sí:** Resend con remitente de sandbox configurable por `CONTACT_FROM_EMAIL`. El usuario aún no tiene dominio verificado; pasar a un dominio propio es solo cambiar la variable.
- **Sí:** un único correo al equipo (`CONTACT_TO_EMAIL`) con `replyTo` del visitante. Responder es un clic.
- **No:** correo de confirmación al visitante. Con el sandbox de Resend no se puede entregar a direcciones arbitrarias, y duplicaría contenido y puntos de fallo.
- **Sí:** correo de texto plano. Lo lee solo el equipo y no agrega dependencias. Además evita inyección de HTML con el contenido del visitante.
- **No:** React Email. Una plantilla con estilo neón no justifica una dependencia extra para un correo interno.
- **Sí:** honeypot y límites de longitud validados en servidor. El formulario es público y la Server Action es un endpoint al que se puede llamar sin pasar por el navegador, así que el `maxLength` del cliente no basta.
- **No:** CAPTCHA ni rate limiting. El primero agrega un servicio y un widget que el template no tiene; el segundo exige un almacén compartido (un contador en memoria no sirve en serverless). Si aparece abuso, va en su propia spec.
- **Sí:** validación manual, sin librería. Son tres campos de texto; `zod` no es dependencia directa del proyecto y no se agrega solo para esto.
- **Sí:** error mostrado dentro del formulario, con valores conservados y botón para reintentar. El usuario no reescribe un mensaje largo por un fallo de red.
- **No:** reemplazar el formulario por una pantalla de error tipo terminal. Obliga a conservar el estado aparte y no aporta más información al visitante.
- **Sí:** mensaje de error genérico para el visitante y causa real con `console.error` en el servidor. Evita filtrar configuración.
- **Sí:** estado controlado y `useTransition` llamando a la acción desde `onSubmit`, no `<form action>` con `useActionState`. React vacía los campos no controlados al terminar una acción, y se quiere conservar lo escrito cuando falla. Además es lo que hace el template.
- **No:** mejora progresiva sin JavaScript. Con estado controlado el formulario requiere JS; el sitio ya depende de él para la mayor parte de la interacción.
- **Sí:** leer las variables e instanciar `Resend` dentro de la acción, no a nivel de módulo. El módulo se carga también durante el build y no debe fallar aunque la key aún no exista.
- **Sí:** `.env.example` versionado con excepción `!.env.example` en `.gitignore`. Documenta qué configurar sin exponer valores.
- **No:** documentar las variables solo en `README.md`. Se desactualiza y no es el estándar.
- **Sí:** copiar el template tal cual. Las únicas diferencias son los estados de envío en curso y error, el honeypot y `maxLength`.
- **Sí:** reutilizar `RevealObserver` y extender el bloque de movimiento reducido de SPEC 02. Mantiene un único patrón de animación y respeta `prefers-reduced-motion` en toda la app.
- **Sí:** `HighlightIcon` en `components/about-art.tsx`, como `components/home-art.tsx` en SPEC 02.
- **Sí:** el enlace "Acerca de" entra al nav ahora. SPEC 02 lo había pospuesto precisamente hasta que existiera la página.
- **No:** guardar los mensajes en ninguna parte. El correo es el único destino; una bandeja en la app es otra spec.

---

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| El sandbox de Resend (`onboarding@resend.dev`) solo entrega al correo dueño de la cuenta de Resend | Mientras no haya dominio verificado, `CONTACT_TO_EMAIL` debe ser el correo de esa cuenta. Con otro destino Resend devuelve error y el visitante ve el error genérico. |
| La API key aún no existe al implementar | La acción responde `failed` sin lanzar, el build no depende de la variable y los criterios de envío real quedan sin marcar hasta que el usuario la configure (paso 9). |
| Exposición de la API key | Solo se lee en `actions.ts` (`"use server"`), sin prefijo `NEXT_PUBLIC_`; `.env.local` está ignorado por `.gitignore`. El criterio de `grep` en `.next/static` lo verifica. |
| Abuso del endpoint (bots, spam, agotar la cuota del plan de Resend) | Honeypot y límites en servidor. Rate limiting y CAPTCHA quedan fuera; si hay abuso, spec propia. |
| Inyección de saltos de línea en el asunto vía el nombre | Eliminar `\r` y `\n` del nombre antes de armarlo. El resto de campos viaja en el cuerpo de texto plano. |
| El SDK de Resend cambió el nombre de campos (`replyTo` frente a `reply_to`) | El paso 4 verifica el nombre contra los tipos del paquete instalado con `npx tsc --noEmit`. |
| `cacheComponents: true` altera el render de `/acerca-de` | La página no usa datos dinámicos ni `searchParams`; la Server Action lee `process.env` en tiempo de petición. Leer la guía antes del paso 1 y confirmar en el build que la ruta sigue siendo estática. |
| Sin JS, las secciones `.reveal` quedan con `opacity: 0` | `<noscript>` con `<style>` que fuerza `.reveal` visible, como en el Home. |
| El CSS del template trae defectos propios (desbordes o solapes en móvil) | El paso 8 mide 375, 768 y 1280 px y corrige solo en CSS. |

---

## Lo que **no** está en esta spec

- Correo de confirmación al visitante.
- Almacenar los mensajes en base de datos o en la app.
- Rate limiting, CAPTCHA o cualquier servicio anti-abuso externo.
- Plantilla HTML o React Email.
- Verificación de un dominio propio en Resend.
- Formulario funcional sin JavaScript.
- Enlace a "Acerca de" en el footer.
- Autenticación real y créditos.
- Tests automatizados.

Cada uno, si se aborda, va en su propia spec.
