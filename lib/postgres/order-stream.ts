import { database } from './data';

export function postgresOrderStream(request: Request, filter?: string) {
  const match = filter?.match(/^id=eq\.([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i);
  if (filter && !match) return new Response(null, { status: 400 });
  const id = match?.[1]; const encoder = new TextEncoder(); let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false, busy = false, last: string | undefined;
      let interval: ReturnType<typeof setInterval>;
      let lifetime: ReturnType<typeof setTimeout>;
      const send = (event: string, value: object) => {
        if (closed) return;
        try { controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(value)}\n\n`)); } catch { cleanup(); }
      };
      cleanup = () => {
        if (closed) return; closed = true; clearInterval(interval); clearTimeout(lifetime);
        request.signal.removeEventListener('abort', cleanup);
        try { controller.close(); } catch { /* Already closed by browser. */ }
      };
      const poll = async () => {
        if (busy || closed) return; busy = true;
        try {
          const sql = database();
          const [revision] = id
            ? await sql`select count(*)::integer as count,coalesce(max(updated_at)::text,'') as updated from public.orders where id=${id}`
            : await sql`select count(*)::integer as count,coalesce(max(updated_at)::text,'') as updated from public.orders`;
          const current = `${revision.count}:${revision.updated}`;
          if (last === undefined) send('ready', { connected: true });
          else if (last !== current) send('orders', { changed: true });
          last = current;
        } catch { send('unavailable', { connected: false }); cleanup(); }
        finally { busy = false; }
      };
      interval = setInterval(() => { void poll(); }, 3000);
      // Reconnect regularly so the route rechecks authentication/authorization.
      lifetime = setTimeout(cleanup, 60000);
      request.signal.addEventListener('abort', cleanup, { once: true });
      if (request.signal.aborted) cleanup(); else void poll();
    }, cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
}
