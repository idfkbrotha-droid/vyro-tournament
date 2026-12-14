# Vyro Tournament

Entry site and review panel for the Vyro Tournament.

- **`/`** — the public site. Duos enter with two Discord usernames and a reason. The entry's ID is stored in a cookie, so the form is replaced by a live status card: pending, accepted, or "Sadly declined, maybe next time."
- **`/admin`** — the password-protected review panel: search, filter, accept, decline, reset or delete entries.

### Phase 2

When an admin presses **START PHASE 2**, applications close and the home page becomes a single-elimination bracket of the accepted duos (10 at most, drawn in random order, with byes when the count isn't a power of two). Admins eliminate duos from the review panel; when the final is decided the home page becomes the winner page. "Undo last" reverses the latest elimination and "Back to Phase 1" deletes the bracket.

### Security

Every API route is rate limited (see `src/lib/rate-limit.ts`). The review panel's **SECURITY** section lists each IP address the site has seen, with its visits, entries, refused requests and failed sign-ins, and lets an admin ban or unban an address. A banned address is refused by every API route. IP addresses are personal data in many places, so say in your privacy notice that you log them.

Built with Next.js (App Router), Tailwind CSS, shadcn/ui, Motion and react-three-fiber.

## Run it

```bash
npm install
cp .env.example .env.local   # then set ADMIN_PASSWORD (8+ characters)
npm run dev
```

Open http://localhost:3000, and http://localhost:3000/admin for the review panel.

## Where things live

| Path | What it is |
| --- | --- |
| `src/components/fx/` | Glyph background, custom cursor, virtual lighting, tilt and reveal helpers |
| `src/components/site/` | Public page: hero + 3D scene, sections, entry form, status card |
| `src/components/admin/` | Sign-in and review panel |
| `src/app/api/` | Route handlers for entries and admin actions |
| `src/lib/store.ts` | Entry storage |

## Storage

Entries are stored in one of two places, picked automatically in `src/lib/store.ts`:

- **Upstash Redis** when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_*` equivalents) are set. Deployments use this.
- **`data/submissions.json`** when they are not, for local development.

## Deploy to Vercel

1. Import this repository at https://vercel.com/new. The defaults work; no build settings to change.
2. In the project, open **Storage**, create an **Upstash Redis** database and connect it. That adds the database variables for you.
3. In **Settings → Environment Variables**, add `ADMIN_PASSWORD` (8+ characters).
4. Redeploy so the new variables take effect.

Without step 2 the site loads but entries can't be saved, because Vercel does not keep files between requests.
