const base='/blockhousemasonry/', host='mj2.pro';
const enc=new TextEncoder();
const headers={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; media-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const resp=(body,status=200,h={})=> new Response(body,{status,headers:{...headers,...h}});
const digest=async t=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(t)));
const eq=(a,b)=>{if(a.length!==b.length)return false;let v=0; for(let i=0;i<a.length;i++) v|=(a[i]^b[i]);return v===0;};
const hmac=async(s,p)=>{const k=await crypto.subtle.importKey('raw',enc.encode(s),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(p)));};
const b64=a=>btoa(String.fromCharCode(...a)).replace(/=+$/,'').replaceAll('+','-').replaceAll('/','_');
const strEq=async(a,b)=>eq(await digest(a),await digest(b));
const cookieName='__Secure-mj2-blockhouse-v1';
function form(error=''){
  return resp('<!doctype html><html lang="en"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Block House first drafts | MJ² Pro</title><style>html{color-scheme:dark}body{margin:0;background:#090c0f;color:#fff;font:17px/1.6 system-ui;display:grid;min-height:100vh;place-items:center}main{margin:18px;max-width:31rem;padding:clamp(22px,4vw,42px);background:#1a2026;border:1px solid #5e5045;border-radius:24px}h1{line-height:1.03;font:2.6em Georgia;margin:.5em 0}header{color:#dfc1a7;letter-spacing:.12em;text-transform:uppercase;font-size:.8em}label{display:block;margin-top:.8em}input,button{box-sizing:border-box;width:100%;border:1px solid #8f877f;border-radius:8px;padding:.65em .85em;font:inherit}button{margin-top:1.2em;background:#dfc1a7;color:#090c0f;font-weight:bold}p{color:#d1d3d5}.pwrow{display:flex;gap:.45em}.pwrow input{min-width:0;flex:1}.pwrow button{margin:0;width:auto;white-space:nowrap;font-size:.88em;background:#282c32;color:#fff}p[role=alert]{color:#fff1e0;background:#562b22;padding:.6em .75em;border-radius:8px}</style><main><header>MJ² Pro / Client review</header><h1>Block House</h1><p>First drafts — for discussion. Sign in to review the early landing page and advertising concepts.</p>'+ (error?'<p role=alert>'+error+'</p>':'')+'<form method=post action="'+base+'login"><label for=u>Username</label><input id=u name=username autocomplete=username required maxlength=80><label for=p>Password</label><div class=pwrow><input id=p name=password type=password autocomplete=current-password required maxlength=120><button id=reveal type=button aria-controls=p aria-pressed=false>Show password</button></div><button type=submit>Open first drafts</button></form></main><script>const p=document.getElementById("p"),b=document.getElementById("reveal");b.addEventListener("click",()=>{const show=p.type==="password";p.type=show?"text":"password";b.textContent=show?"Hide password":"Show password";b.setAttribute("aria-pressed",String(show));});document.querySelector("form").addEventListener("submit",()=>{p.type="password";b.textContent="Show password";b.setAttribute("aria-pressed","false");});</script></html>',error?401:200,{'Content-Type':'text/html;charset=utf-8','Referrer-Policy':'same-origin'});
}
const locked='That username or password was not accepted, or the client access period has ended.';
async function session(req,env,now,clientExpiry){
 const raw=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 if(!raw||raw.length>120||!/^(owner|client)\.\d{10}\.[A-Za-z0-9_-]{43}$/.test(raw)) return null;
 const [role,deadline,tag]=raw.split('.');
 if(Number(deadline)<=now || (role==='client'&&now>=clientExpiry)) return null;
 return await strEq(tag,b64(await hmac(env.SIGNING_KEY,role+'.'+deadline)))?role:null;
}
export async function handle(req,env,now=Math.floor(Date.now()/1000),testing=false){
 const u=new URL(req.url), path=u.pathname, method=req.method;
 if(u.hostname!==host&&!testing)return resp('Not found',404);
 if(path===base.slice(0,-1)&&['GET','HEAD'].includes(method))return resp(null,308,{Location:base});
 if(!path.startsWith(base))return resp('Not found',404);
 if(!env.SIGNING_KEY || !env.CLIENT_PASS)return resp('Review temporarily unavailable.',503);
 const clientExpiry=env.CLIENT_UNTIL?Math.floor(Date.parse(env.CLIENT_UNTIL)/1000):Number.MAX_SAFE_INTEGER;
 if(!Number.isFinite(clientExpiry)||env.SIGNING_KEY.length<32||env.CLIENT_PASS.length<20)return resp('Review temporarily unavailable.',503);
 if(path===base+'login'&&['GET','HEAD'].includes(method))return resp(null,303,{Location:base});
 if(method==='POST' && (path===base+'login'||path===base+'signout')){
  const origin=req.headers.get('Origin'), site=req.headers.get('Sec-Fetch-Site');
  // Old Chrome tabs can submit a same-origin form as Origin:null under no-referrer.
  // Accept only if browser-generated fetch metadata proves same-origin navigation.
  const trustedOldForm=(!origin||origin==='null')&&site==='same-origin'&&req.headers.get('Sec-Fetch-Mode')==='navigate'&&req.headers.get('Sec-Fetch-Dest')==='document';
  const trustedOrigin=origin===u.origin&&(!site||site==='same-origin');
  if(!trustedOrigin&&!trustedOldForm)return form('Open the review sign-in page and try again.');
  if(path===base+'signout')return resp(null,303,{Location:base,'Set-Cookie':cookieName+'=; Path='+base+'; Max-Age=0; HttpOnly; Secure; SameSite=Lax'});
  if(!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') || Number(req.headers.get('Content-Length')||0)>1024)return form('Open the review sign-in page and try again.');
  const data=await req.text();if(data.length>1024)return resp('Invalid request.',400);
  const f=new URLSearchParams(data),name=(f.get('username')||'').trim().toLowerCase(),pw=f.get('password')||'';
  const client=await strEq(pw,env.CLIENT_PASS);
  const role=name==='blockhousemasonry'&&client&&now<clientExpiry?'client':null;
  if(!role)return form(locked);
  const until=role==='client'?Math.min(clientExpiry,now+86400):now+86400;
  const p=role+'.'+until,tag=b64(await hmac(env.SIGNING_KEY,p));
  return resp(null,303,{Location:base,'Set-Cookie':cookieName+'='+p+'.'+tag+'; Path='+base+'; Max-Age='+(until-now)+'; HttpOnly; Secure; SameSite=Lax'});
 }
 const files={
  '':'index.html',
  'landing-page.html':'landing-page.html',
  'ad-concepts.html':'ad-concepts.html',
  'campaign-plan.md':'campaign-plan.md',
  'first-drafts.zip':'first-drafts.zip'
 };
 const relative=path.slice(base.length);
 if(!Object.hasOwn(files,relative)||!['GET','HEAD'].includes(method))return resp('Not found',404);
 const role=await session(req,env,now,clientExpiry);
 if(!role)return relative?resp('Not found',404):form();
 const name=files[relative];
 const asset=await env.ASSETS.fetch(new Request('https://assets.internal/'+name,{method}));
 if(!asset.ok)return resp('First drafts temporarily unavailable.',503);
 const type=name.endsWith('.html')?'text/html;charset=utf-8':name.endsWith('.md')?'text/markdown;charset=utf-8':'application/zip';
 const h={'Content-Type':type};
 if(name.endsWith('.zip')||name.endsWith('.md'))h['Content-Disposition']='attachment; filename="'+name+'"';
 return resp(asset.body,200,h);
}
export default {fetch:(r,e)=>handle(r,e)};
