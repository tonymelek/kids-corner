# Coptic World Kids (`kids.coptic-world.com.au`) — Astro Migration Plan

Migration guide combining the **`static-site-astro-migration`** playbook with the approved **Coptic World Kids** design specification (`Watch · Colour · Quiz · Play`).

---

## 1. Goals & Why Astro

- **Full SEO & shareability per lesson/page**: Replace the single-URL React SPA (`src/App.tsx` `useState` view switcher) with static HTML routes (`/`, `/watch`, `/colour`, `/quiz`, `/games`, `/games/guess-the-word`, `/games/crossword`, `/lessons`, `/lessons/orbana`) — each with its own `<title>`, meta description, OpenGraph/Twitter tags, JSON-LD, and `<urlset>` entry in `/sitemap.xml`.
- **Lightest possible runtime**: Drop React + ReactDOM (**−77 KB gzip**), shipping **0 KB JS** on Home and content pages. The 3D Coptic Orbana engine (`createOrbanaScene.ts` + `qurbanaSeal.ts`) is already pure Three.js + TypeScript and moves over unchanged.
- **Kids-first visual identity**: Adopt the approved **Coptic World Kids** design system (distinct from the adult `coptic-world.com.au` teal/gold/Fraunces palette), keeping the family link via the kid-friendly logo and `"From Coptic World"` footer badge.

---

## 2. Target Repository Layout

```text
kids-corner/
├── data/                                   # Build-time JSON (SEO JSON-LD, lessons, games, watch)
│   ├── seo/
│   │   ├── index.json                      # Home WebSite + Organization JSON-LD
│   │   ├── watch.json
│   │   ├── colour.json
│   │   ├── quiz.json
│   │   └── games.json
│   ├── lessons/
│   │   ├── index.json                      # Lesson catalog (Orbana 3D + future interactive lessons)
│   │   └── orbana.json                     # partInfo, sacredFeatures, makingSteps, quizQuestions, matchPairs
│   ├── watch.json                          # Bible Stories, Mark & Abouna Mark, Coptic Letters & Songs
│   └── games/
│       ├── guess-the-word.json             # 12 Bible names + 6 Coptic words (pronunciation review flag)
│       └── crossword.json                  # 7×7 grid + 6 clues
├── static/                                 # Astro publicDir (copied verbatim to public/)
│   ├── fonts/coptic.woff                   # Local liturgical Coptic font for 3D Orbana seal (59 KB)
│   ├── images/                             # WebP raster art (PNG only for favicon/PWA icons)
│   ├── config/site-content-lastmod.txt     # Sitemap lastmod date
│   ├── favicon.svg
│   └── robots.txt                          # Sitemap: https://kids.coptic-world.com.au/sitemap.xml
├── public/                                 # Astro outDir — Firebase deploy artifact (gitignored)
├── scripts/
│   ├── emit-sitemap-alias.mjs              # Copies sitemap-0.xml → public/sitemap.xml (<urlset>)
│   └── convert-static-images-to-webp.mjs   # JPEG/PNG → WebP under static/images/
├── site/                                   # Astro pnpm workspace package
│   ├── astro.config.mjs
│   ├── package.json
│   └── src/
│       ├── layouts/MainLayout.astro        # Meta/OG/Twitter, JSON-LD, skip link, theme boot, Header, BottomNav, Footer
│       ├── components/
│       │   ├── CopticCross.astro           # Inline SVG using verbatim CROSS_D trefoil path
│       │   ├── Logo.astro                  # Sky-blue disc + Sunshine ring + gold trefoil cross + Southern Cross
│       │   ├── LumiMascot.astro            # Inline SVG Lumi the lamb (waving & still poses)
│       │   ├── Header.astro                # Sticky 80px blurred header, section dots, 52px theme toggle
│       │   ├── BottomNav.astro             # Mobile ≤860px fixed 5-tab bar (Home, Watch, Colour, Quiz, Games)
│       │   ├── Footer.astro                # "From Coptic World" 40px badge + "For parents & teachers"
│       │   ├── ContentImage.astro          # loading="lazy", decoding="async", required alt
│       │   ├── SectionTile.astro           # 230px colour-coded tile, 16% trefoil cross, 8px base shadow
│       │   ├── ProgressBar.astro           # 22px/26px pill, Sunshine→Mango or Grape gradient, ARIA progressbar
│       │   └── StickerBook.astro           # 70px pastel circles, locked "?" stickers, device-only progress
│       ├── lib/
│       │   ├── pages.ts                    # MainLayout SEO/meta prop types
│       │   ├── crossPath.ts                # Verbatim CROSS_D constant
│       │   ├── theme.ts                    # cwk-theme localStorage + ?theme=evening URL param
│       │   └── orbana/
│       │       ├── createOrbanaScene.ts    # Moved unchanged (Three.js PBR, on-demand render)
│       │       └── qurbanaSeal.ts          # Moved unchanged (albedo/normal/roughness + crumb maps)
│       ├── styles/
│       │   ├── tokens.css                  # Verbatim :root & [data-theme="evening"] tokens
│       │   └── global.css                  # Typography, buttons, cards, focus rings, reduced motion
│       └── pages/
│           ├── index.astro                 # /
│           ├── watch.astro                 # /watch
│           ├── colour.astro                # /colour
│           ├── quiz.astro                  # /quiz
│           ├── games/
│           │   ├── index.astro             # /games
│           │   ├── guess-the-word.astro    # /games/guess-the-word
│           │   └── crossword.astro         # /games/crossword
│           ├── lessons/
│           │   ├── index.astro             # /lessons
│           │   └── [slug].astro            # /lessons/orbana (+ future lessons)
│           └── 404.astro                   # /404 (MainLayout, robots="noindex")
├── firebase.json                           # hosting.public: "public", cleanUrls: true
├── pnpm-workspace.yaml                     # packages: [site]
└── package.json                            # build: site build + emit-sitemap-alias.mjs
```

