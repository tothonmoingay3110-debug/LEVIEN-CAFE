import test from 'node:test';
import assert from 'node:assert/strict';
const { PgQuery, identifier } = await import(process.env.LEVIEN_QUERY_TEST_MODULE || '../lib/postgres/query.ts');
const empty = async () => [];
test('identifiers reject SQL syntax', () => assert.throws(() => identifier('orders;drop table orders')));
test('filter values remain parameters', () => {
  const attack = "' OR true --";
  const result = new PgQuery('orders', empty).select('id').eq('id', attack).compile();
  assert.equal(result.text, 'SELECT "id" FROM public."orders" WHERE "id" = $1');
  assert.deepEqual(result.values, [attack]);
});
test('empty IN cannot match every record', () => assert.match(new PgQuery('orders', empty).in('id', []).compile().text, /WHERE FALSE$/));
test('write operations refuse missing filters', () => {
  assert.throws(() => new PgQuery('orders', empty).delete().compile());
  assert.throws(() => new PgQuery('orders', empty).update({ status: 'new' }).compile());
});
test('JSON objects use text cast rather than double encoding', () => {
  const q = new PgQuery('customer_favorites', empty).insert({ selection: { ice: 'less' } }).compile();
  assert.match(q.text, /\$1::text::jsonb/); assert.deepEqual(q.values, ['{"ice":"less"}']);
});
test('single semantics reject duplicate matches', async () => {
  const result = await new PgQuery('orders', async () => [{ id: 'a' }, { id: 'b' }]).single();
  assert.equal(result.error?.code, 'PGRST116'); assert.equal(result.data, null);
});
test('a thenable query executes only once', async () => {
  let calls = 0; const q = new PgQuery('orders', async () => { calls++; return []; });
  await q; await q; assert.equal(calls, 1);
});
test('OR handles nullable expiry and timestamp parameter', () => {
  const q = new PgQuery('loyalty_rewards', empty).or('expires_at.is.null,expires_at.gt.2026-12-01T00:00:00Z').compile();
  assert.match(q.text, /\("expires_at" IS NULL OR "expires_at" > \$1\)/);
  assert.deepEqual(q.values, ['2026-12-01T00:00:00Z']);
});
test('head returns only count', async () => {
  const r = await new PgQuery('orders', async () => [{ _count: 5 }]).select('id', { count: 'exact', head: true });
  assert.equal(r.count, 5); assert.equal(r.data, null);
});
