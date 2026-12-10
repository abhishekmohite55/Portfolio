# abhishek-mohite

The portfolio site, a Next.js 15 + React 19 + Tailwind v4 app (since 10 Dec 2026). Project docs live in `../docs/` (start with `../docs/context.md`, then `../docs/storyboard.md`). Decisions behind this build: `../docs/ideas/14-nextjs-config-character-inverted-curtain.md`.

## What it does
1. `> whoami` types above the logo (black intro).
2. The grey mesh shows through the logo's letters.
3. "Software Developer" fades in under the logo.
4. The logo moves into the fixed nav; the black intro fades to the white stage with a light-grey Aurora.
5. The black curtain, with a U-shaped opening, drops in from the top and brings the head-tracking character with it. Hero text on the left, projects on the right.
6. Scrolling raises the U, spreads it and flattens it to a straight edge until the page is black.

## Edit without code: `config.yaml`
Colours (`intro`, `stage`, `curtain`, `ink`, `muted`, `light`, `aurora`), fonts, aurora speed and strength, hero headline (words in `*stars*` are set in the italic serif), text and buttons, nav links, statuses (label + dot colour) and the projects list. In dev, reload the page to see an edit; for production, build again.

## Files
- `app/layout.tsx`: turns `config.yaml` colours and fonts into CSS variables.
- `app/page.tsx`: reads the config and the logo, renders `Home`.
- `app/globals.css`: all styles and the self-hosted fonts (`public/fonts/`).
- `components/Home.tsx`: intro timeline (anime.js), curtain, scroll, layout.
- `components/Mesh.tsx`: the "Mesh drift" WebGL shader for the intro.
- `components/Aurora.tsx`: three drifting lights behind the character (CSS transforms only).
- `components/Character.tsx`: the head-tracking character, same PixiJS renderer and motion as `../site/src/components/CharacterHero.tsx`.
- `lib/config.ts`: reads and checks `config.yaml`; takes the logo path from `assets/logo/abhishek-mohite-logo.svg`.
- `lib/curtain.ts` + `lib/curtain.test.ts`: the curtain shape and how it flattens.
- `public/character/`: `hero-sheet-0..2.webp` (copied from `../site/public/assets/`) and `meta.json` (frame size and grid).
- `components.json`, `lib/utils.ts`: set up so Vengeance UI / shadcn components can be added.

## Run (Abhishek runs these)
```
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm test           # Node 23.6+; on Node 22: node --experimental-strip-types --test lib/curtain.test.ts
npm run build && npm start   # judge smoothness here, dev mode is slower
```

## Not done yet
- Square 1's description (placeholder in `config.yaml`).
- No Vengeance UI component wired in yet.
- The sections after the hero (project cards and the rest of the storyboard).
- Unused leftovers: `scripts/build_sheet.py`, `scripts/yaw.py`, `public/character/sheet-*.webp`, `_legacy/` (old static page).