---

## 3. Hard Design & Safety Rules

### Coptic Rules (Non-Negotiable)
- **Coptic trefoil crosses only**: Equal arms with budded (trefoil) ends using the verbatim `CROSS_D` path (`viewBox="-190 -190 380 380"`, inside `<g transform="translate(0 14)">`). Never use Latin crosses, Celtic crosses, cross emojis, or generic icon crosses.
- **SVG in code**: Draw icons, Lumi the lamb, logo, crosses, decorations, and placeholder video thumbnails as inline SVG in code. No AI-generated UI art.
- **Coptic text**: Use `class="coptic" lang="cop"` with `Noto Sans Coptic` (and local `CopticLiturgical` `/fonts/coptic.woff` for the 3D Orbana seal canvas). Verify all glyphs render with zero missing boxes.

```ts
export const CROSS_D =
  "M25 -161 25 -160.98C25.33 -160.99 25.66 -161 26 -161C37.6 -161 47 -151.6 47 -140C47 -128.4 37.6 -119 26 -119C22.83 -119 19.82 -119.7 17.12 -120.96L16.7 -120.06Q17.12 -73.73 24.15 -38.15Q59.73 -31.12 106.06 -30.7L106.96 -31.12C105.7 -33.82 105 -36.83 105 -40C105 -51.6 114.4 -61 126 -61C137.6 -61 147 -51.6 147 -40C147 -39.66 146.99 -39.33 146.98 -39L147 -39C160.81 -39 172 -27.81 172 -14C172 -0.19 160.81 11 147 11L146.98 11C146.99 11.33 147 11.66 147 12C147 23.6 137.6 33 126 33C114.4 33 105 23.6 105 12C105 8.83 105.7 5.82 106.96 3.12L106.06 2.7Q59.73 3.12 24.15 10.15Q17.12 45.73 16.7 92.06L17.12 92.96C19.82 91.7 22.83 91 26 91C37.6 91 47 100.4 47 112C47 123.6 37.6 133 26 133C25.66 133 25.33 132.99 25 132.98L25 133C25 146.81 13.81 158 0 158C-13.81 158 -25 146.81 -25 133L-25 132.98C-25.33 132.99 -25.66 133 -26 133C-37.6 133 -47 123.6 -47 112C-47 100.4 -37.6 91 -26 91C-22.83 91 -19.82 91.7 -17.12 92.96L-16.7 92.06Q-17.12 45.73 -24.15 10.15Q-59.73 3.12 -106.06 2.7L-106.96 3.12C-105.7 5.82 -105 8.83 -105 12C-105 23.6 -114.4 33 -126 33C-137.6 33 -147 23.6 -147 12C-147 11.66 -146.99 11.33 -146.98 11L-147 11C-160.81 11 -172 -0.19 -172 -14C-172 -27.81 -160.81 -39 -147 -39L-146.98 -39C-146.99 -39.33 -147 -39.66 -147 -40C-147 -51.6 -137.6 -61 -126 -61C-114.4 -61 -105 -51.6 -105 -40C-105 -36.83 -105.7 -33.82 -106.96 -31.12L-106.06 -30.7Q-59.73 -31.12 -24.15 -38.15Q-17.12 -73.73 -16.7 -120.06L-17.12 -120.96C-19.82 -119.7 -22.83 -119 -26 -119C-37.6 -119 -47 -128.4 -47 -140C-47 -151.6 -37.6 -161 -26 -161C-25.66 -161 -25.33 -160.99 -25 -160.98L-25 -161C-25 -174.81 -13.81 -186 0 -186C13.81 -186 25 -174.81 25 -161Z";
```

