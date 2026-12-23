import test from 'node:test';
import assert from 'node:assert/strict';
const { PgQuery, identifier } = await import(process.env.LEVIEN_QUERY_TEST_MODULE || '../lib/postgres/query.ts');
const { deferredImages } = await import(process.env.LEVIEN_MEDIA_TEST_MODULE || '../lib/postgres/media-url.ts');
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
test('typed PostgreSQL arrays do not become JSONB',()=>{
 const q=new PgQuery('sales_promotions',empty,{product_ids:'uuid[]'}).insert({product_ids:['12345678-1234-1234-1234-123456789012']}).compile();
 assert.match(q.text,/::text::uuid\[\]/);assert.equal(q.values[0],'{"12345678-1234-1234-1234-123456789012"}');
});
test('legacy storage URLs are deferred without changing original records',()=>{
 const original={image_url:'https://project.supabase.co/storage/v1/object/public/catalog-images/one.png',name:'Coffee',nested:[{image:'/api/media/local'}]};
 const changed=deferredImages(original);assert.equal(changed.image_url,'/images/product-placeholder.svg');assert.equal(changed.nested[0].image,'/api/media/local');assert.notEqual(original.image_url,changed.image_url);assert.equal(changed.name,'Coffee');
});
test('recovered logo resolves locally without modifying the stored URL',()=>{
 const original={logo_url:'https://hvlsahxqfdinvgosegmo.supabase.co/storage/v1/object/public/catalog-images/catalog/70d10507-f67a-4e91-a44c-ab71941de9aa.jpg'};
 const result=deferredImages(original);assert.match(result.logo_url,/^\/api\/media\/[a-f0-9-]{36}$/);assert.match(original.logo_url,/supabase\.co/);
});
