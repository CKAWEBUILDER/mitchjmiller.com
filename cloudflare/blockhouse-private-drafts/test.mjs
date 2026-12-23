import assert from 'node:assert/strict';
import {handle} from './worker.mjs';
const base='https://mj2.pro/blockhousemasonry/';
let assetCalls=0;
const env={SIGNING_KEY:'synthetic-test-signing-secret-0123456789',CLIENT_PASS:'synthetic-test-password-0123456789',ASSETS:{fetch:async()=>{assetCalls++;return new Response('DRAFT_CONTENT');}}};
const post=(pw,extra={})=>new Request(base+'login',{method:'POST',headers:{Origin:'https://mj2.pro','Content-Type':'application/x-www-form-urlencoded',...extra},body:new URLSearchParams({username:'blockhousemasonry',password:pw})});
let r=await handle(new Request(base),{});assert.equal(r.status,503);
r=await handle(new Request(base.slice(0,-1)),{});assert.equal(r.status,308);assert.equal(r.headers.get('Location'),'/blockhousemasonry/');
r=await handle(new Request(base),env);assert.equal(r.status,200);assert.match(await r.text(),/First drafts/);assert.equal(assetCalls,0);
for(const path of ['landing-page.html','ad-concepts.html','campaign-plan.md','first-drafts.zip']){r=await handle(new Request(base+path),env);assert.equal(r.status,404);}
assert.equal(assetCalls,0);
r=await handle(post('incorrect-test-password'),env);assert.equal(r.status,401);
r=await handle(post(env.CLIENT_PASS,{Origin:'https://unrelated.example'}),env);assert.equal(r.status,401);
r=await handle(post(env.CLIENT_PASS),env);assert.equal(r.status,303);const cookie=r.headers.get('Set-Cookie');assert.match(cookie,/HttpOnly; Secure; SameSite=Lax/);assert.match(cookie,/Path=\/blockhousemasonry\//);
for(const path of ['', 'landing-page.html','ad-concepts.html','campaign-plan.md','first-drafts.zip']){r=await handle(new Request(base+path,{headers:{Cookie:cookie.split(';')[0]}}),env);assert.equal(r.status,200);assert.equal(await r.text(),'DRAFT_CONTENT');assert.match(r.headers.get('Cache-Control'),/no-store/);}
r=await handle(new Request(base+'unknown.html',{headers:{Cookie:cookie.split(';')[0]}}),env);assert.equal(r.status,404);
r=await handle(new Request('https://other.example/blockhousemasonry/'),env);assert.equal(r.status,404);
r=await handle(new Request(base+'signout',{method:'POST',headers:{Origin:'https://mj2.pro'}}),env);assert.equal(r.status,303);assert.match(r.headers.get('Set-Cookie'),/Max-Age=0/);
console.log('Private-area functional checks passed: unavailable state, signed-out gate, scoped paths, authorized sign-in/assets and signout. Synthetic credentials only.');