### Accessibility & Family Safety
- **WCAG AA contrast (≥4.5:1)** in both Daytime and Evening themes (never white text on `--nile` or `--palm`).
- **Large typography & tap targets**: `18px` Nunito 600 body text; `48px` min tap target (`56px` main buttons, `96px` quiz answers, `54×56px` game keys, `52px` icon buttons).
- **Keyboard & ARIA**: Skip-to-content link, `4px solid var(--focus)` `:focus-visible` ring, `aria-live` feedback, physical keyboard support for Guess the Word and Crossword.
- **Reduced motion**: Verbatim `prefers-reduced-motion: reduce` rule; quiz skips confetti when reduced motion is enabled.
- **Child safety**: Zero ads, zero tracking of children, zero purchases, zero accounts/chat, zero dark patterns (no timers, streak pressure, or locked rewards). Progress stays in `localStorage` on the device. Gentle feedback only (`"Good try!"`, `"Keep going!"`, `"You did it!"`).

---

## 4. Verbatim Design Tokens (`site/src/styles/tokens.css`)

```css
:root {
  /* Brand brights */
  --nile: #2C7BE5; --nile-deep: #1D63C2;
  --sun: #FFC83D; --sun-soft: #FFE29A;
  --palm: #2FB39A; --palm-deep: #1E8C77;
  --grape: #6A4BD1; --grape-deep: #5436B8;
  --berry: #FF6F91; --berry-deep: #C22A50;
  --mango: #FF9F43;
  /* Neutrals */
  --ink: #22304A; --ink-soft: #4F5B73;
  --cream: #FFF9EE; --paper: #FFFFFF; --line: #EFE4D2;
  --bg: var(--cream); --surface: var(--paper); --surface-2: #FFF3DC;
  --text: var(--ink); --muted: var(--ink-soft);
  --shadow: 0 6px 0 rgba(34, 48, 74, .10), 0 14px 30px rgba(34, 48, 74, .08);
  --shadow-press: 0 2px 0 rgba(34, 48, 74, .12);
  /* Sections */
  --sec-watch: var(--nile-deep); --sec-watch-ink: #fff;
  --sec-read: var(--sun); --sec-read-ink: #24304A;
  --sec-quiz: var(--grape); --sec-quiz-ink: #fff;
  --sec-games: var(--palm); --sec-games-ink: #12324F;
  --hero-a: #DDF1FF; --hero-b: #FFF1C9;
  --r-sm: 14px; --r-md: 22px; --r-lg: 32px; --r-xl: 44px;
  --tap: 48px;
  --font-display: 'Fredoka', 'Nunito', system-ui, sans-serif;
  --font-body: 'Nunito', 'Fredoka', system-ui, sans-serif;
  --font-coptic: 'Noto Sans Coptic', 'Fredoka', sans-serif;
  --focus: #E8456B;
  color-scheme: light;
}

[data-theme="evening"] {
  --bg: #1B2340; --surface: #252E52; --surface-2: #2E3861;
  --text: #F4F1FF; --muted: #C3C9E6; --line: #35406E;
  --ink: #F4F1FF; --ink-soft: #C3C9E6;
  --shadow: 0 6px 0 rgba(0, 0, 0, .28), 0 14px 30px rgba(0, 0, 0, .25);
  --hero-a: #2A3768; --hero-b: #3B3466;
  --sec-watch: #4C97F0; --sec-watch-ink: #0F1A33;
  --sec-read: #FFD766; --sec-read-ink: #24304A;
  --sec-quiz: #9B84F0; --sec-quiz-ink: #1B1540;
  --sec-games: #4FCBB4; --sec-games-ink: #0E2B26;
  --nile-deep: #3E86E0;
  --focus: #FFD766;
  color-scheme: dark;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .001ms !important;
  }
}
```

