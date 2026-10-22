# CondoVerse

แพลตฟอร์มค้นหาและจองคอนโดผ่านโลก 3D สร้างตาม `CondoVerse_NEW_PROJECT_Master_Prompt.txt` และภาพอ้างอิงใน `imgs/`

## Run locally (Windows / XAMPP)

```powershell
npm install
# Copy .env.example to .env and configure your database and auth secrets.
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000. Enable MySQL in XAMPP first. This checkout uses a separate development database named `condo_verse_new`; the existing `condoverse` database is not modified. XAMPP on the current machine supplies MariaDB 10.4.32, which Prisma accesses using its MySQL connector. MySQL 8+ can be used with the same schema and migrations.

Local `.env` contains randomly generated, uncommitted development passwords for `admin@condoverse.local` and `resident@condoverse.local`. Read the `SEED_ADMIN_PASSWORD` / `SEED_USER_PASSWORD` values locally to sign in. Seeding preserves existing accounts and project records; it does not reset passwords or overwrite edits. No default password is stored in source code. New users can register through `/register`.

For a fresh machine, create a new database and a dedicated user with privileges only for that database. Configure `DATABASE_URL` accordingly. Do not use XAMPP's root account in production.

## Architecture

- Next.js 16 App Router, React 19, strict TypeScript, Tailwind 4 and shared CSS design tokens.
- Three.js, React Three Fiber and Drei; GLBs load on demand, independent of business data.
- Prisma 6, MySQL/MariaDB, versioned migrations. No localStorage business-data substitute.
- NextAuth credentials, bcrypt password hashes, signed persistent HTTP-only sessions. Roles are re-read from the database for privileged operations.
- Zod validates writes; admin API handlers authorize every request. Same-origin checks guard state changes. Login attempts are throttled in the database.
- The booking service locks the room row in a transaction. A unique active-room claim prevents duplicate reservations. Both price and availability are read on the server.
- `src/lib/` contains auth, database, booking, project, asset and mapping logic. `src/components/condo3d/` separates building, room, panorama and camera behavior.

## Database

`prisma/schema.prisma` defines User, Project, Building, Floor, RoomType, Room, Booking, Favorite, RecentView, Asset, ModelMapping and RateLimit.

```text
Project → Building → Floor → Room → Booking ← User
                              ↑                ↓
                           RoomType         Favorite / RecentView

