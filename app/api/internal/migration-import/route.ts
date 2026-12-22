import { createHash, timingSafeEqual } from "node:crypto";
import postgres from "postgres";
import migrationSchema from "@/lib/postgres/migration-schema.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HOST = "levien-cafe-staging.n2.tinhgon.xyz";
const LIMIT = 1024 * 1024;
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
let connection: ReturnType<typeof postgres> | undefined;

// This endpoint archives exported records only. It cannot execute supplied SQL
// or modify application tables. Remove after migration verification.
export async function POST(request: Request) {
  const token = process.env.LEVIEN_MIGRATION_TOKEN;
  const expiry = Date.parse(process.env.LEVIEN_MIGRATION_EXPIRES_AT || "");
  const enabled = process.env.LEVIEN_MIGRATION_ENABLED === "true";
  if (!enabled || !token || token.length < 48 || !Number.isFinite(expiry) || Date.now() >= expiry ||
      process.env.NEXT_PUBLIC_SITE_URL !== `https://${HOST}` || !process.env.DATABASE_URL) {
    return new Response(null, { status: 404, headers });
  }
  const supplied = request.headers.get("authorization") || "";
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(digest(supplied), digest(`Bearer ${token}`))) {
    return new Response(null, { status: 404, headers });
  }
  if (!(request.headers.get("content-type") || "").startsWith("application/json")) {
    return new Response(null, { status: 415, headers });
  }
  let input: { operation?: unknown; table?: unknown; batch?: unknown; rows?: unknown };
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error();
    let size = 0; const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > LIMIT) { await reader.cancel(); return new Response(null, { status: 413, headers }); }
      chunks.push(value);
    }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return new Response(null, { status: 400, headers }); }
  if (input.operation === "restore-schema") {
    try {
      const sql = connection ||= postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10, idle_timeout: 20, prepare: false });
      const counts = await sql.begin(async tx => {
        await tx`set local statement_timeout = '60s'`;
        await tx`select pg_advisory_xact_lock(742912, 1)`;
        const existing = await tx`select 1 from pg_tables where schemaname in ('public','auth') limit 1`;
        if (existing.length) throw new Error("Target schemas must be empty");
        const totals = await tx`select source_table,sum(row_count)::integer as rows from levien_migration.import_batches group by source_table`;
        const expected = new Map(totals.map(t => [String(t.source_table), Number(t.rows)]));
        if (migrationSchema.tables.some(name => !expected.has(name))) throw new Error("Missing archived table");
        for (const statement of migrationSchema.prepare) await tx.unsafe(statement);
        for (const statement of migrationSchema.restore) await tx.unsafe(statement);
        for (const statement of migrationSchema.finalize) await tx.unsafe(statement);
        let records = 0;
        for (const name of migrationSchema.tables) {
          const identifier = name.split('.').map(p => '"' + p.replaceAll('"', '""') + '"').join('.');
          const [result] = await tx.unsafe(`select count(*)::integer as count from ${identifier}`);
          if (Number(result.count) !== expected.get(name)) throw new Error("Restored count mismatch");
          records += Number(result.count);
        }
        return { tables: migrationSchema.tables.length, records };
      });
      return Response.json({ restored: true, ...counts }, { headers });
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'RESTORE_ABORTED';
      console.error("Schema restore rolled back", { code });
      return Response.json({ restored: false, code }, { status: 503, headers });
    }
  }
  if (typeof input.table !== "string" || !/^(public|auth|storage)\.[a-z_][a-z0-9_]*$/.test(input.table) ||
      !Number.isSafeInteger(input.batch) || Number(input.batch) < 0 || !Array.isArray(input.rows) || input.rows.length > 100 ||
      input.rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) {
    return new Response(null, { status: 400, headers });
  }
  const payload = JSON.stringify(input.rows);
  const hash = createHash("sha256").update(payload).digest("hex");
  try {
    const sql = connection ||= postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 10, idle_timeout: 20, prepare: false });
    await sql.begin(async tx => {
      await tx`set local statement_timeout = '20s'`;
      await tx`create schema if not exists levien_migration`;
      await tx`create table if not exists levien_migration.import_batches (
        source_table text not null, batch integer not null, payload jsonb not null,
        sha256 text not null, row_count integer not null, created_at timestamptz not null default now(),
        primary key(source_table, batch))`;
      await tx`revoke all on schema levien_migration from public`;
      await tx`revoke all on levien_migration.import_batches from public`;
      await tx`insert into levien_migration.import_batches(source_table,batch,payload,sha256,row_count)
        values (${input.table as string},${Number(input.batch)},${tx.json(JSON.parse(payload))},${hash},${(input.rows as unknown[]).length})
        on conflict(source_table,batch) do nothing`;
      const [stored] = await tx`select sha256 from levien_migration.import_batches where source_table=${input.table as string} and batch=${Number(input.batch)}`;
      if (stored.sha256 !== hash) throw new Error("Batch conflict");
    });
    return Response.json({ stored: true, rows: input.rows.length, sha256: hash }, { headers });
  } catch {
    // Never log database credentials or exported customer records.
    return Response.json({ stored: false, error: "Import failed" }, { status: 503, headers });
  }
}
