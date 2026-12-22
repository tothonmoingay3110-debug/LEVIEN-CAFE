import "server-only";
import postgres from "postgres";
import schema from "./migration-schema.json";
import { PgQuery, identifier, type Row } from "./query";

let pool: ReturnType<typeof postgres> | undefined;
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
  return pool ||= postgres(process.env.DATABASE_URL, {
    max: 4, idle_timeout: 20, connect_timeout: 10, prepare: false,
    connection: { statement_timeout: 30000, application_name: "levien-web" },
    types: {
      timestampText: { to: 1184, from: [1082, 1114, 1184], serialize: (value: unknown) => String(value), parse: (value: string) => value },
      numericNumber: { to: 1700, from: [1700], serialize: (value: unknown) => String(value), parse: (value: string) => Number(value) },
    },
  });
}
const publicTables = new Set(schema.tables.filter(name => name.startsWith('public.')).map(name => name.slice(7)));
const functions = new Map(schema.finalize.flatMap(statement => {
  const name = statement.match(/^CREATE OR REPLACE FUNCTION public\.([a-z_][a-z0-9_]*)\(/)?.[1];
  return name ? [[name, /RETURNS TABLE\(/.test(statement)] as const] : [];
}));
export function createPostgresDataClient() {
  return {
    from(table: string) {
      if (!publicTables.has(table)) throw new Error("Unknown application table");
      return new PgQuery(table, async (text, values) => {
        const result = await database().unsafe(text, values as never[]);
        return [...result] as Row[];
      });
    },
    async rpc(name: string, args: Record<string, unknown> = {}) {
      try {
        if (!functions.has(name)) throw new Error("Unknown application function");
        const values: unknown[] = [];
        const parameters = Object.entries(args).map(([key, value]) => {
          const object = value !== null && typeof value === 'object';
          values.push(object ? JSON.stringify(value) : value);
          return `${identifier(key)} => $${values.length}${object ? '::text::jsonb' : ''}`;
        });
        const call = `public.${identifier(name)}(${parameters.join(',')})`;
        const result = await database().unsafe(functions.get(name) ? `SELECT * FROM ${call}` : `SELECT ${call} AS value`, values as never[]);
        return { data: functions.get(name) ? [...result] : result[0]?.value ?? null, error: null };
      } catch (error) {
        return { data: null, error: { message: error instanceof Error ? error.message : "Database function failed", code: typeof error === 'object' && error && 'code' in error ? String(error.code) : undefined } };
      }
    },
  };
}
