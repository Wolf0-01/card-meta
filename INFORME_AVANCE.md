# INFORME DE AVANCE — CARD META

> **Auditoría técnica y funcional del repositorio `card-meta`**
>
> Fecha del informe: **12 de diciembre de 2026**  
> Repositorio auditado: `C:\Users\TUPIA\Documents\proyectos-web\card-meta`  
> Rama: `master` · Último commit: `b5cfe94` — *ui(simulator): align rarity badges, hide hand card names and clean button icons*  
> Alcance: **45 páginas**, **34 rutas de API**, **14 modelos Prisma**, **193 componentes**, **118 archivos de librería**, **434 archivos `.ts/.tsx`**, ≈ **81.654 líneas**.
>
> **Metodología:** auditoría estática por lectura directa del código, el esquema de datos, la configuración y las rutas. No se modificó código fuente ni la base de datos. Se ejecutaron únicamente comprobaciones de solo lectura: `tsc --noEmit`, tests unitarios y ESLint.
>
> **Resultado de verificación rápida:** TypeScript compila sin errores; **67/67 tests unitarios pasan**; **ESLint falla con 9 errores y 15 advertencias**. El detalle está en la sección 4.

---

## Índice

1. [Resumen ejecutivo y stack tecnológico](#1-resumen-ejecutivo-y-stack-tecnológico)
2. [Arquitectura de datos](#2-arquitectura-de-datos)
3. [Informe detallado por módulo](#3-informe-detallado-por-módulo)
4. [Estado de verificación y próximos pasos](#4-estado-de-verificación-y-próximos-pasos)
5. [Anexos: mapa de rutas, APIs y archivos clave](#5-anexos-mapa-de-rutas-apis-y-archivos-clave)

---

## 1. Resumen ejecutivo y stack tecnológico

### 1.1 Veredicto general

**Card Meta es un producto funcional, amplio y con una madurez funcional alta.** No se trata de un prototipo: cubre catálogo de cartas, buscador global, creador de mazos con reglas competitivas, simulador de sobres y manos, Tier List editorial, torneos con múltiples mazos, enciclopedia de personajes y Skills, noticias, guías, administración de contenido y sincronización con Duel Links Meta.

La arquitectura es coherente con Next.js moderno: App Router, Server Components por defecto, islas de cliente para interacción, Route Handlers para API, validación con Zod y una separación razonable entre dominio (`src/lib`), presentación (`src/components`) y rutas (`src/app`).

El principal contraste es que la **profundidad funcional supera a la madurez operativa**: faltan pruebas de integración/E2E, el lint no está limpio, la documentación de proyecto es prácticamente inexistente, la identidad visual tiene detalles rotos y la configuración de dominio/SEO todavía no está cerrada.

| Dimensión | Nivel | Lectura |
|---|---|---|
| Funcionalidad de producto | **Alta** | Todos los módulos solicitados existen y están conectados a datos reales. |
| Calidad del código | **Media-alta** | TypeScript estricto, dominio separado, Zod, buenas validaciones; conviven piezas legacy. |
| Seguridad de acceso | **Media-alta** | JWT firmado, cookies `httpOnly`, roles y doble comprobación en API; faltan rate limiting/CSRF explícito. |
| QA y automatización | **Media-baja** | 67 tests unitarios útiles, pero sin E2E ni pruebas de API; lint roto. |
| SEO y metadatos | **Media** | Metadatos por página y OG dinámico de torneos; faltan sitemap, robots, canonical y corregir imagen OG base. |
| Identidad visual | **Media** | Logo SVG, favicon e icono propios y sistema de tokens; hay un `xmlns` inválido y falta `logo.png`. |
| Documentación | **Baja** | `README.md` sigue siendo el de `create-next-app`; no hay guía de despliegue ni de modelo de datos. |
| Preparación para producción | **Media** | Desplegable, pero conviene cerrar lint, SEO, assets y observabilidad antes de una campaña seria. |

### 1.2 Stack tecnológico

| Capa | Tecnología | Versión / detalle |
|---|---|---|
| Framework | **Next.js** | `16.2.11`, App Router, Server Components, Route Handlers, `src/proxy.ts` |
| UI | **React** | `19.2.4` |
| Lenguaje | **TypeScript** | `5.x`, `strict: true` |
| Estilos | **Tailwind CSS** | `4.x`, tokens CSS en `src/app/globals.css` |
| Iconografía | **Lucide React** | `1.28.0` |
| ORM | **Prisma** | `7.9.x`, `prisma-client-js` |
| Driver PostgreSQL | **@prisma/adapter-pg + pg** | `7.9.1` / `8.22.0` |
| Base de datos | **PostgreSQL** | Compatible con Neon; cadena en `DATABASE_URL` |
| Autenticación | **JWT con `jose`** | HS256, 7 días, issuer/audience propios |
| Contraseñas | **bcryptjs** | `3.0.3` |
| OAuth | **Discord OAuth2** | `identify email`, state + cookie `next` |
| Validación | **Zod** | `4.6.7` |
| Fechas/formato | `Intl` nativo | `src/lib/format.ts` |
| Test runner | **tsx --test** | 4 archivos, 67 tests |
| Lint | **ESLint 9 + eslint-config-next** | `16.2.11` |

### 1.3 Arquitectura real del proyecto

```
src/
├─ app/                    Rutas, layouts, páginas y Route Handlers
│  ├─ api/                 34 endpoints REST
│  ├─ (módulos públicos)   cards, decks, tier-list, tournaments, ...
│  └─ admin/               consola de staff
├─ components/             193 componentes de UI (server + client)
├─ lib/                    Dominio, acceso a datos, validación, sync
│  ├─ auth/                JWT, sesión, roles, Discord, password
│  ├─ decks/               reglas, draft, validación, servicio, logros
│  ├─ simulator/           probabilidad, cajas, mazos
│  ├─ skills/              meta, búsqueda, slugs, personajes
│  ├─ characters/          consultas, servicio, validación
│  ├─ news/ guides/        servicios editoriales y validación
│  ├─ tier-entries/        CRUD editorial de la Tier List
│  ├─ tournaments/         servicio y parseo de standings
│  ├─ sync/                importadores DLM
│  └─ admin/               sync y actividad de comunidad
├─ services/               capa de consultas de decks y arquetipos
├─ types/                  DTOs y tipos compartidos
├─ data/                   catálogo local de Skills de respaldo
├─ config/ hooks/ utils/   apoyo
└─ proxy.ts                protección de rutas (reemplaza middleware)
```

**Patrón de renderizado:** las páginas son Server Components asíncronos que consultan Prisma directamente o a través de `src/lib`; los componentes con estado (`DeckBuilder`, `GlobalCardSearch`, `PackOpeningSimulator`, `TestHandSimulator`, editores, panel admin) son `"use client"`. Las mutaciones pasan por Route Handlers que validan sesión, rol y payload.

**Patrón de datos:** Prisma es la única puerta a PostgreSQL. No hay ORM alternativo ni SQL manual relevante. Los catálogos externos se importan con `src/lib/sync/*` y se persisten de forma idempotente.

**Patrón editorial:** noticias y guías guardan su cuerpo como **JSON estructurado** (`sections`, `tags`, `featuredCardNames`), lo que permite renderizarlo sin HTML arbitrario y editarlo desde Prisma Studio. Es una decisión deliberada y coherente con el modelo actual.

### 1.4 Fortalezas objetivas

- **Reglas de Duel Links centralizadas** en `src/lib/decks/rules.ts` y `src/lib/decks/draft.ts`, compartidas entre cliente y servidor.
- **Doble validación**: el borrador valida en cliente y el servicio vuelve a validar en servidor (`validateDeckCards`).
- **Identidad de carta por nombre normalizado**: impide superar las 3 copias combinando arte base y ALT arts.
- **Cupo de banlist global por grupo**: suma Main y Extra, como en Duel Links.
- **Probabilidad exacta**: el simulador usa combinaciones e hipergeométrica real, no aproximaciones.
- **Contenido editorial seguro**: JSON estructurado, sin HTML libre; las cartas destacadas se validan contra el catálogo.
- **Roles claros**: `USER`, `EDITOR`, `ADMIN`; el staff gestiona contenido, solo `ADMIN` ejecuta sync.
- **Buen uso de `revalidatePath`** tras mutaciones y sync.
- **Accesibilidad y responsive**: etiquetas ARIA, foco, `aria-modal`, menú móvil, skeletons, estados vacíos y de error.
- **Fallbacks**: `SkillMeta` cae al catálogo local `src/data/skills.ts` si la base aún no está sincronizada.

### 1.5 Deuda técnica visible de un vistazo

- `README.md` sin documentación real del producto ni del despliegue.
- Lint con **9 errores** en el generador OG de torneos.
- `public/logo.png` referenciado por metadatos **no existe** (solo `public/logo.svg`).
- `xmlns="http://w3.org"` en `Logo.tsx` e `icon.svg` (namespace SVG incorrecto).
- `metadataBase` cae a `https://vercel.app` si falta `NEXT_PUBLIC_APP_URL`.
- Rutas legacy duplicadas: `/meta`, `/top-deck`, `/deck-builder`, `/deck-builder/import`.
- Sin `sitemap.ts`, `robots.ts`, `not-found.tsx`, `error.tsx` ni `loading.tsx` personalizados.
- Sin pruebas de API, autenticación, creación de mazos ni simulador.
- `news` y `guides` duplican casi todo su servicio y validación.
- `.env.example` tiene caracteres corruptos (mojibake) en los comentarios.

---

## 2. Arquitectura de datos

### 2.1 Visión general

Base **PostgreSQL** gestionada con Prisma 7. El esquema tiene **14 modelos** y **6 enums**. La estrategia general es relacional para usuarios, mazos, cartas y comentarios; y **JSON** para contenido editorial, standings de torneos y fuentes de obtención de cartas.

```
User 1─N Deck 1─N DeckCard N─1 Card 1─N CardAltArt
User 1─N Comment N─1 Deck / Tournament
Deck N─1 Archetype
SetMeta (independiente)
Guide (independiente)
NewsArticle (independiente)
Tournament (independiente, standings JSON)
TierEntry (independiente, único por format+archetype)
Character (independiente; recompensas por IDs de Card)
SkillMeta (independiente; personajes por nombre)
```

### 2.2 Enums

| Enum | Valores | Uso |
|---|---|---|
| `UserRole` | `USER`, `EDITOR`, `ADMIN` | Permisos de contenido y administración. |
| `DeckTrend` | `up`, `down`, `stable` | Tendencia mostrada en mazos. |
| `DeckZone` | `main`, `extra` | Zona de cada carta del mazo. |
| `NewsCategory` | `UPDATES`, `EVENTS`, `BOXES`, `BANLIST` | Categoría editorial de noticias. |
| `TierEntryFormat` | `SPEED`, `RUSH` | Formato de la Tier List. |
| `TierEntryTier` | `TIER_1`, `TIER_2`, `TIER_3`, `HIGH_POTENTIAL` | Banda competitiva. |

> **Observación:** `Card.format`, `Card.banlistStatus`, `Deck.format`, `Deck.achievement`, `Deck.placement`, `Character.world` y `SkillMeta.format` son `String`, no enums. Esto da flexibilidad de importación, pero traslada la integridad al código y a los validadores.

### 2.3 Modelo por modelo

#### `User`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador interno. |
| `email` | `String @unique` | Único; también se obtiene por Discord. |
| `username` | `String @unique` | Visible en URLs (`/user/[username]`). |
| `discordId` | `String? @unique` | Vinculación OAuth; nulo en cuentas locales. |
| `passwordHash` | `String?` | Nulo si la cuenta se creó solo con Discord. |
| `displayName`, `avatarUrl`, `bio` | `String?` | Perfil público. |
| `defaultCardSort` | `String @default("rarity")` | Preferencia de orden del catálogo. |
| `role` | `UserRole @default(USER)` | Control de acceso. |
| `decks`, `comments` | Relaciones | `Deck[]`, `Comment[]`. |
| `createdAt`, `updatedAt` | `DateTime` | Auditoría básica. |

**Propósito:** identidad, autenticación local/Discord, autoría de mazos y comentarios, y roles de staff.

#### `Card`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `Int @id @default(autoincrement())` | Clave interna. |
| `ygoproId` | `Int? @unique` | ID externo de YGOPRODeck; puede faltar. |
| `name` | `String` | **No único global**; la identidad real es `(name, format)`. |
| `slug` | `String @unique` | URL `/cards/[slug]`. |
| `format` | `String @default("speed")` | `speed` o `rush`. |
| `obtain` | `Json?` | Fuentes de obtención (sobres, eventos, etc.). |
| `type`, `attribute`, `race`, `frameType` | `String?` | Tipo, atributo, raza y marco visual. |
| `level`, `attack`, `defense`, `scale`, `linkRating` | `Int?` | Estadísticas. |
| `linkMarkers` | `Json?` | Marcadores de Link. |
| `rarity` | `String?` | UR/SR/R/N; puede ser nulo. |
| `banlistStatus` | `String?` | `forbidden`, `limited1/2/3`; nulo = libre. |
| `image`, `description` | `String?` | Imagen y texto. |
| `releasedAt` | `DateTime?` | Fecha real de lanzamiento. |
| `isReleased` | `Boolean @default(true)` | `false` para cartas base nunca lanzadas en Duel Links. |
| `archetype` | `String?` | Arquetipo textual. |
| `altArts` | `CardAltArt[]` | Variantes oficiales. |
| `deckCards` | `DeckCard[]` | Uso en mazos. |

**Índices:** `(name, format)` único, `name`, `type`, `format`, `(format, isReleased)`, `banlistStatus`.

**Propósito:** catálogo unificado Speed/Rush, búsqueda, banlist, obtención, ALT arts y base del deck builder.

#### `CardAltArt`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `cardId` + `card` | `Int` + relación | `onDelete: Cascade`. |
| `dlmId` | `String @unique` | ID estable en Duel Links Meta. |
| `konamiId` | `String?` | Puede repetirse entre variantes. |
| `image` | `String` | URL/ruta del arte. |
| `isDefault` | `Boolean @default(false)` | Marca el arte base. |
| `createdAt`, `updatedAt` | `DateTime` | Auditoría. |

**Propósito:** galería de ilustraciones y expansión de resultados del buscador global. El arte base sigue en `Card.image`.

#### `SetMeta`

| Campo | Tipo | Notas |
|---|---|---|
| `slug` | `String @id` | Clave natural. |
| `name` | `String` | Nombre de la expansión. |
| `bannerUrl` | `String?` | Banner oficial. |
| `releasedAt` | `DateTime?` | Orden por fecha real. |

**Propósito:** alimentar `/articles/sets`, los selectores de portada de noticias/guías y los banners del home.

#### `Archetype`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `name` | `String` | Nombre visible. |
| `slug` | `String @unique` | URL de breakdown. |
| `image`, `description` | `String?` | Presentación. |
| `decks` | `Deck[]` | Mazos asociados. |

**Propósito:** agrupar mazos y construir `/decks/breakdown/[archetype]`.

#### `Deck`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `name`, `slug` | `String` | `slug` no único; URL pública usa `slug` + `identifier`. |
| `identifier` | `String @unique @default(cuid())` | Identificador público corto. |
| `deckHash` | `String @unique` | Evita duplicados del mismo usuario. |
| `archetypeId` / `archetype` | `String?` / relación | Arquetipo detectado o asignado. |
| `authorId` / `author` | `String?` / `User?` | `onDelete: Cascade`. |
| `isPublic` | `Boolean @default(true)` | Visibilidad. |
| `tier`, `tierOrder` | `String?`, `Int` | Clasificación editorial heredada. |
| `popularity`, `tournamentResults` | `Int` | Métricas de orden. |
| `trend` | `DeckTrend` | Tendencia. |
| `format` | `String @default("speed")` | Speed/Rush. |
| `noLimits` | `Boolean @default(false)` | Modo sin banlist. |
| `description`, `skill`, `image` | `String?` | Presentación. |
| `achievement` | `String @default("NONE")` | `KOG`, `KC_MAX`, `TOURNAMENT`. |
| `placement` | `String?` | Puesto competitivo. |
| `playerName`, `notes`, `proofUrl` | `String?` | Resultado de terceros y prueba. |
| `verified` | `Boolean @default(false)` | Insignia oficial. |
| `wins`, `losses` | `Int` | Historial declarado. |
| `cards` | `DeckCard[]` | Contenido. |
| `comments` | `Comment[]` | Comentarios. |

**Índices:** `slug`, `tier`, `tierOrder`, `archetypeId`, `authorId`, `isPublic`, `popularity`, `tournamentResults`, `achievement`.

**Propósito:** mazo público/privado, resultados competitivos, breakdown y base de torneos.

#### `DeckCard`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `deckId` + `deck` | `String` + relación | `onDelete: Cascade`. |
| `cardId` + `card` | `Int` + relación | Sin cascada explícita. |
| `quantity` | `Int @default(1)` | Copias. |
| `zone` | `DeckZone @default(main)` | Main/Extra. |

**Restricción:** `@@unique([deckId, cardId, zone])`; índices por `deckId` y `cardId`.

**Propósito:** composición del mazo. La regla de 3 copias y la banlist se validan en código, no en la base.

#### `Guide`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `slug` (único), `title`, `summary`, `coverUrl`, `author` | — | Metadatos editoriales. |
| `featured` | `Boolean @default(false)` | Destacado en `/guides`. |
| `content` | `Json` | `{ tags, featuredCardNames, sections[] }`. |
| `createdAt`, `updatedAt` | `DateTime` | Orden y auditoría. |

**Propósito:** guías editoriales independientes de noticias, con cuerpo estructurado y cartas destacadas validadas contra el catálogo.

#### `NewsArticle`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `slug` (único), `title`, `summary`, `coverUrl`, `author` | — | Metadatos. |
| `category` | `NewsCategory` | Updates/Events/Boxes/Banlist. |
| `content` | `Json` | Misma estructura que guías. |
| `createdAt`, `updatedAt` | `DateTime` | Orden. |

**Propósito:** noticias y actualizaciones con portada, etiquetas, secciones y cartas destacadas.

#### `Tournament`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `slug` (único), `name`, `organizer` | — | Identidad del evento. |
| `format` | `String @default("Speed Duel")` | Texto libre. |
| `playerCount` | `Int` | Participantes. |
| `date` | `DateTime` | Fecha del evento. |
| `bannerUrl`, `description` | `String?` | Presentación editorial. |
| `standings` | `Json` | Array de `{ rank, player, archetype, deckId, deckIds }`. |
| `comments` | `Comment[]` | Comentarios. |

**Propósito:** resultados de torneos con Top Cut, múltiples mazos por jugador (Conquest) y breakdown.

#### `TierEntry`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `format` | `TierEntryFormat` | SPEED/RUSH. |
| `tier` | `TierEntryTier` | Banda. |
| `archetype` | `String` | Nombre del arquetipo. |
| `cardName`, `ygoproId` | `String?`, `Int?` | Carta insignia. |
| `powerScore` | `Int @default(0)` | Puntuación 0–100. |
| `notes` | `String?` | Nota editorial. |

**Restricción:** `@@unique([format, archetype])`.

**Propósito:** fuente de verdad de la Tier List, editable por staff sin tocar código.

#### `Character`

| Campo | Tipo | Notas |
|---|---|---|
| `id`, `slug` (único), `name` (único) | — | Identidad. |
| `world` | `String` | DM, GX, 5D's, ZEXAL, ARC-V, VRAINS, SEVENS, GO RUSH!!. |
| `portrait` | `String?` | Ruta local o URL remota. |
| `unlockMissions` | `String[]` | Misiones de desbloqueo. |
| `dropRewardCardIds` | `Int[]` | IDs de `Card` de recompensa por duelo. |
| `levelUpRewardCardIds` | `Int[]` | IDs de recompensa por nivel. |
| `exclusiveSkills` | `String[]` | Skills exclusivas por nombre. |
| `genericSkills` | `String[]` | Skills genéricas por nombre. |

**Propósito:** enciclopedia de personajes con misiones, recompensas y Skills enlazadas al catálogo real.

#### `SkillMeta`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | `_id` estable de DLM. |
| `name`, `description` | `String` | Texto de la Skill. |
| `characters` | `String[]` | Nombres de personajes. |
| `format` | `String @default("speed")` | Speed/Rush. |

**Propósito:** catálogo sincronizado de Skills; habilita `/skills/[slug]`, el buscador global y el enlace inverso Personaje ↔ Skill.

#### `Comment`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id @default(cuid())` | Interno. |
| `content` | `String @db.VarChar(600)` | Límite duro en base. |
| `userId` + `user` | `String` + relación | `onDelete: Cascade`. |
| `deckId` / `tournamentId` | `String?` | Un comentario pertenece a un mazo **o** a un torneo. |
| `createdAt` | `DateTime` | Orden descendente. |

**Índices:** `(deckId, createdAt)`, `(tournamentId, createdAt)`.

**Propósito:** comentarios de comunidad y moderación.

### 2.4 Riesgos de integridad del modelo

1. **Sin FK para recompensas de personaje:** `dropRewardCardIds` y `levelUpRewardCardIds` son arrays de `Int`; si se borra una carta, quedan IDs huérfanos. El servicio los resuelve, pero la base no lo impide.
2. **Skills por nombre:** `Character.exclusiveSkills/genericSkills` y `SkillMeta.characters` son `String[]`. Un cambio de nombre rompe el enlace lógico; no hay tabla puente `CharacterSkill`.
3. **`format` y `banlistStatus` como texto:** permiten valores no canónicos si se escribe fuera de los validadores.
4. **JSON editorial sin esquema en base:** la forma se garantiza en Zod (`parseNewsContent`, `parseGuideContent`), no en PostgreSQL.
5. **`Deck.slug` no es único:** la unicidad pública recae en `identifier`; correcto por diseño, pero exige no usar `slug` solo en enlaces.
6. **`DeckCard.card` sin `onDelete`:** borrar una carta referenciada puede fallar; probablemente deseado, pero conviene documentarlo.
7. **`Tournament.standings` JSON:** potente y flexible, pero sin validación a nivel de base; el parseo tolerantede `src/lib/tournaments.ts` es la única barrera.

---

## 3. Informe detallado por módulo

### 3.1 Autenticación, roles, Discord y proxy

**Archivos clave**

- `src/lib/auth/constants.ts`
- `src/lib/auth/jwt.ts`
- `src/lib/auth/session.ts`
- `src/lib/auth/currentUser.ts`
- `src/lib/auth/requireUser.ts`
- `src/lib/auth/roles.ts`
- `src/lib/auth/password.ts`
- `src/lib/auth/discord.ts`
- `src/proxy.ts`
- `src/app/api/auth/*`
- `src/app/login/page.tsx`, `src/app/register/page.tsx`

**Funcionamiento**

- Sesión **JWT HS256** firmada con `AUTH_SECRET` (exige ≥32 caracteres), issuer `card-meta`, audience `card-meta-web`, expiración **7 días**.
- Cookie `cardmeta_session`: `httpOnly`, `secure` en producción, `sameSite=lax`, `path=/`.
- Contraseñas con **bcryptjs**; las cuentas solo-Discord tienen `passwordHash = null`.
- **Discord OAuth2** con scope `identify email`, `state` aleatorio de 32 bytes y cookie `next` saneada para volver a la ruta de origen.
- Roles: `USER` (consulta), `EDITOR` (contenido, Tier List, torneos, personajes), `ADMIN` (además, sincronización de catálogo y cambios de rol).
- `src/proxy.ts` protege:
  - `/decks/new`, `/decks/mine`, `/decks/:id/edit`
  - `/guides/new`, `/guides/:slug/edit`
  - `/news/new`, `/news/:slug/edit`
  - `/tournaments/new`, `/tournaments/:slug/edit`
  - `/admin`
- En API, cada mutación vuelve a comprobar sesión y rol (`requireUser`, `isAdmin`, `canManageGuides`). Esto es **defensa en profundidad** correcta.

**Hallazgos**

- **Gap menor de proxy:** `/characters/new` y `/characters/[slug]/edit` no están en el matcher de `src/proxy.ts`. Las páginas sí redirigen y las APIs sí validan, así que no hay escalada real, pero falta la primera barrera.
- **Rutas legacy no protegidas:** `/deck-builder` y `/deck-builder/import` no están en el matcher; hoy son herramientas de cliente, pero conviene retirarlas o redirigirlas.
- **Sin rate limiting** en login/registro/Discord/comentarios. `sameSite=lax` y cookies `httpOnly`mitigan parte del riesgo, pero no fuerza bruta ni spam.
- **Sin CSRF token explícito.** Con `sameSite=lax` y APIs JSON el riesgo es acotado, pero conviene añadir comprobación de `Origin` en mutaciones sensibles.
- **`AUTH_SECRET` se valida en tiempo de firma/verificación**, no al arrancar. Un secreto ausente falla en la primera petición, no en el arranque.

---

### 3.2 Catálogo de cartas y buscador global

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/cards` | `src/app/cards/page.tsx` | Catálogo con filtros, paginación y Speed/Rush. |
| `/cards/[slug]` | `src/app/cards/[slug]/page.tsx` | Ficha con stats, banlist, obtención, galería ALT y relacionadas. |
| `/api/cards` | `src/app/api/cards/route.ts` | Búsqueda paginada de cartas. |
| `/api/search/sets` | `src/app/api/search/sets/route.ts` | Búsqueda de sets y torneos. |
| `/api/search/articles` | `src/app/api/search/articles/route.ts` | Búsqueda de guías/noticias. |
| `/api/skills` | `src/app/api/skills/route.ts` | Búsqueda de Skills por nombre, personaje y formato. |
| `/api/archetypes` | `src/app/api/archetypes/route.ts` | Autocompletado de arquetipos. |

**Funcionalidad**

- **Buscador global `Ctrl+K` / `Cmd+K`** en `src/components/search/GlobalCardSearch.tsx`:
  - También abre con `/` cuando no se está escribiendo.
  - Pestañas **Cards / Skills / Articles / Sets / Boxes**.
  - Resultados con debounce de 300 ms, `AbortController`, skeletons, estados vacíos y reintento.
  - Tamaños de página: 25 cartas, 18 Skills, 10 artículos, 10 sets/torneos.
  - Portales a `document.body`, bloqueo de scroll, cierre con `Escape` y al navegar.
- **Filtros de cartas** en `src/lib/queryCards.ts`:
  - Texto en `name` y `description` (insensible a mayúsculas).
  - `type`, `attribute`, `monsterType`, `subtype`, `level`/`levelOrLink`, `scale`, `linkMarkers`, `attack`/`defense` (rangos), `rarity`, `archetype`, `banlist`.
  - Formato `speed`/`rush`; en Speed se ocultan por defecto cartas `isReleased = false`.
  - Rareza `N` incluye `rarity = null` para reflejar la UI.
  - Orden por popularidad (conteo de `DeckCard`), ataque, defensa, nivel, rareza, nombre o novedad.
- **ALT arts:** `includeAltArts=true` expande cada variante como fila propia (`altArtId`), de modo que el total y la paginación reflejan todas las ilustraciones. La ficha permite cambiar de arte con `?art=`.
- **Banlist:** estados `forbidden`, `limited1`, `limited2`, `limited3`; etiquetas y máximos en `src/lib/banlist.ts`.
- **Obtención:** `Card.obtain` es JSON y se muestra en la ficha; el simulador lo usa para construir cajas.
- **Sets:** `/articles/sets` y `/articles/sets/[slug]` usan `SetMeta` y banners de `public/banners` o URLs remotas.
- **Imágenes:** `getCardImageSrc` prioriza `Card.image` y cae a `/cards/{ygoproId}.jpg`; hay muchas imágenes locales en `public/cards`.

**Hallazgos**

- El rewrite de `next.config.js` para `/cards/:id(\d+).jpg` apunta a `https://ygoprodeck.com` **sin ruta**. Si el archivo local no existe, la petición no reconstruye la URL esperada de YGOPRODeck. Conviene verificar el destino real o eliminarlo.
- `images.unoptimized: true` y `remotePatterns: [{ hostname: "**" }]` simplifican el despliegue, pero renuncian a optimización y abren la puerta a cualquier host remoto.
- La búsqueda por texto no escapa comodines `%`/`_`; Prisma los trata como literales en `contains`, así que no es una inyección, pero un usuario podría buscar `%` y obtener resultados amplios.

---

### 3.3 Deck Builder

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/decks` | `src/app/decks/page.tsx` | Mazos públicos, filtros y explorador. |
| `/decks/new` | `src/app/decks/new/page.tsx` | Creador de mazos (protegido). |
| `/decks/mine` | `src/app/decks/mine/page.tsx` | Mis mazos (protegido). |
| `/decks/[slug]/[identifier]` | `src/app/decks/[slug]/[identifier]/page.tsx` | Ficha pública del mazo. |
| `/decks/[slug]/edit` | `src/app/decks/[slug]/edit/page.tsx` | Edición (protegido). |
| `/decks/breakdown/[archetype]` | `src/app/decks/breakdown/[archetype]/page.tsx` | Main/Extra, Skills populares y mazo de muestra. |
| `/api/decks` | `src/app/api/decks/route.ts` | Listado/creación. |
| `/api/decks/[id]` | `src/app/api/decks/[id]/route.ts` | Lectura/actualización/borrado. |
| `/api/decks/[id]/verify` | `src/app/api/decks/[id]/verify/route.ts` | Verificación de resultados. |
| `/api/decks/import` | `src/app/api/decks/import/route.ts` | Importación de listas. |

**Reglas implementadas**

- **Main Deck 20–30**, **Extra Deck máximo 9**, **máximo 3 copias**. Sin Side Deck.
- **Identidad por nombre normalizado:** `getDraftCardIdentity` usa `name` en minúsculas y espacios colapsados; si no hay nombre, cae a `id`. Así, arte base y ALT arts comparten el límite de 3.
- **Banlist global por grupo:** `getDraftBanlistGroupTotal` suma Main + Extra para `limited1/2/3`; `forbidden` bloquea.
- **Modo No limits:** `noLimits = true` ignora la banlist y permite hasta 3 copias, manteniendo los límites de tamaño.
- **Zona automática:**
  - Speed: Fusion, Synchro, Xyz y Link → Extra.
  - Rush: Fusion y Ritual que no sea Mágica → Extra; el resto → Main.
- **Validación doble:** el borrador (`src/lib/decks/draft.ts`) valida en cliente; el servicio (`src/lib/decks/service.ts` → `validateDeckCards`) vuelve a validar en servidor.
- **Borradores privados incompletos:** se permite guardar con menos de 20 cartas, pero **no publicar** hasta cumplir el mínimo.
- **Detección de arquetipo:** `src/lib/archetypeEngine.ts` y `suggestArchetypeName` priorizan el título, luego la Skill, y ponderan Main antes que Extra.
- **Logros y verificación:** `NONE`, `KOG`, `KC_MAX`, `TOURNAMENT`; `resolveResultVerification` autoaprueba al staff, deja pendiente al usuario y resetea la verificación si el usuario cambia el resultado.
- **Hash de mazo:** `deckHash` único evita duplicados del mismo usuario.
- **Persistencia local:** `src/lib/deckStorage.ts` mantiene un borrador en `localStorage` (`duel-links-deck`) y emite `deckUpdated`.

**Hallazgos**

- **Legacy `/deck-builder`:** usa `DeckBuilderContainer` y `deckStorage.ts`, con reglas antiguas (Extra máximo 1 copia en `getMaxCopies`). Convive con el builder nuevo y puede confundir. Recomendación: redirigir `/deck-builder` a `/decks/new` y eliminar la implementación duplicada.
- **`/decks/new` y `/decks`** comparten lógica de presentación, pero la fuente de verdad está bien centralizada en `src/lib/decks`.
- **Sin tests de API** para creación/edición/verificación; solo se prueban reglas puras.

---

### 3.4 Simulador

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/simulator` | `src/app/simulator/page.tsx` | Contenedor con pestañas. |
| `/api/simulator/boxes` | `src/app/api/simulator/boxes/route.ts` | Lista de cajas. |
| `/api/simulator/boxes/[boxName]` | `src/app/api/simulator/boxes/[boxName]/route.ts` | Pool finito de una caja. |
| `/api/simulator/decks` | `src/app/api/simulator/decks/route.ts` | Mazos públicos para Test Hand. |

**Funcionalidad**

- **Apertura de sobres con pool finito** (`src/lib/simulator/boxes.ts`):
  - El pool se construye desde `Card.obtain` y el catálogo real.
  - Cada carta entra con un número de copias; el total se equilibra a múltiplo de 3.
  - `packs = totalCopies / 3`; cada sobre entrega **3 cartas**.
  - Extracción **sin reemplazo** y ponderada por rareza (`UR/SR/R/N`).
  - Coste visual: **50 gemas por sobre**; contador de gemas gastadas y restantes.
  - Cachés de 60 segundos para no reconstruir cajas en cada petición.
  - Apertura secuencial: el usuario abre un sobre, ve las 3 cartas y continúa; no se revelan todos los sobres de golpe.
- **Test Hand** (`src/components/simulator/TestHandSimulator.tsx` + `src/lib/simulator/probability.ts`):
  - El usuario elige un mazo público y marca cartas como **starter** o **brick**.
  - Calcula probabilidades exactas con **distribución hipergeométrica** y combinaciones `C(n,k)`.
  - Muestra probabilidades para manos de **4 y 5 cartas** (formato Duel Links).
  - Probabilidad de al menos 1 starter, ninguna brick, etc.
  - **Activación de Skill:** permite revelar una carta concreta del pozo o una aleatoria; la carta revelada se añade a la mano y se marca con `source: "skill"`.
  - La UI distingue cartas robadas (`draw`) de las reveladas por Skill (`skill`).

**Hallazgos**

- La lógica de probabilidad es sólida y está testeada indirectamente por los tests de reglas, pero **no hay tests dedicados** a `hypergeometric`, `probabilityAtLeastOne` ni al pool de cajas.
- Las cachés en memoria/tmp pueden no persistir entre instancias serverless; es una optimización, no una garantía.
- El pool depende de `obtain`; si el JSON de una carta cambia de forma, la caja puede quedar incompleta. El código equilibra totales, pero conviene validar el contrato de `obtain`.

---

### 3.5 Tier List

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/tier-list` | `src/app/tier-list/page.tsx` | Tier List pública + gestor editorial para staff. |
| `/api/tier-entries` | `src/app/api/tier-entries/route.ts` | Listado/creación. |
| `/api/tier-entries/[id]` | `src/app/api/tier-entries/[id]/route.ts` | Actualización/borrado. |

**Funcionalidad**

- Bandas: **Tier 1, Tier 2, Tier 3, High Potential** (`TIER_1/2/3/HIGH_POTENTIAL`).
- Formatos: **Speed** y **Rush** (`?format=rush`).
- **Power Score** entero 0–100 (`powerScore`), mostrado como “Power”, “Power Ranking” y barra de progreso. **No hay una etiqueta literal “TPC” en la Tier List**; “TPC” solo aparece como etiqueta suelta en `CommentsSection.tsx`. Si TPC es la marca objetivo, conviene formalizarlo en la UI y en los metadatos.
- Cada arquetipo muestra:
  - Mazos públicos registrados (`deckCount`).
  - Cartas disponibles en el catálogo (`cardCount`).
  - Arte de la carta insignia (`image` / `signatureName`).
  - Nota editorial (`notes`).
- Orden dentro de cada banda: `powerScore` descendente y luego nombre.
- **Gestión editorial:** `TierEntryManager` permite crear, editar y borrar entradas; solo `EDITOR`/`ADMIN`. La unicidad `(format, archetype)` evita duplicados.
- Los mazos se agrupan por arquetipo normalizado (sin acentos, minúsculas, solo alfanumérico), lo que tolera variaciones de nombre.

**Hallazgos**

- La Tier List no depende de una tabla de “tiers” separada: la banda vive en cada `TierEntry`. Es simple y suficiente.
- El `powerScore` no tiene una fórmula automática; es 100 % editorial. Correcto si se comunica como ranking del staff.
- Falta historial/auditoría de cambios editoriales.

---

### 3.6 Torneos

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/tournaments` | `src/app/tournaments/page.tsx` | Listado de torneos. |
| `/tournaments/new` | `src/app/tournaments/new/page.tsx` | Crear torneo (staff). |
| `/tournaments/[slug]` | `src/app/tournaments/[slug]/page.tsx` | Detalle, standings, Top Cut y breakdown. |
| `/tournaments/[slug]/edit` | `src/app/tournaments/[slug]/edit/page.tsx` | Editar (staff). |
| `/tournaments/[slug]/opengraph-image.tsx` | — | Imagen OG **1200×630** generada con `next/og`. |
| `/api/tournaments` | `src/app/api/tournaments/route.ts` | Listado/creación. |
| `/api/tournaments/[id]` | `src/app/api/tournaments/[id]/route.ts` | Actualización/borrado. |

**Funcionalidad**

- `Tournament.standings` es JSON y admite:
  - `rank`, `player`, `archetype`.
  - `deckId` (compatibilidad) y `deckIds` (multi-deck/Conquest).
- **Conquest / multi-deck:** un jugador puede tener varios mazos; el parseo conserva `deckIds` y usa `deckId` como primer elemento para retrocompatibilidad.
- **Top Cut:** `topCount = placements.length`; no hay un campo separado que pueda desincronizarse.
- **Breakdown:** agrega arquetipos, mazos y resultados; enlaza a `/decks/breakdown/[archetype]`.
- **OG 1200×630:** resuelve banner local/remoto, limita tamaño a 8 MB, valida MIME y cae a un fondo sólido si falla. `revalidate = 3600`.
- **Comentarios:** los torneos comparten el sistema de comentarios con los mazos.

**Hallazgos**

- **Lint roto precisamente aquí:** `src/app/tournaments/[slug]/opengraph-image.tsx` construye JSX dentro de `try/catch`; la regla `react-hooks/error-boundaries` lo marca como 9 errores. El `try/catch` no captura errores de render de React; hay que mover la construcción fuera o usar un fallback explícito.
- El `format` del torneo es `String` libre (“Speed Duel”, “Rush Duel”, etc.); no se normaliza a `speed`/`rush`. Para filtros y métricas conviene un campo normalizado.
- El parseo de standings es tolerante, pero no hay validación Zod del JSON al crear/editar; un payload malformado puede guardarse y fallar al leer.

---

### 3.7 Personajes y Skills

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/characters` | `src/app/characters/page.tsx` | Directorio por mundo. |
| `/characters/[slug]` | `src/app/characters/[slug]/page.tsx` | Ficha, misiones, recompensas y Skills. |
| `/characters/new` | `src/app/characters/new/page.tsx` | Crear (staff). |
| `/characters/[slug]/edit` | `src/app/characters/[slug]/edit/page.tsx` | Editar (staff). |
| `/skills/[slug]` | `src/app/skills/[slug]/page.tsx` | Ficha de Skill, personajes y cartas mencionadas. |
| `/api/characters` | `src/app/api/characters/route.ts` | Listado/creación. |
| `/api/characters/[id]` | `src/app/api/characters/[id]/route.ts` | Actualización/borrado. |
| `/api/skills` | `src/app/api/skills/route.ts` | Búsqueda y detalle por nombre. |

**Funcionalidad**

- **Personajes:** agrupados por mundo (`CHARACTER_WORLDS`), con retrato local/remoto, misiones de desbloqueo, Drop Rewards y Level-Up Rewards resueltos contra `Card`.
- **Skills:** `SkillMeta` es la fuente principal; si no existe, se usa el catálogo local `src/data/skills.ts` como fallback.
- **Enlace bidireccional Personaje ↔ Skill:**
  - La ficha del personaje lista Skills exclusivas/genéricas y enlaza a `/skills/[slug]`.
  - La ficha de Skill lista personajes (`getSkillCharacterLinks`) y enlaza a `/characters/[slug]`.
  - `SkillMeta.characters` se combina con el catálogo local para enriquecer nombres e imágenes.
- **Formatos:** cada Skill tiene `format` (`speed`/`rush`). `/api/skills` acepta `format=speed|rush`; la ficha muestra la etiqueta y busca cartas mencionadas solo en ese formato.
- **Archive Skills:** se detectan por el nombre `(Archive Skill)` y se tratan como globales, sin personaje; la UI muestra “All Characters (Archive Skill)”.
- **Cartas mencionadas:** `getMentionedCards` extrae nombres entre comillas de la descripción y busca en el catálogo del formato correspondiente.
- **Recompensas:** los IDs se validan contra `Card` al crear/editar (`ensureCardsExist` en el servicio de personajes).

**Hallazgos**

- `Character` no tiene relación formal con `SkillMeta`; el vínculo es por nombre. Un renombrado en DLM puede dejar Skills “huérfanas” visualmente.
- Los arrays de IDs de recompensa no tienen FK; conviene una validación al borrar cartas o una tabla puente.
- **Proxy:** las rutas de edición de personajes no están en `src/proxy.ts`, aunque las páginas y APIs validan rol.

---

### 3.8 Noticias, guías y artículos de sets

**Rutas**

| Ruta | Archivo | Función |
|---|---|---|
| `/news` | `src/app/news/page.tsx` | Listado editorial con categorías. |
| `/news/new` | `src/app/news/new/page.tsx` | Crear noticia (staff). |
| `/news/[slug]` | `src/app/news/[slug]/page.tsx` | Detalle. |
| `/news/[slug]/edit` | `src/app/news/[slug]/edit/page.tsx` | Editar (staff). |
| `/guides` | `src/app/guides/page.tsx` | Colección de guías + destacadas. |
| `/guides/new` | `src/app/guides/new/page.tsx` | Crear guía (staff). |
| `/guides/[slug]` | `src/app/guides/[slug]/page.tsx` | Detalle. |
| `/guides/[slug]/edit` | `src/app/guides/[slug]/edit/page.tsx` | Editar (staff). |
| `/articles/sets` | `src/app/articles/sets/page.tsx` | Índice de expansiones con banner. |
| `/articles/sets/[slug]` | `src/app/articles/sets/[slug]/page.tsx` | Detalle de expansión. |
| `/api/news`, `/api/news/[id]` | — | CRUD de noticias. |
| `/api/guides`, `/api/guides/[id]` | — | CRUD de guías. |

**Funcionalidad**

- **Contenido estructurado:** `content = { tags, featuredCardNames, sections[] }`; cada sección tiene `heading`, `paragraphs`, `bullets?` y `featuredCardNames?`.
- **Editor por secciones** (`NewsEditor`, `GuideEditor`): añadir/quitar secciones, párrafos, bullets, etiquetas, portada, autor, categoría (noticias) o `featured` (guías), y selector de cartas destacadas.
- **Portadas desde sets:** `getAllSetsWithBanners()` alimenta las opciones de portada; también se acepta URL absoluta o ruta local.
- **Validación Zod:** títulos, resumen, autor, categoría, cover, tags, secciones, párrafos, bullets y cartas.
- **Slugs únicos:** `slugifyNewsTitle`/`slugifyGuideTitle` con sufijo incremental `-2`, `-3`…
- **Cartas destacadas:** se comprueban contra `Card.name`; si falta alguna, se devuelve error de validación con hasta 10 nombres.
- **Render:** las cartas destacadas abren su ficha; las portadas usan banners oficiales; los artículos enlazan a guías/noticias relacionadas.
- **Guías destacadas:** `featured` y `getFeaturedGuides()` para el panorama superior.

**Hallazgos**

- **Duplicación casi total** entre `src/lib/news/service.ts` y `src/lib/guides/service.ts` (normalización, slugs, cartas, editor). Es el mayor candidato a refactor: un servicio editorial común con un adaptador por tipo.
- **Sin HTML libre:** correcto por seguridad, pero limita formato enriquecido (negritas, enlaces inline). Si se necesita, habría que añadir un renderer seguro, no HTML crudo.
- **Sin flujo de borrador/publicación:** se publica al guardar; no hay `status` ni programación. Para una redacción seria conviene `DRAFT/PUBLISHED` y `publishedAt`.
- **Categorías de noticias** están en enum, pero las etiquetas libres (`tags`) no tienen normalización ni catálogo.

---

### 3.9 Consola de administración

**Ruta:** `/admin` (`src/app/admin/page.tsx`)

**Funcionalidad**

- **Acceso:** `EDITOR` y `ADMIN`; los `USER` se redirigen al home. Solo `ADMIN` ve y ejecuta el panel de sincronización.
- **Panel de sync** (`AdminSyncPanel`):
  - Tareas: **Sets and banners**, **Cards and acquisition**, **Banlist status**, **Skills & effects**, **Characters**.
  - El botón de personajes se rotula **SYNC CHARACTERS**.
  - Ejecuta `POST /api/admin/sync` con `{ task }`; muestra duración, resumen, salida completa y estadísticas de personajes (`created`, `updated`, `total`, `databaseTotal`).
  - Solo una tarea a la vez; aviso de no cerrar la pestaña.
- **Backend de sync** (`src/lib/admin/sync.ts`):
  - `sets` → `syncSets({ apply: true })`.
  - `cards` → `syncDlmCatalog({ mode: "quick" })`.
  - `banlist` → `syncBanlist()`.
  - `skills` → `syncSkills()`.
  - `characters` → `syncCharactersFromDlm()`.
  - Captura logs con `createSyncLogSink`, limita salida a 60.000 caracteres y resume líneas relevantes.
- **Comunidad y moderación** (`AdminCommunityActivity`):
  - KPIs: usuarios totales/nuevos 7d, mazos públicos totales/nuevos 7d, pendientes de verificar, comentarios totales/nuevos 7d.
  - Pestañas: **Recent Decks**, **Registrations**, **Comments**.
  - Mazos: verificar/desverificar y publicar/ocultar; actualización optimista y rollback si falla.
  - Usuarios: cambiar rol entre `USER` y `EDITOR`; solo `ADMIN`; no puede cambiarse a sí mismo ni tocar cuentas `ADMIN`.
  - Comentarios: borrar con confirmación.
  - Emails: `ADMIN` ve el correo completo; `EDITOR` lo ve enmascarado (`a•••@dominio`).
- **APIs de administración:**
  - `POST /api/admin/sync` — solo `ADMIN`, `runtime = nodejs`, `maxDuration = 60`.
  - `PATCH /api/admin/activity/decks/[id]` — `EDITOR`/`ADMIN`, `verified`/`isPublic`.
  - `PATCH /api/admin/activity/users/[id]` — solo `ADMIN`, rol `USER`/`EDITOR`.
  - `DELETE /api/admin/activity/comments/[id]` — `EDITOR`/`ADMIN`.

**Hallazgos**

- **Listas limitadas:** 10 usuarios, 12 mazos y 10 comentarios; no hay paginación ni búsqueda en la consola.
- **Sin auditoría:** no se registra quién cambió un rol, verificó un mazo o borró un comentario.
- **`maxDuration = 60`:** puede ser insuficiente para una sync completa de cartas/personajes en Vercel. Conviene mover a background job/queue o aumentar el límite según el plan.
- **`revalidatePath("/", "layout")`** tras sync invalida toda la app; es correcto para consistencia, pero costoso. Una revalidación selectiva sería más eficiente.
- **Sin timeout explícito** en los `fetch` de sync (solo reintentos); una API externa lenta puede consumir la duración completa.

---

### 3.10 Identidad visual y responsive

**Archivos**

- `src/components/Logo.tsx` — SVG inline de dos cartas con estrella y texto `CARD META`.
- `src/app/icon.svg` — icono 72×72 con el mismo motivo.
- `src/app/favicon.ico` — favicon.
- `src/components/Navbar.tsx` — navegación sticky, menú móvil, buscador global y menú de usuario.
- `src/components/Footer.tsx` — pie editorial.
- `src/app/globals.css` — tokens de color, radios, sombras, transiciones y tema Tailwind 4.
- `src/app/layout.tsx` — fuentes Geist/Geist Mono, metadatos globales, `lang="es"`.

**Funcionalidad**

- **Mobile-first:** navbar con hamburguesa, logo centrado en móvil, menú desplegable y navegación de escritorio a partir de `md`.
- **Sistema de tokens:** `--background`, `--surface`, `--foreground`, `--primary`, estados, radios y sombras; se exponen a Tailwind con `@theme inline`.
- **Búsqueda global** integrada en navbar con `Ctrl+K`.
- **Jerarquía visual:** tipografías black/uppercase, tracking amplio, bordes sutiles, gradientes azules y acentos por módulo (ámbar en admin, violeta en Skills, etc.).
- **Estados:** skeletons, empty states, badges de rareza, banlist, tier, formato, verificación y logros.
- **Responsive:** grids de 2/3 columnas, contenedores `max-w-*`, tipografías escaladas `sm:`/`lg:`.

**Hallazgos**

- **`xmlns` inválido:** tanto `Logo.tsx` como `icon.svg` usan `xmlns="http://w3.org"` en lugar de `http://www.w3.org/2000/svg`. En SVG inline el navegador suele tolerarlo, pero como archivo servido (`/icon.svg`) puede fallar en crawlers o visores estrictos.
- **`public/logo.png` no existe:** `src/app/layout.tsx` declara `openGraph.images` y `twitter.images` con `/logo.png`; solo hay `public/logo.svg`. Las tarjetas sociales por defecto quedan rotas.
- **`metadataBase` inseguro:** si `NEXT_PUBLIC_APP_URL` no está definido, cae a `https://vercel.app`, generando URLs absolutas incorrectas.
- **Idioma:** `<html lang="es">` pero la UI está mayoritariamente en inglés. Conviene alinear `lang` con el contenido o implementar i18n.
- **Sin manifest PWA** ni set completo de iconos (192/512, apple-touch-icon, maskable).

---

### 3.11 Otras rutas y páginas de soporte

| Ruta | Archivo | Función |
|---|---|---|
| `/` | `src/app/page.tsx` | Home con tarjetas de acceso, quick links, últimos torneos/noticias. |
| `/login`, `/register` | `src/app/login/page.tsx`, `src/app/register/page.tsx` | Autenticación local y Discord. |
| `/user/settings` | `src/app/user/settings/page.tsx` | Perfil: display name, avatar, orden de cartas. |
| `/user/[username]` | `src/app/user/[username]/page.tsx` | Perfil público, logros y mazos. |
| `/about`, `/contact`, `/privacy`, `/terms` | `src/app/*/page.tsx` | Páginas legales/institucionales. |
| `/meta`, `/meta/[id]` | `src/app/meta/*` | Legacy de Tier List/Meta. |
| `/top-deck` | `src/app/top-deck/page.tsx` | Legacy de top deck. |
| `/deck-builder` | `src/app/deck-builder/page.tsx` | Builder legacy. |
| `/deck-builder/import` | `src/app/deck-builder/import/page.tsx` | Import legacy. |

**Hallazgo:** las rutas legacy conviven con las nuevas y no están documentadas. Deben redirigirse con `redirect()` o eliminarse para evitar duplicación de SEO, confusión de usuario y deuda de mantenimiento.

---

## 4. Estado de verificación y próximos pasos

### 4.1 Qué se ha verificado

| Comprobación | Comando | Resultado |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **OK**, sin errores. |
| Tests unitarios | `npm test` | **OK**, 67 tests / 16 suites, 0 fallos. |
| Lint | `npm run lint` | **FALLA**: 9 errores, 15 advertencias. |
| Build de producción | `npm run build` | **No ejecutado** (evita generar artefactos y depends de base de datos/entorno). |
| Base de datos | — | **No tocada**; solo lectura de esquema y código. |
| Navegación manual | — | **No ejecutada**; auditoría estática. |

**Tests que pasan (67):** reglas de mazo, banlist compartida, No limits, artes alternativos, logros, placements, verificación, orden de cartas, extracción de nombres entre comillas, búsqueda de Skills y paginación.

**Errores de lint (9):** todos en `src/app/tournaments/[slug]/opengraph-image.tsx`, regla `react-hooks/error-boundaries`, por construir JSX dentro de `try/catch` (líneas 312, 327, 343, 356, 364, 371, 390, 405, 418).

**Advertencias destacadas (15):**

- `DISCORD_STATE_MAX_AGE_SECONDS` importado y no usado en `src/app/api/auth/discord/callback/route.ts`.
- `CalendarDays` no usado en `src/app/tournaments/page.tsx`.
- `Tier`, `Button`, `Link`, `CARD_PAGE_SIZE`, `CardsApiResponse` no usados en varios componentes.
- `format` no usado en `src/lib/decks/draft.ts:585` y `src/lib/decks/validation.ts:324`.
- Dependencia faltante `format` en `CatalogPane.tsx` (`react-hooks/exhaustive-deps`).
- Uso de `<img>` en varios componentes (rendimiento/LCP).

### 4.2 Evaluación de calidad

**Lo que está bien**

- TypeScript estricto y compilación limpia.
- Separación de dominio muy superior a la media de proyectos Next.js pequeños.
- Validación Zod consistente en auth, mazos, noticias, guías, personajes y Tier List.
- Reglas de negocio críticas probadas (banlist, 3 copias, zonas, No limits).
- Seguridad de sesión bien resuelta para el tamaño del proyecto.
- UI coherente, responsive y con buenos estados de carga/error.

**Lo que impide llamarlo “listo para producción sin reservas”**

1. **Lint roto** y sin CI que lo bloquee o lo ignore conscientemente.
2. **Assets de marca incompletos** (`logo.png`) y `xmlns` incorrecto.
3. **SEO técnico incompleto**: sin sitemap/robots/canonical, `metadataBase` con fallback pobre, rutas legacy duplicadas.
4. **QA insuficiente** en APIs y flujos críticos.
5. **Operación de sync** dependiente de timeouts y de una API externa.
6. **Documentación** inexistente para nuevos colaboradores.

### 4.3 Deuda técnica priorizada

#### Prioridad alta (corregir antes de campaña/crecimiento)

| # | Problema | Archivo(s) | Acción recomendada |
|---|---|---|---|
| 1 | Lint falla por JSX en `try/catch` | `src/app/tournaments/[slug]/opengraph-image.tsx` | Extraer el árbol JSX a una función/componente y usar `.catch()` para el fallback; o renderizar fuera del `try`. |
| 2 | `logo.png` inexistente en metadatos | `src/app/layout.tsx`, `public/` | Generar `public/logo.png` 512×512 (y 1200×630 OG) o cambiar las referencias a un asset existente. |
| 3 | `metadataBase` cae a `vercel.app` | `src/app/layout.tsx` | Validar `NEXT_PUBLIC_APP_URL` al arrancar y usar el dominio real; fallback local explícito. |
| 4 | `xmlns` SVG incorrecto | `src/components/Logo.tsx`, `src/app/icon.svg` | Cambiar a `http://www.w3.org/2000/svg`. |
| 5 | Rewrite de imágenes dudoso | `next.config.js` | Verificar el destino real de YGOPRODeck o eliminar el rewrite. |
| 6 | Sin sitemap/robots/canonical | `src/app/` | Añadir `sitemap.ts`, `robots.ts` y `alternates.canonical` por página. |
| 7 | Rutas legacy duplicadas | `/meta`, `/top-deck`, `/deck-builder` | Redirigir 301 a las rutas nuevas y eliminar código muerto. |
| 8 | Sin CI de calidad | raíz | Pipeline con `tsc`, `lint`, `test` y build. |

#### Prioridad media (siguiente iteración)

| # | Problema | Acción |
|---|---|---|
| 9 | Sin E2E/API tests | Añadir Playwright para auth, deck create/edit, admin moderation y simulador. |
| 10 | Sin rate limiting/CSRF | Limitar login/registro/comentarios y validar `Origin` en mutaciones. |
| 11 | Sync con `maxDuration=60` | Mover a job en background/queue o ajustar límite; añadir timeouts a `fetch`. |
| 12 | Duplicación news/guides | Servicio editorial común + adaptadores. |
| 13 | Integridad de Skills/recompensas | Tablas puente o validación al borrar cartas; normalizar enums. |
| 14 | Admin sin paginación/auditoría | Paginación, búsqueda y log de acciones. |
| 15 | `.env.example` corrupto | Reescribir en UTF-8 y documentar Neon/Discord/dominio. |
| 16 | `lang="es"` vs UI inglesa | Decidir idioma principal o implementar i18n. |

#### Prioridad baja (pulido)

- Sustituir `<img>` por `next/image` donde aporte LCP.
- Limpiar imports/variables no usados.
- Añadir `not-found.tsx`, `error.tsx` y `loading.tsx` por segmento.
- Revisar `images.unoptimized` y `remotePatterns` wildcard.
- Añadir tests de `hypergeometric` y del pool de cajas.
- Documentar el contrato de `Card.obtain`.

### 4.4 Roadmap recomendado

#### 0–30 días — “release limpio”

1. Corregir los 9 errores de lint y dejar `npm run lint` en verde.
2. Generar `logo.png` + OG base 1200×630 y corregir `xmlns`.
3. Cerrar SEO mínimo: `metadataBase` real, `sitemap.ts`, `robots.ts`, canonical y redirecciones legacy.
4. Añadir CI con `tsc`, `lint`, `test`.
5. Reescribir `README.md` y `.env.example` (UTF-8).
6. Añadir `/characters/new` y `/characters/[slug]/edit` al proxy.
7. Verificar el rewrite de imágenes y el fallback `/cards/{id}.jpg`.

#### 30–90 días — “calidad y operación”

1. Playwright E2E para los flujos críticos.
2. Rate limiting y comprobación de `Origin` en auth/comentarios.
3. Sync como job background con timeouts y reintentos acotados.
4. Refactor del servicio editorial común.
5. Normalizar `format` y `banlistStatus` a enums o validadores centrales.
6. Paginación/búsqueda/auditoría en admin.
7. Observabilidad: logs estructurados, Sentry y healthcheck.

#### 90+ días — “marca y crecimiento”

1. **Identidad visual final:** kit de logo (SVG/PNG/monocromo), iconos PWA, plantillas OG por módulo, guía de estilo.
2. **Dominio `.com`:** comprar/configurar DNS, TLS, `NEXT_PUBLIC_APP_URL`, callback de Discord, redirects 301, Search Console y verificación de canonical.
3. **SEO de crecimiento:** landings por arquetipo, por carta y por torneo; datos estructurados (`BreadcrumbList`, `Article`, `ItemList`); contenido actualizado.
4. **Comunidad:** perfiles públicos más ricos, comentarios paginados, notificaciones, moderación con historial.
5. **Internacionalización:** español/inglés si el público lo justifica; alinear `lang` y metadatos.
6. **Analítica de producto:** eventos de deck creation, simulator usage, búsquedas sin resultado y retención.

---

## 5. Anexos: mapa de rutas, APIs y archivos clave

### 5.1 Páginas (45)

```
/                         /about                    /admin
/articles/sets            /articles/sets/[slug]     /cards
/cards/[slug]             /characters               /characters/[slug]
/characters/[slug]/edit   /characters/new           /contact
/deck-builder             /deck-builder/import      /decks
/decks/[slug]/[identifier] /decks/[slug]/edit        /decks/breakdown/[archetype]
/decks/mine               /decks/new                /guides
/guides/[slug]            /guides/[slug]/edit       /guides/new
/login                    /meta                     /meta/[id]
/news                     /news/[slug]              /news/[slug]/edit
/news/new                 /privacy                  /register
/simulator                /skills/[slug]            /terms
/tier-list                /top-deck                 /tournaments
/tournaments/[slug]       /tournaments/[slug]/edit  /tournaments/new
/user/[username]          /user/settings
```

Además: `src/app/tournaments/[slug]/opengraph-image.tsx` y `src/app/decks/[slug]/[identifier]/opengraph-image.tsx`.

### 5.2 APIs (34)

**Auth (6):** `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/discord`, `/api/auth/discord/callback`

**Catálogo y búsqueda (6):** `/api/cards`, `/api/skills`, `/api/archetypes`, `/api/search/articles`, `/api/search/sets`, `/api/characters` (+ `/api/characters/[id]`)

**Mazos (4):** `/api/decks`, `/api/decks/[id]`, `/api/decks/[id]/verify`, `/api/decks/import`

**Simulador (3):** `/api/simulator/boxes`, `/api/simulator/boxes/[boxName]`, `/api/simulator/decks`

**Editorial (4):** `/api/news`, `/api/news/[id]`, `/api/guides`, `/api/guides/[id]`

**Tier List (2):** `/api/tier-entries`, `/api/tier-entries/[id]`

**Torneos (2):** `/api/tournaments`, `/api/tournaments/[id]`

**Comunidad (1):** `/api/comments`

**Usuario (1):** `/api/user/settings`

**Admin (4):** `/api/admin/sync`, `/api/admin/activity/decks/[id]`, `/api/admin/activity/users/[id]`, `/api/admin/activity/comments/[id]`

### 5.3 Archivos especialmente relevantes

| Área | Archivo |
|---|---|
| Esquema de datos | `prisma/schema.prisma` |
| Reglas de mazo | `src/lib/decks/rules.ts`, `src/lib/decks/draft.ts`, `src/lib/decks/validation.ts` |
| Servicio de mazos | `src/lib/decks/service.ts`, `src/lib/decks/slug.ts`, `src/lib/decks/achievements.ts` |
| Buscador de cartas | `src/lib/queryCards.ts`, `src/app/api/cards/route.ts` |
| Buscador global | `src/components/search/GlobalCardSearch.tsx` |
| Simulador | `src/lib/simulator/probability.ts`, `src/lib/simulator/boxes.ts`, `src/components/simulator/TestHandSimulator.tsx` |
| Tier List | `src/lib/tier-list.ts`, `src/lib/tier-entries/*`, `src/components/tier-list/*` |
| Torneos | `src/lib/tournaments.ts`, `src/app/tournaments/[slug]/opengraph-image.tsx` |
| Personajes/Skills | `src/lib/characters/*`, `src/lib/skills/*`, `src/app/characters/*`, `src/app/skills/[slug]/page.tsx` |
| Noticias/Guías | `src/lib/news/*`, `src/lib/guides/*`, `src/components/news/editor/*`, `src/components/guides/editor/*` |
| Admin | `src/app/admin/page.tsx`, `src/lib/admin/*`, `src/components/admin/*` |
| Sync | `src/lib/sync/*`, `scripts/*` |
| Auth | `src/lib/auth/*`, `src/proxy.ts`, `src/app/api/auth/*` |
| Identidad | `src/components/Logo.tsx`, `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/globals.css`, `src/app/layout.tsx` |
| Configuración | `next.config.js`, `package.json`, `.env.example`, `tsconfig.json` |

### 5.4 Scripts disponibles

```json
{
  "dev": "next dev",
  "build": "prisma generate && next build",
  "start": "next start",
  "lint": "eslint",
  "test": "tsx --test ...",
  "cards:rarities": "tsx scripts/updateRarities.ts",
  "cards:slugs": "tsx scripts/populateCardSlugs.ts",
  "cards:obtain": "tsx scripts/updateObtain.ts",
  "cards:banlist": "tsx scripts/syncBanlist.ts",
  "cards:rush": "tsx scripts/syncRushCards.ts",
  "cards:sync": "tsx scripts/syncDlmCatalog.ts",
  "cards:alt-arts": "tsx scripts/syncSpeedAltArts.ts",
  "sets:sync": "tsx scripts/syncSetMeta.ts",
  "skills:sync": "tsx scripts/syncSkills.ts",
  "guides:seed": "tsx prisma/seedGuides.ts",
  "news:seed": "tsx prisma/seedNews.ts"
}
```

### 5.5 Conclusión

Card Meta ya es una plataforma completa y demostrable, con una base técnica seria y un dominio de negocio bien modelado. El siguiente salto no es “añadir más features”, sino **cerrar la calidad de release**: lint, assets de marca, SEO técnico, CI, pruebas de flujo y documentación. Con esas piezas, el proyecto pasa de “producto avanzado” a “producto listo para crecer con una marca y un dominio propios”.

---

*Fin del informe.*
