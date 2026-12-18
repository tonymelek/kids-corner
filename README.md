# Coptic World Kids

Static site for [kids.coptic-world.com.au](https://kids.coptic-world.com.au) — Watch · Colour · Quiz · Play.

Built with **Astro** (`site/`), content in `data/`, static assets in `static/`, deploy output in `public/` (gitignored).

## Commands

```bash
pnpm install
pnpm dev      # Astro dev server
pnpm build    # build + sitemap alias
pnpm preview  # preview production build
```

## Layout

- `site/src/pages/` — routes (`/`, `/watch`, `/lessons/orbana`, games, etc.)
- `site/src/lib/orbana/` — Three.js Orbana lesson (no React)
- `data/` — JSON lessons, games, SEO
- `firebase.json` — Firebase Hosting (`public`, clean URLs)

## Cloudflare (Workers Builds)

This repo is a **pnpm workspace** (`site/` + root). A plain `npx wrangler deploy` fails at the workspace root because Wrangler refuses to guess which package to deploy.

| Setting | Value |
|--------|--------|
| Build command | `pnpm install && pnpm build` |
| Deploy command | `npx wrangler deploy -c wrangler.toml` |

`wrangler.toml` points `[assets]` at `./public` (no Worker `main` — static only). Locally: `pnpm deploy:cf` after `pnpm build`.

See `ASTRO_MIGRATION_PLAN.md` for the full spec and checklist.