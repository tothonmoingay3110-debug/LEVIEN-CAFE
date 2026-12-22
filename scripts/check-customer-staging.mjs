import { randomUUID } from 'node:crypto';
const base='https://levien-cafe-staging.n2.tinhgon.xyz';
const adminPassword=process.env.LEVIEN_STAGING_ADMIN_PASSWORD;
const request=async(path,{cookie='',body,method='GET'}={})=>fetch(base+path,{method,headers:{Origin:base,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
const cookies=r=>r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
const check=(value,name)=>{if(!value)throw Error(name);console.log('PASS '+name)};
const admin=await request('/api/admin/session',{method:'POST',body:{username:'levien-staging',password:adminPassword}});check(admin.ok,'admin login');const adminCookie=cookies(admin);let fixture;
try{
 const setup=await request('/api/admin/migration-verify',{method:'POST',cookie:adminCookie,body:{operation:'auth-fixture'}});check(setup.ok,'fixture creation');fixture=await setup.json();
 const wrong=await request('/api/local-auth',{method:'POST',body:{action:'sign-in',email:fixture.email,password:randomUUID()}});check(wrong.status===401,'wrong password rejected');
 const login=await request('/api/local-auth',{method:'POST',body:{action:'sign-in',email:fixture.email,password:fixture.password}});check(login.ok,'customer local login');let cookie=cookies(login);check(cookie.includes('levien-session='),'local session cookie');
 const session=await (await request('/api/account/session',{cookie})).json();check(session.authenticated&&!!session.profile?.emailVerifiedAt,'verified membership session');
 const account=await request('/api/account',{cookie});check(account.ok,'customer account read');
 const denied=await request('/api/admin/catalog',{cookie});check(denied.status===401||denied.status===403,'customer cannot access admin');
 const catalog=await (await request('/api/catalog')).json();const product=catalog[3][0];
 const favorite=await request('/api/account/favorites',{method:'POST',cookie,body:{productId:product.id,selection:{toppingIds:[],note:'migration verification'}}});check(favorite.ok,'favorite upsert');
 const favorites=await (await request('/api/account/favorites',{cookie})).json();check(favorites.favorites?.some(x=>x.productId===product.id),'favorite read');
 const remove=await request('/api/account/favorites?productId='+product.id,{method:'DELETE',cookie});check(remove.ok,'favorite removal');
 const previous=cookie,newPassword=randomUUID()+'aA1!';
 const updated=await request('/api/local-auth',{method:'POST',cookie,body:{action:'update',password:newPassword,current_password:fixture.password}});check(updated.ok,'password update with current password');cookie=cookies(updated);
 const old=await (await request('/api/account/session',{cookie:previous})).json();check(!old.authenticated,'old session revoked after password change');
 const logout=await request('/api/local-auth',{method:'POST',cookie,body:{action:'sign-out'}});check(logout.ok,'logout');
 const expired=await (await request('/api/account/session',{cookie})).json();check(!expired.authenticated,'logged out session rejected');
 const stream=await fetch(base+'/api/orders/display/stream',{signal:AbortSignal.timeout(7000)});const reader=stream.body.getReader();const frame=await reader.read();check(stream.ok&&new TextDecoder().decode(frame.value).includes('event: ready'),'Postgres SSE ready');await reader.cancel();
}finally{
 if(fixture?.id){const cleanup=await request('/api/admin/migration-verify',{method:'POST',cookie:adminCookie,body:{operation:'cleanup-auth-fixture',id:fixture.id}});const result=await cleanup.json();check(cleanup.ok&&result.removed===1,'test account cleanup');}
 await request('/api/admin/session',{method:'DELETE',cookie:adminCookie});
}