Google Fonts (single deduped link in `MainLayout.astro`):
`https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@600;700;800;900&family=Noto+Sans+Coptic&display=swap`

---

## 5. Phased Execution Checklist

### Phase 1 — Monorepo & Astro Scaffold
- [ ] Add `pnpm-workspace.yaml` (`packages: [site]`).
- [ ] Create `site/package.json` with `astro`, `@astrojs/sitemap`, `three`, `@types/three`.
- [ ] Create `site/astro.config.mjs`:
  - `site: "https://kids.coptic-world.com.au"`
  - `outDir: "../public"`, `publicDir: "../static"`
  - `build: { format: "file" }`
  - `sitemap({ filter: (page) => !page.includes("/404"), namespaces: { news: false, xhtml: false, image: false, video: false }, serialize })` reading `static/config/site-content-lastmod.txt`.
- [ ] Copy `scripts/emit-sitemap-alias.mjs` and `scripts/convert-static-images-to-webp.mjs` from the `static-site-astro-migration` skill.
- [ ] Wire root `package.json`:
  - `"dev": "pnpm --dir site run dev"`
  - `"build": "pnpm --dir site run build && node scripts/emit-sitemap-alias.mjs"`
  - `"preview": "pnpm --dir site run preview"`
  - `"images:webp": "node scripts/convert-static-images-to-webp.mjs"`
- [ ] Add `firebase.json` (`"public": "public"`, `"cleanUrls": true`; **no** redirect on `/sitemap.xml`).
- [ ] Move `public/fonts/coptic.woff` → `static/fonts/coptic.woff` and `public/favicon.svg` → `static/favicon.svg`.
- [ ] Add `static/robots.txt` (`Sitemap: https://kids.coptic-world.com.au/sitemap.xml`) and `static/config/site-content-lastmod.txt`.

### Phase 2 — Design System & Shared Components
- [ ] Add `site/src/styles/tokens.css` and `site/src/styles/global.css`.
- [ ] Build `CopticCross.astro`, `Logo.astro`, `LumiMascot.astro` (waving + still poses), `ContentImage.astro`, `SectionTile.astro`, `ProgressBar.astro`, `StickerBook.astro`.
- [ ] Build `Header.astro` (sticky 80px blurred, section dots, `52px` theme toggle saving `cwk-theme` in `localStorage` + `?theme=evening`), `BottomNav.astro` (`≤860px`, 5 tabs, `92px` body bottom padding), and `Footer.astro` (`"From Coptic World"` 40px badge → `https://coptic-world.com.au` + `"For parents & teachers"`).
- [ ] Build `MainLayout.astro` with inline pre-paint theme script, skip-to-content link, canonical/OG/Twitter meta, `<link rel="sitemap" href="/sitemap.xml" />`, and JSON-LD slot.

### Phase 3 — JSONify All Content & SEO
- [ ] Convert `src/data/lessons.ts` → `data/lessons/index.json` and `src/data/orbanaContent.ts` → `data/lessons/orbana.json`.
- [ ] Create `data/watch.json` (Bible Stories: The Sower, The Good Samaritan, Noah and the Ark, Daniel and the Lions; Mark & Abouna Mark Ep 1–3; Coptic Letters & Songs).
- [ ] Create `data/games/guess-the-word.json`:
  - 12 Bible names (`NOAH`, `MOSES`, `DAVID`, `JONAH`, `MARY`, `DANIEL`, `ESTHER`, `PETER`, `RUTH`, `SAMUEL`, `JOSEPH`, `MARK`) with clues.
  - 6 Coptic words (`ⲭⲉⲣⲉ`, `ⲁⲗⲗⲏⲗⲟⲩⲓⲁ`, `ⲁⲙⲏⲛ`, `ⲫⲛⲟⲩϯ`, `ⲡϭⲟⲓⲥ`, `ⲭⲣⲓⲥⲧⲟⲥ`) with pronunciation, meaning, hint, and `needsTeacherReview: true`.
- [ ] Create `data/games/crossword.json` with the 7×7 grid (`MARY`, `DAVID`, `MOSES`, `RUTH`, `NOAH`, `JONAH`) and 6 clues.
- [ ] Create `data/seo/*.json` per-page JSON-LD graphs + dynamic `LearningResource` JSON-LD on `/lessons/[slug]`.

