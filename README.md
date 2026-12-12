# Card Meta

**Card Meta** es una plataforma competitiva de Yu-Gi-Oh! Duel Links centrada en los formatos **Speed Duel** y **Rush Duel**. Reúne catálogo de cartas, mazos de la comunidad, Tier List editorial, resultados de torneos, simulador de sobres y manos, enciclopedia de personajes y Skills, noticias, guías y una consola de administración para el staff.

El proyecto usa **Next.js 16 con App Router**, React 19, TypeScript, Tailwind CSS 4 y **Prisma 7 sobre PostgreSQL/Neon**. La autenticación combina sesiones JWT con contraseña local y Discord OAuth2.

---

## Módulos principales

| Ruta | Módulo | Descripción |
|---|---|---|
| `/cards` | Catálogo | Buscador y filtros de cartas Speed/Rush, rareza, atributo, nivel, banlist, arquetipo, obtención y artes alternativos. |
| `/decks` | Mazos | Explorador de mazos públicos por arquetipo, Skill, formato y resultado competitivo. |
| `/decks/new` | Deck Builder | Creador de mazos con reglas de Duel Links: Main 20–30, Extra máximo 9, límite de 3 copias por nombre y banlist compartida. |
| `/tier-list` | Tier List | Ranking editorial por bandas (`TIER_1`, `TIER_2`, `TIER_3`, `HIGH_POTENTIAL`) con Power Score y gestión para `EDITOR`/`ADMIN`. |
| `/tournaments` | Torneos | Reportes de torneos, Top Cut, Conquest/multi-deck, breakdown de arquetipos y mazos enlazados. |
| `/simulator` | Simulador | Apertura de sobres con pool finito y Test Hand con probabilidad hipergeométrica exacta. |
| `/characters` | Personajes | Enciclopedia por mundo, misiones de desbloqueo, Drop Rewards, Level-Up Rewards y Skills. |
| `/skills/[slug]` | Skills | Ficha de Skill, personajes asociados y cartas mencionadas en su texto. |
| `/news` | Noticias | Noticias editoriales por categoría: actualizaciones, eventos, cajas y banlist. |
| `/guides` | Guías | Guías destacadas con contenido estructurado y cartas destacadas validadas contra el catálogo. |
| `/articles/sets` | Expansiones | Índice y detalle de cajas/expansiones con banners y fecha de lanzamiento. |
| `/admin` | Administración | Sincronización DLM, moderación de mazos/comentarios y gestión de roles. Solo `EDITOR`/`ADMIN`; la sincronización es exclusiva de `ADMIN`. |

Rutas legacy como `/meta`, `/top-deck` y `/deck-builder` redirigen a sus equivalentes actuales para evitar contenido duplicado.

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Route Handlers) |
| UI | React 19 + Tailwind CSS 4 + Lucide React |
| Lenguaje | TypeScript 5 en modo estricto |
| Base de datos | PostgreSQL (compatible con Neon) |
| ORM | Prisma 7 + `@prisma/adapter-pg` |
| Autenticación | JWT con `jose` + bcryptjs + Discord OAuth2 |
| Validación | Zod 4 |
| Tests | `tsx --test` |
| Lint | ESLint 9 + `eslint-config-next` |
| Despliegue | Vercel |

La aplicación sigue una separación por capas:

```text
src/
├─ app/          Rutas, páginas, layouts, metadata y API Route Handlers
├─ components/   Componentes de UI (server y client)
├─ lib/          Dominio: auth, decks, cartas, Skills, personajes, noticias, sync
├─ services/     Consultas de mazos y arquetipos
├─ types/        DTOs y tipos compartidos
├─ data/         Catálogos locales de respaldo
└─ proxy.ts      Protección de rutas (reemplaza middleware)
```

---

## Requisitos

- **Node.js 20 o superior**
- **npm 10 o superior**
- **PostgreSQL 16** local o una base **Neon** accesible
- Credenciales de Discord OAuth2 solo si se quiere habilitar el acceso con Discord

---

## Instalación local

1. **Clonar el repositorio y entrar en la carpeta**

   ```bash
   git clone <url-del-repositorio>
   cd card-meta
   ```

2. **Instalar dependencias**

   ```bash
   npm install
   ```

