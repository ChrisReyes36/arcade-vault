# SPEC 02 — Home (landing) de Arcade Vault

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-08
> **Objective:** Implementar en `/` la landing de `references/templates/home-about/home.jsx` y mover la Biblioteca a `/juegos`.

---

## Por qué existe esta spec

SPEC 01 dejó la Biblioteca en `/` porque el MVP no tenía landing. El template `references/templates/home-about/` agrega un Home de presentación que debe ser la página de entrada. Para eso la Biblioteca pasa a `/juegos`, que ya es el prefijo de Detalle (`/juegos/[id]`) y Reproductor (`/juegos/[id]/jugar`). Esta spec modifica la ruta de la Biblioteca definida en SPEC 01: los criterios de SPEC 01 que hablan de `/` pasan a aplicar a `/juegos`.

---

## Alcance

**Dentro:**

- Home en `app/page.tsx` (server component) con las 7 secciones del template, en este orden: hero con siluetas flotantes, "¿POR QUÉ ARCADE VAULT?" (4 tarjetas), "JUEGOS DISPONIBLES AHORA" (6 mini tarjetas), stats (3 bloques), "ACTIVIDAD EN VIVO" (últimas puntuaciones y top jugadores de hoy), "PRECIOS" (plan único y 3 FAQ) y CTA final "¿LISTO PARA JUGAR?".
- Biblioteca movida de `app/page.tsx` a `app/juegos/page.tsx`, sin cambios de comportamiento.
- Nav de escritorio y panel móvil con Inicio · Biblioteca · Salón de la Fama.
- Re-apuntar a `/juegos` los enlaces que hoy llevan a la Biblioteca vía `/`.
- Datos ficticios del Home (ticker, top 5, stats) en `app/data.ts`.
- Animación "reveal" al hacer scroll con `IntersectionObserver`, respetando `prefers-reduced-motion`.
- Estilos del Home portados a `app/globals.css` desde `references/templates/home-about/styles.css`.
- Textos propios: la tarjeta "JUEGOS CLÁSICOS" nombra juegos del catálogo y la stat de juegos usa `GAMES.length`.
- Diseño de UI guiado por `/frontend-design` y por el template como referencia visual.

**Fuera de alcance (para futuras specs):**

- Página "Acerca de" con formulario de contacto (`about.jsx`) y su enlace en el nav.
- Actividad en vivo real (ticker y top desde puntuaciones guardadas o BD).
- Abrir `/auth` directamente en la pestaña "Crear cuenta".
- Sistema real de créditos, autenticación real y backend.
- Tests automatizados (no hay runner configurado).

---

## Modelo de datos

```ts
// app/data.ts — se agregan junto a GAMES; datos ficticios
export type RecentScore = {
  player: string;   // "NEONFOX"
  game: string;     // nombre visible, ej. "Caída"
  score: number;    // 184220
  ago: string;      // "hace 2 min"
  color: CardColor; // color neón del nombre del jugador
};

export type TopPlayer = { rank: number; player: string; score: number };

export type HomeStat = { value: string; unit: string; sub: string };

export const RECENT_SCORES: RecentScore[]; // las 7 filas del template
export const TOP_TODAY: TopPlayer[];       // las 5 filas del template
export const HOME_STATS: HomeStat[];       // 3 bloques; el primero es { value: String(GAMES.length), unit: "JUEGOS", sub: "Y CONTANDO" }
```

Convenciones:

- Los números se formatean con `toLocaleString("es-ES")`, igual que en SPEC 01.
- La sección de juegos usa `GAMES.slice(0, 6)`; no agrega estructuras nuevas.
- Los textos de las 4 tarjetas de ventajas, el plan de precios y las FAQ son literales en el componente: son contenido de marketing, no datos.
- Texto de "JUEGOS CLÁSICOS": "Bloque Buster, Caída, Serpentina y muchos más. Los mejores arcades de todos los tiempos en un solo lugar."

---

## Plan de implementación

Antes de escribir código Next.js, leer la guía relevante en `node_modules/next/dist/docs/` (App Router, server y client components, `cacheComponents`).

