// Temporary, exact-fixture cleanup. Runs only inside the private Vibe network.
import postgres from 'postgres';
import schema from './migration-schema.json';
export async function cleanupEmailCheck() {
const email = 'delivered+levien-migration-auth-20261222@resend.dev';
if (!process.env.DATABASE_URL || process.env.DATABASE_PROVIDER !== 'postgres') throw new Error('Private PostgreSQL configuration required.');
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, connect_timeout: 10 });
try {
  await sql.begin(async tx => {
    const users = await tx`select id,raw_user_meta_data from auth.users where lower(email)=${email} for update`;
    if (users.length > 1) throw new Error('Ambiguous email-check fixture; cleanup refused.');
    if (!users.length) { console.log('Auth email-check cleanup: no fixture remains.'); return; }
    const user = users[0], meta = user.raw_user_meta_data;
    if (meta?.first_name !== 'Migration' || meta?.last_name !== 'EmailCheck' || meta?.account_type !== 'customer') throw new Error('Fixture metadata differs; cleanup refused.');
    const staff = await tx`select id from public.staff_profiles where auth_user_id=${user.id}`;
    const profiles = await tx`select id,legacy_customer_id from public.customer_profiles where auth_user_id=${user.id}`;
    if (staff.length || profiles.some(p => p.legacy_customer_id)) throw new Error('Fixture linked to business data; cleanup refused.');
    for (const profile of profiles) {
      for (const [table,column] of [['orders','customer_profile_id'],['event_booking_requests','customer_profile_id'],['gift_card_sales','purchaser_profile_id'],['gift_cards','owner_profile_id'],['loyalty_ledger','customer_profile_id'],['loyalty_progress','customer_profile_id'],['loyalty_rewards','customer_profile_id'],['order_feedback','customer_profile_id'],['customer_favorites','customer_profile_id']]) {
        // Identifiers are exclusively this fixed allowlist; values remain parameters.
        const linked = await tx.unsafe(`select 1 from public.${table} where ${column}=$1 limit 1`, [profile.id]);
        if (linked.length) throw new Error('Fixture has dependent business data; cleanup refused.');
      }
    }
    await tx`delete from auth.users where id=${user.id} and lower(email)=${email}`;
    console.log('Auth email-check cleanup: exact test user and cascading auth/profile records removed.');
  });
  const checks: Record<string,{rows:number;checksum:string}> = {};
  for (const table of schema.tables) {
    if (!/^(public|auth)\.[a-z_]+$/.test(table)) throw new Error('Unexpected verification table.');
    const [result] = await sql.unsafe(`select count(*)::int as rows, md5(coalesce(string_agg(to_jsonb(t)::text,E'\\n' order by to_jsonb(t)::text),'')) as checksum from ${table} t`);
    checks[table] = { rows: result.rows, checksum: result.checksum };
  }
  console.log('[MIGRATION-DATA-CHECK] '+JSON.stringify(checks));
} finally { await sql.end(); }
}
