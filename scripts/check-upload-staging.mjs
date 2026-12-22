import assert from 'node:assert/strict';
const base='https://levien-cafe-staging.n2.tinhgon.xyz';
const login=await fetch(base+'/api/admin/session',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({username:'levien-staging',password:process.env.LEVIEN_STAGING_ADMIN_PASSWORD})});assert.equal(login.status,200);
const cookie=login.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8x8AAAAASUVORK5CYII=','base64');
let id;
try{
 const bad=new FormData();bad.set('scope','product');bad.set('file',new Blob(['not an image'],{type:'image/png'}),'bad.png');const invalid=await fetch(base+'/api/admin/uploads',{method:'POST',headers:{Origin:base,Cookie:cookie},body:bad});assert.equal(invalid.status,400);console.log('PASS invalid image rejected');
 const form=new FormData();form.set('scope','product');form.set('file',new Blob([bytes],{type:'image/png'}),'migration-test.png');
 const uploaded=await fetch(base+'/api/admin/uploads',{method:'POST',headers:{Origin:base,Cookie:cookie},body:form});assert.equal(uploaded.status,201);const saved=await uploaded.json();assert.match(saved.url,/^\/api\/media\/[a-f0-9-]{36}$/);id=saved.url.split('/').pop();console.log('PASS authenticated image upload');
 const image=await fetch(base+saved.url);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await image.arrayBuffer()),bytes);console.log('PASS byte-exact Postgres image read');
 const denied=new FormData();denied.set('scope','product');denied.set('file',new Blob([bytes],{type:'image/png'}),'denied.png');const unauth=await fetch(base+'/api/admin/uploads',{method:'POST',headers:{Origin:base},body:denied});assert.equal(unauth.status,401);console.log('PASS unauthenticated upload denied');
}finally{
 if(id){const cleanup=await fetch(base+'/api/admin/migration-verify',{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({operation:'cleanup-test-image',id})});const result=await cleanup.json();assert.equal(result.removed,1);console.log('PASS exact test image cleanup');}
 await fetch(base+'/api/admin/session',{method:'DELETE',headers:{Origin:base,Cookie:cookie}});
}