1. Crear `app/juegos/page.tsx` que renderiza `<Library />`. Re-apuntar a `/juegos`: "VOLVER AL VAULT" en `app/juegos/[id]/page.tsx` y `components/game-player.tsx`, "VOLVER A LA BIBLIOTECA" en `components/hall-of-fame.tsx` y los dos `router.push("/")` de `components/auth-form.tsx`. `app/page.tsx` sigue mostrando la Biblioteca hasta el paso 7.
2. Actualizar `components/nav.tsx`: Inicio (`/`, activo solo en `/`), Biblioteca (`/juegos`, activo en `/juegos` y `/juegos/*`) y Salón de la Fama, tanto en escritorio como en el panel móvil. El logo sigue enlazando a `/`.
3. Agregar a `app/data.ts` los tipos `RecentScore`, `TopPlayer`, `HomeStat` y las constantes `RECENT_SCORES`, `TOP_TODAY`, `HOME_STATS`. Verificar con `npx tsc --noEmit`.
4. Portar a `app/globals.css` los bloques "HOME PAGE", "ACTIVITY" y "PRICING" de `references/templates/home-about/styles.css`, con sus keyframes (`float`, `bounce`, `tickin`, `pulse-led`). Agregar `.hero-eyebrow .blink` (hoy solo existe `.av-hero .sub .blink`). `.mini-card` lleva `display: block` porque en el Home es un `<Link>` (un `<a>`, inline por defecto). Agregar un bloque `@media (prefers-reduced-motion: reduce)` que deja `.reveal` visible sin transición y quita la animación de siluetas, flecha de scroll, filas del ticker (con `opacity: 1`, porque su estado base es `opacity: 0`), botones `pulse`, el fade de la raíz `.home` y el cursor `.blink` dentro de `.home`.
5. Crear `components/home-art.tsx` con `FloatingSilhouettes` (8 SVG) y `FeatureIcon` (GAMEPAD, FREE, TROPHY, ROCKET), copiados del template. Sin estado ni `"use client"`.
6. Crear `components/reveal-observer.tsx` (client): en `useEffect` observa los `.reveal` con `threshold: 0.12`, les agrega `in`, deja de observarlos y desconecta al desmontar. Renderiza `null`.
7. Reemplazar `app/page.tsx` por el Home con hero, ventajas, juegos y stats, más `<RevealObserver />`. Enlaces con `<Link>`: "EXPLORAR JUEGOS" y "VER TODOS LOS JUEGOS" → `/juegos`; "CREAR CUENTA" → `/auth`; cada mini tarjeta → `/juegos/<id>`.
8. Agregar al Home las secciones "ACTIVIDAD EN VIVO", "PRECIOS" y el CTA final. Enlaces: "VER SALÓN →" → `/salon`; "EMPEZAR GRATIS →" → `/auth`; "INSERTAR MONEDA →" → `/juegos`.
9. Revisar `/` y `/juegos` en 375 px, 768 px y 1280 px con Playwright, guardando screenshots en `.playwright-screenshots/`. Ajustar `app/globals.css` solo si hay desbordes, solapes o clases faltantes. Ajustes que resultaron necesarios: `.activity-grid` pasa a `minmax(0, 1fr)` en ≤900 px (a 375 px la cabecera de "TOP JUGADORES · HOY" ensanchaba la columna y causaba 12 px de scroll horizontal) y `.hero-scroll` baja de `bottom: -20px` a `bottom: -52px` (el valor del template dejaba "DESLIZA" pisando unos 15 px el botón "EXPLORAR JUEGOS").
10. Ejecutar `npm run lint` y `npm run build`, y corregir lo que falle.

---

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `/` muestra el hero "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" con los botones "EXPLORAR JUEGOS" y "CREAR CUENTA".
- [ ] `/` muestra, en orden, "¿POR QUÉ ARCADE VAULT?", "JUEGOS DISPONIBLES AHORA", el bloque de stats, "ACTIVIDAD EN VIVO", "PRECIOS" y "¿LISTO PARA JUGAR?".
- [ ] La tarjeta "JUEGOS CLÁSICOS" no menciona Arkanoid, Tetris ni Snake.
- [ ] El primer bloque de stats muestra "8" y "JUEGOS".
- [ ] "JUEGOS DISPONIBLES AHORA" muestra 6 mini tarjetas; clic en una navega a `/juegos/<id>`.
- [ ] "ÚLTIMAS PUNTUACIONES" muestra 7 filas y "TOP JUGADORES · HOY" muestra 5, con #01 en dorado.
- [ ] "EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS" e "INSERTAR MONEDA" navegan a `/juegos`.
- [ ] "CREAR CUENTA" y "EMPEZAR GRATIS" navegan a `/auth`; "VER SALÓN" navega a `/salon`.
- [ ] `/juegos` muestra la Biblioteca con 8 tarjetas, búsqueda y chips como en SPEC 01.
- [ ] "VOLVER AL VAULT" (Detalle y modal del Reproductor) y "VOLVER A LA BIBLIOTECA" (Salón) navegan a `/juegos`.
- [ ] Enviar el formulario de `/auth` o pulsar "JUGAR COMO INVITADO" navega a `/juegos`.
- [ ] El nav muestra Inicio, Biblioteca y Salón de la Fama; "Inicio" está activo solo en `/` y "Biblioteca" en `/juegos` y `/juegos/*`.
- [ ] El panel móvil muestra Inicio, Biblioteca, Salón de la Fama e Iniciar Sesión.
- [ ] Al hacer scroll, cada sección `.reveal` pasa a visible al entrar en vista.
- [ ] Con `prefers-reduced-motion: reduce` emulado, todas las secciones tienen opacidad 1 desde la carga y las siluetas no se mueven.
- [ ] Con `prefers-reduced-motion: reduce` emulado, ningún elemento dentro de `.home` tiene una animación CSS activa.
- [ ] A 375 px no hay scroll horizontal en `/`.
- [ ] A 375 px, 768 px y 1280 px el aviso "DESLIZA" no se solapa con ningún botón del hero.
- [ ] La consola no muestra errores ni warnings de hidratación en `/` ni en `/juegos`.

