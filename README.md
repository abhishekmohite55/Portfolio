# abhishek-mohite

Abhishek Mohite's portfolio: a one-page site in Next.js 15, React 19 and Tailwind v4. No database, login or API routes.

## Edit without code: `config.yaml`
Texts, colours, fonts, sizes, nav, projects, skills, certs, terminal, contact and footer. In dev, reload the page to see an edit. The live page is built once, so there an edit needs a new build.

## Setup
Put the Web3Forms access key in `.env.local` (never committed). It is read at build time; without it the form cannot send.
```
NEXT_PUBLIC_WEB3FORMS_KEY=your-key
```
hCaptcha must be on for the form in the Web3Forms dashboard.

## Run
```
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm test           # Node 23.6 or newer
npm run build
npm start          # the built site; judge smoothness here, dev mode is slower
```

## Files
- `app/page.tsx`, `app/layout.tsx`: read the config; colours and fonts become CSS variables.
- `app/*.css`: styles, one file per area. Fonts are in `public/fonts/`.
- `components/Home.tsx`: intro, scrolling and layout of the whole page.
- `components/Character.tsx`: the character (PixiJS). He follows the mouse, and types when it is still; touch screens load fewer images. `public/character/still.webp` shows if he cannot load.
- `components/Work.tsx`, `ProjectCard.tsx`, `Skills.tsx`, `Terminal.tsx`, `Certs.tsx`, `Contact.tsx`: the sections.
- `lib/config.ts`: reads and checks `config.yaml`.
- `lib/*.test.ts`: tests for the plain functions next to them.
- `next.config.mjs`: security headers.
