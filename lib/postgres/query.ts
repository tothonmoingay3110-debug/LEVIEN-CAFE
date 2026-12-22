// Internal server query implementation. Never expose this interface to browsers.
export type Row = Record<string, unknown>;
export type Execute = (text: string, values: unknown[]) => Promise<Row[]>;
export type QueryResult = { data: Row[] | Row | null; error: { message: string; code?: string } | null; count: number | null };
export function identifier(value: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw new Error("Invalid database identifier");
  return `"${value}"`;
}
const operators: Record<string, string> = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', ilike: 'ILIKE' };
export class PgQuery implements PromiseLike<QueryResult> {
  private columns = '*'; private mode = 'select'; private records: Row[] = [];
  private filters: ((bind: (value: unknown) => string) => string)[] = [];
  private ordering: string[] = []; private take?: number; private skip = 0;
  private singular = ''; private wantsRows = true; private countExact = false; private head = false;
  private conflicts = ''; private executed?: Promise<QueryResult>;
  constructor(private table: string, private execute: Execute, private columnTypes: Record<string, string> = {}) { identifier(table); }
  select(columns = '*', options?: { count?: string; head?: boolean }) {
    this.columns = columns === '*' ? '*' : columns.split(',').map(c => identifier(c.trim())).join(',');
    this.wantsRows = true; this.countExact = options?.count === 'exact'; this.head = options?.head === true; return this;
  }
  private compare(column: string, op: string, value: unknown) {
    const name = identifier(column); const operator = operators[op]; if (!operator) throw new Error('Unsupported comparison');
    this.filters.push(bind => `${name} ${operator} ${bind(value)}`); return this;
  }
  eq(c: string, v: unknown) { return this.compare(c, 'eq', v); }
  neq(c: string, v: unknown) { return this.compare(c, 'neq', v); }
  gt(c: string, v: unknown) { return this.compare(c, 'gt', v); }
  gte(c: string, v: unknown) { return this.compare(c, 'gte', v); }
  lt(c: string, v: unknown) { return this.compare(c, 'lt', v); }
  lte(c: string, v: unknown) { return this.compare(c, 'lte', v); }
  ilike(c: string, v: string) { return this.compare(c, 'ilike', v); }
  is(c: string, v: unknown) { if (v !== null && typeof v !== 'boolean') throw new Error('Invalid IS filter'); this.filters.push(() => `${identifier(c)} IS ${v === null ? 'NULL' : v ? 'TRUE' : 'FALSE'}`); return this; }
  not(c: string, op: string, v: unknown) { if (op !== 'is' || v !== null) throw new Error('Unsupported NOT filter'); this.filters.push(() => `${identifier(c)} IS NOT NULL`); return this; }
  in(c: string, values: unknown[]) { this.filters.push(bind => values.length ? `${identifier(c)} IN (${values.map(bind).join(',')})` : 'FALSE'); return this; }
  or(expression: string) {
    const parts = expression.split(',').map(part => { const match = part.match(/^([a-z_][a-z0-9_]*)\.(eq|gt|gte|lt|lte|is)\.(.+)$/); if (!match) throw new Error('Unsupported OR filter'); return match; });
    this.filters.push(bind => '(' + parts.map(([, c, op, value]) => op === 'is' && value === 'null' ? `${identifier(c)} IS NULL` : `${identifier(c)} ${operators[op] || (() => { throw new Error('Invalid OR operator'); })()} ${bind(value)}`).join(' OR ') + ')'); return this;
  }
  order(c: string, options?: { ascending?: boolean; nullsFirst?: boolean }) { this.ordering.push(`${identifier(c)} ${options?.ascending === false ? 'DESC' : 'ASC'}${options?.nullsFirst === undefined ? '' : options.nullsFirst ? ' NULLS FIRST' : ' NULLS LAST'}`); return this; }
  limit(n: number) { if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid limit'); this.take = n; return this; }
  range(from: number, to: number) { if (!Number.isSafeInteger(from) || from < 0 || to < from) throw new Error('Invalid range'); this.skip = from; return this.limit(to - from + 1); }
  single() { this.singular = 'required'; return this; }
  maybeSingle() { this.singular = 'optional'; return this; }
  insert(records: Row | Row[]) { this.mode = 'insert'; this.records = Array.isArray(records) ? records : [records]; this.wantsRows = false; return this; }
  upsert(records: Row | Row[], options?: { onConflict?: string }) { this.insert(records); this.conflicts = options?.onConflict || 'id'; return this; }
  update(record: Row) { this.mode = 'update'; this.records = [record]; this.wantsRows = false; return this; }
  delete() { this.mode = 'delete'; this.wantsRows = false; return this; }
  compile() {
    const values: unknown[] = [];
    const bind = (value: unknown) => { values.push(value); return '$' + values.length; };
    const encode = (value: unknown, column: string) => {
      const type = this.columnTypes[column];
      if (value !== null && type?.endsWith('[]')) {
        if (!Array.isArray(value) || !['uuid[]','text[]'].includes(type)) throw new Error('Invalid array value');
        const array = '{' + value.map(v => v === null ? 'NULL' : '"' + String(v).replaceAll('\\','\\\\').replaceAll('"','\\"') + '"').join(',') + '}';
        return bind(array) + '::text::' + type;
      }
      return value && typeof value === 'object' ? bind(JSON.stringify(value)) + '::text::jsonb' : bind(value);
    };
    const table = 'public.' + identifier(this.table); let text: string;
    if (this.mode === 'insert') {
      if (!this.records.length) throw new Error('Empty insert');
      const keys = [...new Set(this.records.flatMap(row => Object.keys(row).filter(k => row[k] !== undefined)))];
      if (!keys.length) throw new Error('Empty insert record');
      text = `INSERT INTO ${table} (${keys.map(identifier).join(',')}) VALUES ` + this.records.map(row => '(' + keys.map(k => row[k] === undefined ? 'DEFAULT' : encode(row[k], k)).join(',') + ')').join(',');
      if (this.conflicts) { const conflict = this.conflicts.split(',').map(x => x.trim()); const updates = keys.filter(k => !conflict.includes(k)); text += ` ON CONFLICT (${conflict.map(identifier).join(',')}) ` + (updates.length ? 'DO UPDATE SET ' + updates.map(k => `${identifier(k)}=EXCLUDED.${identifier(k)}`).join(',') : 'DO NOTHING'); }
    } else if (this.mode === 'update') {
      if (!this.filters.length) throw new Error('Unfiltered update refused');
      const entries = Object.entries(this.records[0]).filter(([, v]) => v !== undefined); if (!entries.length) throw new Error('Empty update');
      text = `UPDATE ${table} SET ` + entries.map(([k, v]) => identifier(k) + '=' + encode(v,k)).join(',');
    } else if (this.mode === 'delete') { if (!this.filters.length) throw new Error('Unfiltered delete refused'); text = `DELETE FROM ${table}`; }
    else text = `SELECT ${this.head ? 'count(*)::integer AS _count' : this.columns + (this.countExact ? ',count(*) OVER()::integer AS _count' : '')} FROM ${table}`;
    if (this.mode !== 'insert' && this.filters.length) text += ' WHERE ' + this.filters.map(f => f(bind)).join(' AND ');
    if (this.mode === 'select' && !this.head) {
      if (this.ordering.length) text += ' ORDER BY ' + this.ordering.join(',');
      if (this.take !== undefined) text += ' LIMIT ' + bind(this.take);
      if (this.skip) text += ' OFFSET ' + bind(this.skip);
    } else if (this.mode !== 'select' && this.wantsRows) text += ' RETURNING ' + this.columns;
    return { text, values };
  }
  private async run(): Promise<QueryResult> {
    try {
      const query = this.compile(); const rows = await this.execute(query.text, query.values);
      const count = this.head || this.countExact ? Number(rows[0]?._count || 0) : null;
      for (const row of rows) delete row._count;
      if (this.singular && (rows.length > 1 || (this.singular === 'required' && rows.length !== 1))) return { data: null, error: { message: 'Expected one record', code: 'PGRST116' }, count };
      return { data: this.head || !this.wantsRows ? null : this.singular ? rows[0] || null : rows, error: null, count };
    } catch (error) { return { data: null, error: { message: error instanceof Error ? error.message : 'Database request failed', code: typeof error === 'object' && error && 'code' in error ? String(error.code) : undefined }, count: null }; }
  }
  then<TResult1 = QueryResult, TResult2 = never>(onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null): PromiseLike<TResult1 | TResult2> { return (this.executed ||= this.run()).then(onfulfilled, onrejected); }
}
