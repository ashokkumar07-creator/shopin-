// LOCAL TEST ONLY. This file is excluded from Vercel deployment.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const port=4173, host='127.0.0.1', origins=['http://localhost:4173','http://127.0.0.1:4173'];
const codes=new Map(),sessions=new Map(),customers=new Map(),orders=new Map();
const adminPassword=process.env.LOCAL_ADMIN_PASSWORD||crypto.randomBytes(12).toString('hex');
let config={openTime:'07:00',closeTime:'15:30',autoMode:false,manualOpen:true};
let menu=JSON.parse(fs.readFileSync(path.join(__dirname,'data/menu.json'))),reviews=JSON.parse(fs.readFileSync(path.join(__dirname,'data/reviews.json')));
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function session(req,role){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('pkk_'+role+'='))?.split('=')[1];const s=sessions.get(token);return s?.role===role&&s.exp>Date.now()?s:null;}
function cookie(req,res,role,user,age){const old=session(req,role);if(old)sessions.delete(old.token);const token=crypto.randomBytes(32).toString('hex');if(age)sessions.set(token,{role,user,token,exp:Date.now()+age*1000});res.setHeader('Set-Cookie',`pkk_${role}=${age?token:''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}`);}
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>100000)throw Error('Request too large');}return s?JSON.parse(s):{};}
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.webp':'image/webp','.svg':'image/svg+xml'};
http.createServer(async(req,res)=>{try{
 if(!['localhost:4173','127.0.0.1:4173'].includes(req.headers.host)||(req.headers.origin&&!origins.includes(req.headers.origin)))return send(res,403,{error:'Local testing only'});
 const url=new URL(req.url,origins[0]),p=decodeURIComponent(url.pathname),m=req.method,user=session(req,'customer')?.user,admin=!!session(req,'admin');
 if(p==='/api/customer-auth'){
  if(m==='GET')return send(res,user?200:401,user||{error:'Sign in required'});
  if(m!=='POST')return send(res,405,{error:'Method not allowed'});
  const {action,name,phone,otp,email:rawEmail}=await body(req);
  const email=typeof rawEmail==='string'?rawEmail.trim().toLowerCase():'';
  if(action==='logout'){cookie(req,res,'customer',{},0);return send(res,200,{ok:true});}
  if(typeof name!=='string'||!name.trim()||name.length>100||typeof phone!=='string'||!/^[6-9]\d{9}$/.test(phone)||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)return send(res,400,{error:'Enter a valid name, mobile number and email address'});
  if(action==='send'){const prev=codes.get(email);if(prev&&Date.now()-prev.created<30000)return send(res,429,{error:'Wait 30 seconds before resending'});const code=String(crypto.randomInt(100000,1000000));codes.set(email,{code,created:Date.now(),expires:Date.now()+300000,attempts:0});console.log('\n[LOCAL TEST ONLY] OTP: '+code+' (expires in 5 minutes)\n');return send(res,200,{ok:true,localTest:true});}
  if(action!=='verify')return send(res,400,{error:'Unknown action'});
  const c=codes.get(email);if(!c||c.expires<=Date.now()||c.attempts>=5){codes.delete(email);return send(res,400,{error:'OTP expired or attempts exceeded. Request a new OTP.'});}c.attempts++;if(typeof otp!=='string'||c.code!==otp)return send(res,400,{error:'Incorrect OTP'});
  codes.delete(email);const prior=customers.get(email),u={id:prior?.id||crypto.randomUUID(),name:name.trim(),phone,email};customers.set(email,{...u,created_at:prior?.created_at||new Date().toISOString(),last_login:new Date().toISOString()});cookie(req,res,'customer',u,90*86400);return send(res,200,u);
 }
 if(p==='/api/admin-login'){if(m==='GET')return send(res,admin?200:401,{ok:admin});if(m!=='POST')return send(res,405,{error:'Method not allowed'});const b=await body(req);if(b.action==='logout'){cookie(req,res,'admin',{},0);return send(res,200,{ok:true});}if(b.username!=='localadmin'||b.password!==adminPassword)return send(res,401,{error:'Invalid local admin credentials'});cookie(req,res,'admin',{},3600);return send(res,200,{ok:true});}
 if(p==='/api/customers')return admin&&m==='GET'?send(res,200,[...customers.values()].map(c=>({...c,orders:[...orders.values()].filter(o=>o.customer.id===c.id)}))):send(res,admin?405:401,{error:'Admin access required'});
 if(p==='/api/orders'){if(!user&&!admin)return send(res,401,{error:'Sign in required'});if(m==='GET'){const adminScope=url.searchParams.get('scope')==='admin';if(adminScope?!admin:!user)return send(res,401,{error:'Sign in required'});return send(res,200,[...orders.values()].filter(o=>adminScope||o.customer.id===user.id));}if(m==='POST'&&user){const b=await body(req);if(!b.id||!Array.isArray(b.items)||!b.items.length)return send(res,400,{error:'Incomplete order'});if(orders.has(b.id))return send(res,409,{error:'Duplicate order'});const o={...b,customer:user,status:'New'};orders.set(o.id,o);return send(res,201,o);}return send(res,405,{error:'Method not allowed'});}
 if(p.startsWith('/api/orders/')){const id=p.slice(12),o=orders.get(id);if(!admin)return send(res,401,{error:'Admin access required'});if(!o)return send(res,404,{error:'Order not found'});if(m==='DELETE'){orders.delete(id);return send(res,200,{ok:true});}if(m==='PATCH'){const b=await body(req),updated={...o,...b,id:o.id,customer:o.customer};orders.set(id,updated);return send(res,200,updated);}return send(res,405,{error:'Method not allowed'});}
 if(p==='/api/config'||p==='/api/menu'){const c=p.endsWith('config');if(m==='GET')return send(res,200,c?config:menu);if(m==='PUT'&&admin){const b=await body(req);if(c)config=b;else menu=b;return send(res,200,b);}return send(res,405,{error:'Method not allowed'});}
 if(p==='/api/reviews'){if(m==='GET')return send(res,200,reviews);if(m==='POST'&&user){reviews.push({...await body(req),name:user.name});return send(res,201,{ok:true});}return send(res,405,{error:'Method not allowed'});}
 if(p.startsWith('/api/')||!['GET','HEAD'].includes(m))return send(res,404,{error:'Not found'});
 const file=p==='/'?'index.html':p.slice(1),target=path.resolve(__dirname,file),allowed=/^(index|login|admin-login|admin-dashboard|accepted-orders|order-history|customer-details)\.html$/.test(file)||/^(css|js|images)\//.test(file);
 if(!allowed||file.split('/').some(x=>x==='..'||x.startsWith('.'))||!target.startsWith(__dirname+path.sep)||!mime[path.extname(target)]||!fs.existsSync(target)||!fs.statSync(target).isFile())return send(res,404,{error:'Not found'});
 res.writeHead(200,{'Content-Type':mime[path.extname(target)],'Cache-Control':'no-store'});if(m==='HEAD')return res.end();fs.createReadStream(target).pipe(res);
 }catch(e){console.error('[LOCAL TEST]',e.message);if(!res.headersSent)send(res,400,{error:'Invalid local request'});else res.end();}}).listen(port,host,()=>console.log('LOCAL TEST ONLY: http://localhost:4173\nNo email, SMS, Supabase or Telegram calls. Data resets on restart.\nAdmin username: localadmin\nAdmin password: '+adminPassword));
