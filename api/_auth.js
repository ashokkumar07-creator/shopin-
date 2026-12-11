const crypto=require('crypto');
const {json}=require('./_shared');
const DAY=86400;
function secret(){if(!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length<32)throw Error('Session secret not configured');return process.env.SESSION_SECRET;}
function sign(value){return crypto.createHmac('sha256',secret()).update(value).digest('base64url');}
function session(req,role){try{const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(`pkk_${role}=`))?.split('=')[1];const [p,s]=token.split('.');const expected=sign(p);if(s.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(s),Buffer.from(expected)))return null;const v=JSON.parse(Buffer.from(p,'base64url'));return v.role===role&&v.exp>Date.now()&&(role!=='customer'||(typeof v.email==='string'&&v.email.length>0))?v:null;}catch{return null;}}
function cookie(res,role,user,seconds){const p=Buffer.from(JSON.stringify({...user,role,exp:Date.now()+seconds*1000})).toString('base64url');res.setHeader('Set-Cookie',`pkk_${role}=${seconds?p+'.'+sign(p):''}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`);}
async function auth(path,body){
 const base=process.env.SUPABASE_URL;
 const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
 if(!base||!key)throw Error('Supabase Auth URL or public key not configured');
 const r=await fetch(base.replace(/\/$/,'')+'/auth/v1/'+path,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok){const e=Error('Email OTP request failed');e.status=r.status;throw e;}
 return r.json();
}
module.exports={session,cookie,auth,json,DAY};
