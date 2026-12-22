import "server-only";
import postgres from "postgres";
import schema from "./migration-schema.json";
import { PgQuery, identifier, type Row } from "./query";
import columnTypes from './column-types.json';
import { deferredImages } from './media-url';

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
  const argumentsByName = Object.fromEntries([...statement.split('\n')[0].matchAll(/(?:\(|, )([a-z_][a-z0-9_]*) (uuid\[\]|text\[\]|jsonb|json|uuid|integer|numeric|text|date|boolean|timestamp with time zone)(?=,|\)| DEFAULT)/g)].map(match => [match[1],match[2]]));
  return name ? [[name, { table: /RETURNS TABLE\(/.test(statement), argumentsByName }] as const] : [];
}));
export function createPostgresDataClient(executor?: Pick<ReturnType<typeof postgres>, 'unsafe'>) {
  return {
    from(table: string) {
      if (!publicTables.has(table)) throw new Error("Unknown application table");
      return new PgQuery(table, async (text, values) => {
        const result = await (executor || database()).unsafe(text, values as never[]);
        return deferredImages([...result] as Row[]);
      }, (columnTypes as Record<string, Record<string, string>>)[table]);
    },
    async rpc(name: string, args: Record<string, unknown> = {}) {
      try {
        if (!functions.has(name)) throw new Error("Unknown application function");
        const values: unknown[] = []; const signature = functions.get(name)!;
        const parameters = Object.entries(args).map(([key, value]) => {
          const type = signature.argumentsByName[key]; if (!type) throw new Error('Unknown function argument');
          let encoded = value;
          if (type.endsWith('[]') && value !== null) {
            if (!Array.isArray(value)) throw new Error('Expected array argument');
            encoded = '{' + value.map(v => v === null ? 'NULL' : '"'+String(v).replaceAll('\\','\\\\').replaceAll('"','\\"')+'"').join(',') + '}';
          } else if ((type === 'jsonb' || type === 'json') && value !== null) encoded = JSON.stringify(value);
          values.push(encoded);
          return `${identifier(key)} => $${values.length}::text::${type}`;
        });
        const call = `public.${identifier(name)}(${parameters.join(',')})`;
        const result = await (executor || database()).unsafe(signature.table ? `SELECT * FROM ${call}` : `SELECT ${call} AS value`, values as never[]);
        return { data: deferredImages(signature.table ? [...result] : result[0]?.value ?? null), error: null };
      } catch (error) {
        return { data: null, error: { message: error instanceof Error ? error.message : "Database function failed", code: typeof error === 'object' && error && 'code' in error ? String(error.code) : undefined } };
      }
    },
  };
}
