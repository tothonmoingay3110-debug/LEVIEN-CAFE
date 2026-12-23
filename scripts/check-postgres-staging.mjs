const base=process.env.LEVIEN_CHECK_BASE_URL||'https://levien-cafe-staging.n2.tinhgon.xyz';
const password=process.env.LEVIEN_STAGING_ADMIN_PASSWORD;
if(!password)throw Error('Missing local staging admin password');
let failures=0;
const login=await fetch(base+'/api/admin/session',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username:'levien-staging',password})});
if(!login.ok)throw Error(`Admin sign-in HTTP ${login.status}`);
const cookie=login.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
if(!cookie)throw Error('No session cookie');
for(const path of ['/api/admin/session','/api/catalog','/api/admin/catalog','/api/admin/orders','/api/admin/customers','/api/admin/staff','/api/admin/loyalty','/api/admin/gift-cards','/api/admin/contact-messages','/api/admin/event-bookings','/api/admin/web-engagement?from=2026-12-01&to=2026-12-22']){
 const r=await fetch(base+path,{headers:{Cookie:cookie},signal:AbortSignal.timeout(20000)});const data=await r.json().catch(()=>null);
 console.log(`${path}: HTTP ${r.status}; JSON=${!!data}`);if(!r.ok)failures++;
 if(path==='/api/catalog'&&Array.isArray(data)){console.log(`Public menu products=${data[3]?.length}, categories=${data[1]?.length}`);if(JSON.stringify(data).includes('.supabase.co/storage/')){console.log('FAIL: Supabase image URL leaked');failures++}}
}
const unsupported=await fetch(base+'/api/admin/members',{headers:{Cookie:cookie}});console.log(`Members rejects unsupported GET: HTTP=${unsupported.status}`);if(unsupported.status!==405)failures++;
if(process.argv.includes('--write-check')){
 const r=await fetch(base+'/api/admin/migration-verify',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(120000)});
 const result=await r.json().catch(()=>null);console.log(`Rollback integration HTTP=${r.status}; ${JSON.stringify(result)}`);if(!r.ok||!result?.verified||!result?.rolledBack)failures++;
}
const closed=await fetch(base+'/api/internal/migration-import',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});console.log(`Importer disabled HTTP=${closed.status}`);if(closed.status!==404)failures++;
await fetch(base+'/api/admin/session',{method:'DELETE',headers:{Origin:base,Cookie:cookie}});
if(failures)process.exitCode=1;