---

## Decisiones tomadas y descartadas

- **Sí:** Home en `/` y Biblioteca en `/juegos`. El Home es la entrada y `/juegos` agrupa Biblioteca, Detalle y Reproductor.
- **No:** Biblioteca en `/biblioteca` o Home en `/inicio`. La primera rompe la jerarquía de URLs; la segunda deja la landing fuera de la entrada.
- **No:** redirección de `/` a `/juegos` para enlaces antiguos. `/` ahora es el Home y tiene CTAs visibles a `/juegos`.
- **Sí:** solo el Home. "Acerca de" va en su propia spec y su enlace no aparece en el nav hasta entonces, para no dejar un enlace roto.
- **Sí:** datos del ticker, top y stats en `app/data.ts`. Mantiene la regla de SPEC 01 de un único punto de acceso a datos.
- **No:** derivar el ticker y el top de `seededScores`. No coincidiría con el template y no aporta mientras los datos sean ficticios.
- **No:** leer `localStorage["av_scores"]` en "ACTIVIDAD EN VIVO". Exige lógica client con riesgo de hidratación; va con la spec de puntuaciones reales.
- **Sí:** juegos del catálogo en lugar de "Arkanoid, Tetris, Snake", y `GAMES.length` en lugar de "12+". Coherencia con el catálogo y sin marcas de terceros.
- **Sí:** nav Inicio · Biblioteca · Salón. Es el nav del template sin "Acerca de".
- **Sí:** post-auth y botones "volver" a `/juegos`. Conserva el destino actual, que es la Biblioteca.
- **No:** `/auth?modo=registro`. Requiere `searchParams` (con `cacheComponents`, un límite de Suspense) y tocar `auth-form.tsx`; el template tampoco lo hace.
- **Sí:** `app/page.tsx` como server component y solo `RevealObserver` como client. El Home no tiene estado y así envía menos JS.
- **No:** Home completo como client component con `useReveal`, como en el template. Solo el observer necesita el navegador.
- **Sí:** `<Link>` de `next/link` en lugar de `onClick` + `navigate`, igual que en SPEC 01.
- **Sí:** respetar `prefers-reduced-motion`. Pocas líneas de CSS y evita contenido oculto o animado para quien lo desactiva.
- **Sí:** textos de ventajas, precios y FAQ como literales en el componente. Son contenido de marketing, no datos de dominio.
- **Sí:** `.activity-grid` con `minmax(0, 1fr)` en ≤900 px. Con `1fr` la columna crece hasta el tamaño mínimo de su contenido (la cabecera de "TOP JUGADORES · HOY" mide 340 px en un espacio de 296) y produce scroll horizontal a 375 px. Con `minmax(0, 1fr)` el título se recorta con puntos suspensivos, que es lo que el CSS del template ya prevé.
- **Sí:** `.hero-scroll` en `bottom: -52px` en lugar de los `-20px` del template, que lo dejaban pisando el botón principal. Es un cambio solo de CSS; el JSX queda igual al template. Decidido en la revisión del paso 9.
- **Sí:** el movimiento reducido también quita el fade de la raíz `.home` y el parpadeo del cursor `_`, para que ningún elemento del Home quede animado. Decidido en la revisión del paso 9.

---

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| Sin JS, las secciones `.reveal` quedan con `opacity: 0` | Incluir en `app/page.tsx` un `<noscript>` con un `<style>` que fuerza `.reveal { opacity: 1; transform: none; }`. |
| `.pc-stamp` (`right: -18px`) o las siluetas provocan scroll horizontal en móvil | El paso 9 revisa 375 px; si ocurre, contener el desborde en `.pricing-grid` o `.home`. |
| `cacheComponents: true` altera el render de `/` o `/juegos` | Ninguna de las dos usa datos dinámicos ni `searchParams`; leer la guía antes del paso 1. |
| Criterios de SPEC 01 que dicen "`/` muestra 8 tarjetas" quedan desactualizados | Esta spec los traslada a `/juegos` (criterio de `/juegos` arriba). |
| Una columna `1fr` crece hasta el tamaño mínimo de su contenido y genera scroll horizontal (ocurrió en `.activity-grid` a 375 px) | `minmax(0, 1fr)` en la columna única de `.activity-grid`. |
| El CSS del template trae defectos propios (por ejemplo `.hero-scroll` pisando el botón principal) | El paso 9 mide solapes y desbordes a 375, 768 y 1280 px y corrige solo en CSS. |

---

## Lo que **no** está en esta spec

- Página "Acerca de" y formulario de contacto.
- Actividad en vivo real o lectura de `av_scores`.
- `/auth` con pestaña preseleccionada.
- Créditos, autenticación real y backend.
- Tests automatizados.

Cada uno, si se aborda, va en su propia spec.
