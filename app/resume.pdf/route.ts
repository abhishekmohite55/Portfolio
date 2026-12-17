// The CV at /resume.pdf, fetched from Google Drive (owner, 17 Dec; docs/ideas/37), so a new CV needs no push:
// he uploads a new version of the same Drive file. Same address as before, so the download buttons keep giving
// the dated name (lib/cv.ts). Vercel's edge keeps a copy for 10 minutes, so Drive is asked rarely.
import { readConfig } from '@/lib/config';

export const runtime = 'nodejs';

export async function GET() {
  const { cv } = readConfig();
  try {
    const res = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(cv.drive_id)}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    // Drive answers with an HTML page when the file is not shared or not found.
    if (!res.ok || (res.headers.get('content-type') ?? '').startsWith('text/html')) throw new Error(`Drive ${res.status} ${res.headers.get('content-type')}`);
    return new Response(res.body, { headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${cv.name}.pdf"`,
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400',
    } });
  } catch (e) {
    console.error('resume:', e);
    return new Response('The CV is not available right now. Please try again later.', { status: 502 });
  }
}
