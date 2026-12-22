import { readImage } from '@/lib/postgres/assets';
export const runtime = 'nodejs';
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (process.env.DATABASE_PROVIDER !== 'postgres') return new Response(null, { status: 404 });
  try {
    const image = await readImage((await context.params).id);
    if (!image) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(image.bytes), { headers: { 'Content-Type': image.contentType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch { return new Response(null, { status: 503 }); }
}