3. **Crear el archivo de entorno**

   ```bash
   cp .env.example .env
   ```

   En PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

4. **Configurar `.env`**

   Como mínimo, define:

   ```env
   DATABASE_URL="postgresql://usuario:password@localhost:5432/cardmeta?schema=public"
   AUTH_SECRET="un-secreto-aleatorio-de-al-menos-32-caracteres"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   ```

   Puedes generar un `AUTH_SECRET` seguro con:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Para Discord OAuth2, completa `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` y, si hace falta, `DISCORD_REDIRECT_URI`. Si se omite, se usa `NEXT_PUBLIC_APP_URL + /api/auth/discord/callback`.

5. **Generar el cliente de Prisma**

   ```bash
   npx prisma generate
   ```

6. **Crear o actualizar el esquema de base de datos**

   ```bash
   npx prisma db push
   ```

   Este comando sincroniza `prisma/schema.prisma` con la base indicada en `DATABASE_URL`.

7. **Cargar contenido inicial (opcional)**

   ```bash
   npm run guides:seed
   npm run news:seed
   ```

8. **Sincronizar catálogo desde Duel Links Meta (opcional)**

   ```bash
   npm run sets:sync
   npm run cards:sync
   npm run skills:sync
   npm run cards:banlist
   ```

9. **Arrancar el entorno de desarrollo**

   ```bash
   npm run dev
   ```

   Abre [http://localhost:3000](http://localhost:3000).

> Para ejecutar las tareas de sincronización desde la interfaz hace falta una cuenta `ADMIN`. También se pueden lanzar por CLI con los scripts anteriores.

---

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL/Neon. En Neon debe incluir `sslmode=require`. |
| `AUTH_SECRET` | Sí | Secreto HS256 para firmar las sesiones JWT. Mínimo 32 caracteres. |
| `NEXT_PUBLIC_APP_URL` | Recomendada | URL pública de la app. Se usa en `metadataBase`, sitemap, robots, Open Graph y callback de Discord. |
| `DISCORD_CLIENT_ID` | No | Client ID de la aplicación de Discord. |
| `DISCORD_CLIENT_SECRET` | No | Client Secret de Discord. Nunca debe exponerse al cliente. |
| `DISCORD_REDIRECT_URI` | No | Callback explícito de Discord. Si falta, se construye desde `NEXT_PUBLIC_APP_URL`. |
| `NEXT_PUBLIC_DISCORD_INVITE_URL` | No | URL pública de invitación a la comunidad de Discord. |
| `VERCEL_URL` / `VERCEL_PROJECT_PRODUCTION_URL` | No | Las inyecta Vercel automáticamente para resolver el callback de Discord en preview/producción. |

Consulta `.env.example` para ver valores de ejemplo seguros. **No subas nunca tu `.env` real al repositorio.**

---

## Scripts útiles

| Script | Qué hace |
|---|---|
| `npm run dev` | Arranca Next.js en modo desarrollo. |
| `npm run build` | Genera el cliente Prisma y compila la aplicación para producción. |
| `npm run start` | Sirve el build de producción. |
| `npm run lint` | Ejecuta ESLint. |
| `npm test` | Ejecuta los tests unitarios con `tsx --test`. |
| `npm run cards:sync` | Sincroniza el catálogo principal de cartas desde Duel Links Meta. |
| `npm run cards:banlist` | Sincroniza el estado de la banlist. |
| `npm run cards:rarities` | Actualiza rarezas de cartas. |
| `npm run cards:slugs` | Rellena slugs de cartas. |
| `npm run cards:obtain` | Actualiza las fuentes de obtención. |
| `npm run cards:rush` | Sincroniza cartas Rush. |
| `npm run cards:alt-arts` | Sincroniza artes alternativos de Speed Duel. |
| `npm run sets:sync` | Sincroniza expansiones y banners. |
| `npm run skills:sync` | Sincroniza Skills y sus personajes. |
| `npm run guides:seed` | Carga guías iniciales. |
| `npm run news:seed` | Carga noticias iniciales. |

---

## Roles del sistema

| Rol | Permisos |
|---|---|
| `USER` | Consulta catálogo, mazos, torneos, noticias, guías y simulador. Puede crear sus propios mazos y comentar. |
| `EDITOR` | Todo lo anterior + gestión de Tier List, torneos, personajes, noticias y guías. Puede moderar mazos y comentarios desde `/admin`. |
| `ADMIN` | Todo lo de `EDITOR` + sincronización de catálogo, ejecución de tareas DLM y cambios de rol de usuarios. |

La protección se aplica en dos capas:

1. `src/proxy.ts` redirige a `/login` o fuera de la sección si la sesión no tiene permisos.
2. Cada Route Handler vuelve a comprobar sesión y rol antes de mutar datos.

---

## Base de datos y sincronización

El esquema Prisma incluye, entre otros:

- `User`, `Deck`, `DeckCard`, `Card`, `CardAltArt`
- `Archetype`, `SetMeta`
- `Tournament`, `TierEntry`
- `Character`, `SkillMeta`
- `Guide`, `NewsArticle`, `Comment`

Las tareas de sincronización viven en `src/lib/sync/` y `scripts/`, y son idempotentes: pueden ejecutarse varias veces sin duplicar registros. Los datos editoriales (noticias y guías) usan JSON estructurado validado con Zod, no HTML libre.

---

## Despliegue en Vercel + Neon

1. **Crear la base de datos en Neon**
   - Crea un proyecto y una base PostgreSQL.
   - Copia la cadena de conexión e incluye `sslmode=require`.

2. **Importar el repositorio en Vercel**
   - Framework: Next.js.
   - Build Command: `npm run build` (ya incluye `prisma generate`).
   - Install Command: `npm ci`.

3. **Configurar variables de entorno en Vercel**
   - `DATABASE_URL`
   - `AUTH_SECRET`
   - `NEXT_PUBLIC_APP_URL` con el dominio final, por ejemplo `https://card-meta.vercel.app`
   - `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` y, opcionalmente, `DISCORD_REDIRECT_URI`
   - `NEXT_PUBLIC_DISCORD_INVITE_URL` si se muestra la comunidad

4. **Preparar el esquema en producción**

   ```bash
   npx prisma db push
   ```

   Ejecuta el comando con la `DATABASE_URL` de producción. Si más adelante se añaden migraciones versionadas, sustituye `db push` por `prisma migrate deploy`.

5. **Configurar Discord OAuth2**
   - Añade como redirect permitido:
     `https://TU_DOMINIO/api/auth/discord/callback`
   - Scopes usados: `identify email`.

6. **Desplegar**
   - Vercel compila y publica la aplicación.
   - Tras el primer despliegue, entra como `ADMIN` y ejecuta la sincronización inicial desde `/admin` o por CLI.

7. **Verificar SEO y assets**
   - `/robots.txt`
   - `/sitemap.xml`
   - `/logo.png` (512 × 512)
   - Metadatos Open Graph y Twitter

---

## Integración continua

El repositorio incluye `.github/workflows/ci.yml`. El pipeline se ejecuta en cada `push` y `pull_request` hacia `master` con Node.js 20 y caché de npm.

Comprueba, en este orden:

1. `npm ci`
2. `npx prisma generate`
3. `npx prisma db push` contra un PostgreSQL efímero del propio job
4. `npx tsc --noEmit`
5. `npm run lint`
6. `npm test`
7. `npm run build`

Las credenciales del PostgreSQL de CI son valores dummy locales del contenedor; no se usan secretos reales. Esto permite validar el build completo en cada commit sin depender de Neon.

---

## Calidad y convenciones

- TypeScript estricto y alias `@/*` para `src/*`.
- Server Components por defecto; `"use client"` solo en islas interactivas.
- Validación de entrada con Zod en auth, mazos, noticias, guías, personajes y Tier List.
- Reglas competitivas centralizadas en `src/lib/decks/` y compartidas entre cliente y servidor.
- `revalidatePath` tras mutaciones y sincronizaciones.
- Imágenes locales en `public/cards` y banners en `public/banners`; ambos directorios pueden quedar fuera de Git por tamaño.

---

## Licencia

Proyecto privado de Card Meta. Yu-Gi-Oh! y Duel Links son marcas de Konami. Este proyecto no está afiliado oficialmente a Konami ni a Duel Links Meta.