### Phase 4 — Pages & Interactive Experiences (0 KB React)
- [ ] **`/` (`index.astro`)**: Hero (`"Hello, friend!"`, `"Stories, songs & games from our Coptic family"`, Start watching + Play a game CTAs, safety badges, Lumi speech bubble `"Hi! ⲭⲉⲣⲉ means hello!"`), 4 section tiles, Featured series row (including **Discover the Coptic Orbana 3D**), Coptic letter of the day (`Ⲁ`–`Ⲍ`), Sticker book.
- [ ] **`/lessons/orbana` (`lessons/[slug].astro`)**: Move `createOrbanaScene.ts` and `qurbanaSeal.ts` untouched into `site/src/lib/orbana/`. Render all Orbana symbol descriptions & making steps as crawlable static HTML; mount Three.js viewer, quiz, and match game via lightweight client `<script>`.
- [ ] **`/watch` (`watch.astro`)**: Filter chips (`All`, `Bible stories`, `Mark & Abouna Mark`, `Songs`), device-only `Keep watching` card, SVG thumbnails labelled `Placeholder`.
- [ ] **`/colour` (`colour.astro`)**: `"Picture stories and colouring pages are on their way."` + 2 coming-soon cards (`Colour the Coptic Cross`, `The Sower picture story`).
- [ ] **`/quiz` (`quiz.astro`)**: Grape progress bar, `Question X of 5`, star score, 4× `96px` A–D buttons, gentle Lumi feedback, reduced-motion-safe confetti.
- [ ] **`/games` (`games/index.astro`)**: Hub linking Guess the Word, Bible Names Crossword, Story Quiz, Orbana 3D, plus coming-soon teasers (Word Search, Memory Match).
- [ ] **`/games/guess-the-word` (`games/guess-the-word.astro`)**: 6 SVG candles under a starry night sky, Bible names (A–Z + physical keyboard) & Coptic words (32-letter Coptic keyboard + pronunciation/meaning reveal).
- [ ] **`/games/crossword` (`games/crossword.astro`)**: 7×7 interactive grid, tap-to-toggle Across/Down, arrow/Backspace keys, mobile on-screen keyboard, Check / Hint / Start again.
- [ ] **`/404` (`404.astro`)**: Wrapped in `MainLayout`, `robots="noindex"`.

### Phase 5 — Cleanup & Verification
- [ ] Remove obsolete root Vite/React SPA files (`src/`, `index.html`, `vite.config.ts`) and React dependencies (`react`, `react-dom`, `@vitejs/plugin-react`, `babel-plugin-react-compiler`).
- [ ] Ensure `public/` is gitignored and matches `firebase.json` `hosting.public`.
- [ ] Run `pnpm install && pnpm run build` and verify:
  - [ ] `public/sitemap.xml` is a `<urlset>` containing `/`, `/watch`, `/colour`, `/quiz`, `/games`, `/games/guess-the-word`, `/games/crossword`, `/lessons`, `/lessons/orbana` (excluding `/404`).
  - [ ] `/sitemap.xml` and `/robots.txt` return `200` on preview.
  - [ ] Daytime & Evening themes pass WCAG AA contrast & visual checks.
  - [ ] Mobile bottom nav appears cleanly at `≤860px` with no overlap.
  - [ ] Coptic glyphs render cleanly (no boxes) in both UI (`Noto Sans Coptic`) and 3D Orbana seal (`CopticLiturgical`).
  - [ ] 3D Orbana liftable parts (Spadikon, 12 crosses, 5 wounds, Trisagion ring) work smoothly.
  - [ ] `pnpm audit --audit-level=high` passes; CI uses **Node 24**.

---

## 6. Open Decisions Before Launch (Tony to Confirm)

- **Coptic pronunciations**: Confirm `shere`, `alleluia`, `amen`, `ephnouti`, `epchois`, `ekhristos` with a Coptic teacher or Abouna.
- **Branding**: Finalize `"Coptic World Kids"` and `"Watch · Colour · Quiz · Play"`.
- **Mascot**: Keep **Lumi the lamb**, or swap to a dove / child guide.
- **Evening theme**: Keep toggleable with Daytime as default.
- **Video source**: Confirm whether Watch episodes will link to the `"Christian Kids Corner"` YouTube channel when real thumbnails/videos are ready.