Asset → building / floor / room-type models, floor plans
Asset → ModelMapping → a Floor OR a Room
```

Room states: AVAILABLE, RESERVED, SOLD, MAINTENANCE, HIDDEN. Booking states: PENDING, APPROVED, REJECTED, CANCELLED. A pending request holds a room as RESERVED immediately. Approval keeps the hold; rejection or customer cancellation of a pending request releases it. Approved reservations require further business coordination rather than an unrestricted customer cancellation.

## Routes

| Customer | Purpose |
| --- | --- |
| `/` | Interactive Earth, database markers, preview cards and accessible residence list |
| `/explore` | Location, budget, bedroom, room-type and availability filters |
| `/projects/[slug]` | Architecture showcase, amenities and pricing |
| `/projects/[slug]/3d` | Building → floor → residence selection; shareable URL state |
| `/rooms/[id]` | Room details, availability, favorites and reservation entry |
| `/rooms/[id]/3d` | 3D, floor plan, walk and 360° modes |
| `/booking/[roomId]` | Authenticated reservation request |
| `/dashboard` | Account overview |
| `/dashboard/bookings`, `/favorites`, `/profile`, `/recent` | Account sections (each under `/dashboard`) |
| `/login`, `/register` | Credentials authentication |
| `/list-your-condo` | Signed-in property partner submission form, address search and submission status |

`/admin` includes portfolio counts and recent bookings. `/admin/projects`, `/buildings`, `/floors`, `/rooms`, `/room-types`, `/assets`, `/mappings`, `/bookings`, `/users` are all under `/admin` and protected on the server. Projects/buildings can be archived and restored; rooms can be unpublished. Foreign-key constraints protect records that are still in use. User roles are not editable through the general CMS.

`/admin/submissions` shows property partner requests, including separate street, subdistrict, district, province and postal-code fields, a verified map link, contact details and review history. A signed-in user submits through `/list-your-condo`; coordinates are required and may come from address search or manual entry. An administrator can approve or reject a pending request. Approval creates an **unpublished** project draft with its saved coordinates and address. The administrator adds verified media, buildings and rooms in the normal CMS, then publishes the project to place it on the Earth map. Approval is transactional, so reviewing the same request twice cannot create a duplicate project.

## Add a condominium without changing source

1. Sign in as an administrator and open **Projects → Add project**. Enter the name, slug, location, latitude/longitude, starting price, cover image and amenities. Keep it unpublished while preparing it.
2. Create its buildings. Set the floor count and associate each building with its project.
3. Upload models and images in **Asset library**. Set each asset's project where applicable. Local uploads live in `.data/uploads` and are served by a validated media route, so newly uploaded assets work without rebuilding. Configure Cloudinary for hosted media, or explicitly set `MEDIA_STORAGE=local` on a Node host with a persistent disk.
4. Associate a building GLB through the building editor.
5. Use **Floors → Bulk generate floors**. Create reusable room types, then create or bulk-generate rooms for each floor. Set actual price, status, area, direction and view.
6. Map imported nodes through **Model mapping**. Uploading a GLB extracts actual node names. Select an asset, choose a node and select exactly one floor or room target.
7. Add optional room-type floor plans/hotspots and room panorama metadata. Configure a project image sequence when frames are available.
8. Publish the project. It appears on Earth using its database coordinates. Available counts are calculated from its published Room records. Building viewers refresh status every 15 seconds and on window focus; reservations always revalidate immediately on the server.

## Model and media preparation

Convert `.blend`, `.fbx` or `.obj` in Blender, apply transforms, keep a sensible metre scale, name distinct floor/room nodes, and export **GLB 2.0**. Self-contained GLTF with embedded resources is also accepted. External file dependencies and duplicate node names are rejected during upload. Compressed assets should be tested with the configured Three.js loader before publishing.

Recommended names: `Floor_05`, `Room_0502`, and room groups `Architecture`, `Living`, `Bedroom`, `Kitchen`, `Bathroom`, `Balcony`, `Furniture`. Custom names work through mappings. A merged mesh is displayable but cannot support independent floor/room interaction until separated in Blender. The accessible floor/room list remains usable without a selectable model.

Sample models and panoramas are illustrative geometry, not surveyed plans of real properties. The provided user image is used as visual inspiration; it is not pasted over the interactive interface. Photo/texture sources are listed in `public/ASSET-CREDITS.md`. Replace seed prices, addresses and all illustrative assets with verified property content before a public launch.

Generate the included development assets again:

```powershell
node scripts/download-assets.mjs
npx tsx scripts/generate-models.ts
```

Project image sequence JSON:

```json
{"pattern":"/sequences/residence/frame_{frame}.webp","frameCount":120,"mobilePattern":"/sequences/residence/mobile/frame_{frame}.webp","mobileFrameCount":60}
```

`{frame}` expands to four-digit numbers beginning at `0001`. The renderer progressively preloads nearby frames, bounds its cache, scales the canvas by DPR, respects reduced motion, and falls back to the project cover when frames are missing. No photographic frame sequence was supplied; seed projects use the cover fallback until one is configured.

Room panorama JSON:

```json
[{"name":"Living Room","url":"/panoramas/living.jpg","hotspots":[{"label":"Bedroom","target":"Bedroom","position":[3,0,-3]}]},{"name":"Bedroom","url":"/panoramas/bedroom.jpg"}]
```

Use 2:1 equirectangular images. Room-type hotspot JSON is an array of `{"label":"Living Room","position":[-1,1,1]}` objects. Advanced media metadata is editable as validated JSON in the CMS.

## Environment variables

See `.env.example`. Required: `DATABASE_URL`, `AUTH_SECRET` (or `NEXTAUTH_SECRET`), `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`. Development seed accounts are opt-in via `SEED_ADMIN_EMAIL/PASSWORD` and `SEED_USER_EMAIL/PASSWORD`. Hosted media uses `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; an explicitly configured `MEDIA_STORAGE=local` uses a persistent `.data/uploads` directory instead. Never prefix database, authentication or Cloudinary secrets with `NEXT_PUBLIC_`.

## Verification

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test
```

`npm test` needs MySQL, the seeded development accounts and a running local server. Business tests create uniquely named fixtures and remove only those fixtures afterward. They cover transaction races, availability, status transitions, authorization, credentials validation, server session persistence, role spoofing, same-origin checks and GLB mapping constraints. Browser tests use installed Chrome, one worker and separate desktop/mobile profiles. Visual output goes to `test-results/` (uncommitted).

On Windows, stop the dev server before regenerating Prisma's native client, because its query-engine DLL may be locked. Production builds use webpack and limit workers to two to reduce peak memory use.

## Deployment

This is a stateful Node.js + MySQL application. Deploy it to a Node-compatible host with a reachable MySQL 8 database, HTTPS, runtime secrets and persistent media storage. Run `npm ci`, `npm run db:migrate`, `npm run build`, then `npm start`. Adjust the start hostname when running behind a container proxy. Do not run the development seed in production.

Sites' Cloudflare Worker runtime cannot directly reach this local XAMPP database through the application's native MySQL connection. Hosting it there would require changing the requested database/runtime architecture; no static imitation is published in place of the full-stack system.

Before serving real buyers: provide the actual project models and image sequences, configure production database/media/secrets, and establish the reservation review and contact process. Payments, email delivery, OAuth, automated account recovery and legally binding sales contracts are outside the implemented initial credentials/reservation scope.
