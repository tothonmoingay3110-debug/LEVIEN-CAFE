import { randomUUID } from 'node:crypto';
import { database, createPostgresDataClient } from '@/lib/postgres/data';
import { getStaffSession } from '@/lib/staff-auth';
import { isSameOriginRequest } from '@/lib/request-security';
import { hashPassword, verifyPassword } from '@/lib/postgres/auth-security';
import { localCreateUser } from '@/lib/postgres/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
class VerifiedRollback extends Error { constructor(readonly checks: string[]) { super('Verification completed; rollback required'); } }
function requireCheck(value: unknown, label: string, checks: string[]): asserts value {
  if (!value) throw new Error(label); checks.push(label);
}
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (process.env.DATABASE_PROVIDER !== 'postgres' || process.env.LEVIEN_MIGRATION_VERIFY_ENABLED !== 'true' || process.env.NEXT_PUBLIC_SITE_URL !== 'https://levien-cafe-staging.n2.tinhgon.xyz') return new Response(null, { status: 404, headers });
  if (!isSameOriginRequest(request)) return new Response(null, { status: 403, headers });
  const staff = await getStaffSession();
  if (!staff || staff.role !== 'owner') return new Response(null, { status: 403, headers });
  let body: { operation?: string; id?: string };
  try { const raw = await request.text(); if (raw.length > 1024) return new Response(null, {status:413,headers}); body = JSON.parse(raw || '{}'); }
  catch { return new Response(null, {status:400,headers}); }
  try {
    if (body.operation === 'auth-fixture') {
      const email = `migration-check-${randomUUID()}@example.invalid`, password = randomUUID()+'aA1!';
      const user = await localCreateUser({email,password,email_confirm:true,user_metadata:{account_type:'customer',first_name:'MIGRATION',last_name:'TEST',migration_fixture:true,migration_fixture_expires_at:new Date(Date.now()+10*60000).toISOString()}});
      return Response.json({id:user.id,email,password},{headers});
    }
    if (body.operation === 'cleanup-auth-fixture') {
      if (!body.id || !/^[a-f0-9-]{36}$/i.test(body.id)) return new Response(null,{status:400,headers});
      const removed = await database()`delete from auth.users where id=${body.id} and raw_user_meta_data->>'migration_fixture'='true' and email like 'migration-check-%@example.invalid' returning id`;
      return Response.json({removed:removed.length},{headers});
    }
    if (body.operation === 'cleanup-test-image') {
      if (!body.id || !/^[a-f0-9-]{36}$/i.test(body.id)) return new Response(null,{status:400,headers});
      const testBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8x8AAAAASUVORK5CYII=','base64');
      const removed = await database()`delete from levien_assets.images where id=${body.id} and bytes=${testBytes} and created_at>now()-interval '15 minutes' returning id`;
      return Response.json({removed:removed.length},{headers});
    }
    await database().begin(async tx => {
      await tx`set local statement_timeout='20s'`;
      const checks: string[] = [], db = createPostgresDataClient(tx);
      const userId = randomUUID(), email = `migration-check-${userId}@example.invalid`;
      const password = randomUUID()+'aA1!', hash = await hashPassword(password);
      requireCheck(await verifyPassword(password,hash), 'password-roundtrip', checks);
      await tx`insert into auth.users(id,aud,role,email,encrypted_password,raw_user_meta_data,created_at,updated_at) values (${userId},'authenticated','authenticated',${email},${hash},'{"account_type":"customer","first_name":"MIGRATION","last_name":"TEST"}'::jsonb,now(),now())`;
      const profile = await db.from('customer_profiles').select('id,email_verified_at').eq('auth_user_id',userId).single();
      requireCheck(!profile.error && profile.data && !Array.isArray(profile.data) && profile.data.email_verified_at === null, 'unverified-profile-not-member', checks);
      const profileId = (profile.data as Record<string,unknown>).id as string;
      await tx`update auth.users set email_confirmed_at=now() where id=${userId}`;
      await tx`update public.customer_profiles set email_verified_at=now() where id=${profileId}`;
      const products = await db.from('products').select('id,name,price,emoji').eq('active',true).eq('sold_out',false).limit(1);
      requireCheck(!products.error && Array.isArray(products.data) && products.data.length === 1, 'product-read', checks);
      const product = (products.data as Record<string,unknown>[])[0], subtotal = Number(product.price), tax = Math.round(subtotal*8)/100, total = Math.round((subtotal+tax)*100)/100;
      const item = { lineId: randomUUID(), itemType: 'product', productId: product.id, name: product.name, emoji: product.emoji, basePrice: subtotal, unitPrice: subtotal, quantity: 1, toppings: [], note: '' };
      const created = await db.rpc('create_checkout_order_v3', {
        p_first_name:'MIGRATION',p_last_name:'TEST',p_phone:'',p_phone_normalized:userId.replaceAll('-','').slice(0,15),p_email:email,p_fulfillment_type:'Pickup',p_pickup_time:'ASAP',p_address:null,p_city:null,p_zip:null,p_apartment:null,p_payment_method:'Cash',p_subtotal:subtotal,p_tax:tax,p_delivery_fee:0,p_total:total,p_note:'Rollback-only migration verification',p_items:[item],p_gift_card_hash:null,p_customer_profile_id:profileId,p_payment_channel:'offline',p_loyalty_reward_id:null,
      });
      requireCheck(!created.error && Array.isArray(created.data) && created.data.length === 1, 'checkout-rpc', checks);
      const order = (created.data as Record<string,unknown>[])[0];
      const saved = await db.from('orders').select('id,total,customer_profile_id,payment_status').eq('id',order.order_id).single();
      requireCheck(!saved.error && saved.data && !Array.isArray(saved.data) && Number(saved.data.total) === total && saved.data.customer_profile_id === profileId && saved.data.payment_status === 'unpaid', 'checkout-data-integrity', checks);
      const status = await db.rpc('update_order_status_v3',{p_order_number:order.order_number,p_status:'Preparing',p_actor_id:null,p_stripe_refunded:false});
      requireCheck(!status.error, 'order-status-rpc', checks);
      const verify = await db.from('orders').select('status').eq('id',order.order_id).single();
      requireCheck(!verify.error && verify.data && !Array.isArray(verify.data) && verify.data.status === 'Preparing', 'order-status-persisted', checks);
      const report = await db.rpc('web_engagement_report',{p_from:'2026-12-01',p_to:'2026-12-22'});
      requireCheck(!report.error && !!report.data, 'analytics-rpc', checks);
      throw new VerifiedRollback(checks);
    });
    return Response.json({ verified:false }, {status:500,headers});
  } catch (error) {
    if (error instanceof VerifiedRollback) return Response.json({verified:true,rolledBack:true,checks:error.checks},{headers});
    console.error('Migration verification rolled back', { code: typeof error==='object' && error && 'code' in error ? String(error.code):'ASSERTION' });
    return Response.json({verified:false,rolledBack:true,error:error instanceof Error ? error.message.split('\n')[0].slice(0,160):'Verification failed'},{status:500,headers});
  }
}
