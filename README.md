# abhishek-mohite

Abhishek Mohite's portfolio: a one-page site in Next.js 16, React 19 and Tailwind v4, live on Vercel. No database or login. Two server routes: `/api/contact` (the contact form) and `/resume.pdf` (the CV).

## Edit without code: `config.yaml`
Texts, colours, fonts, sizes, nav, projects, skills, certs, terminal, contact and footer. In dev, reload the page to see an edit. The live page is built once, so there an edit needs a new build.

## Setup
Secrets go in `.env.local` (never committed) and in the Vercel project settings:
```
RESEND_API_KEY=            # sends the contact form emails (Resend)
TURNSTILE_SECRET=          # checks the form's human test (Cloudflare Turnstile)
UPSTASH_REDIS_REST_URL=    # rate limits; on Vercel the KV_REST_API_URL / KV_REST_API_TOKEN pair works too
UPSTASH_REDIS_REST_TOKEN=
```
Without Redis, `npm run dev` sends with no limits; the live site refuses to send without it.
The Turnstile site key (public) is `contact.turnstile_sitekey` in `config.yaml`.

## CV
`/resume.pdf` serves the Google Drive file named by `cv.drive_id` in `config.yaml`. To change the CV, upload a new version of that Drive file; no push needed. Vercel keeps a copy for 10 minutes.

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
- `app/api/contact/route.ts`: the contact form's sender (rate limit, Turnstile, checks, then Resend). `lib/mail.ts` builds its emails and the meeting invite.
- `app/resume.pdf/route.ts`: the CV download.
- `next.config.mjs`: security headers.
