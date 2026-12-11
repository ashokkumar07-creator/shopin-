const {session,cookie,auth,json,DAY}=require('./_auth');
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET'){
    const u=session(req,'customer');
    return res.status(u?200:401).json(u?{id:u.id,name:u.name,phone:u.phone,email:u.email}:{error:'Sign in required'});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Method not allowed'});}
  const {action,name,phone,otp,email:rawEmail}=req.body||{};
  if(action==='logout'){cookie(res,'customer',{},0);return res.json({ok:true});}
  const email=typeof rawEmail==='string'?rawEmail.trim().toLowerCase():'';
  if(typeof phone!=='string'||!/^[6-9]\d{9}$/.test(phone)||typeof name!=='string'||!name.trim()||name.length>100||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)return res.status(400).json({error:'Enter a valid name, mobile number and email address'});
  if(action!=='send'&&(action!=='verify'||typeof otp!=='string'||!/^\d{6}$/.test(otp)))return res.status(400).json({error:'Enter the six digit email OTP'});
  try{
    if(action==='send'){
      await auth('otp',{email,create_user:true});
      return res.json({ok:true});
    }
    const result=await auth('verify',{email,token:otp,type:'email'});
    const verifiedEmail=result.user?.email?.toLowerCase();
    if(!result.user?.id||verifiedEmail!==email||!result.user.email_confirmed_at)return res.status(400).json({error:'Email verification failed'});
    const u={id:result.user.id,name:name.trim(),phone,email:verifiedEmail};
    try{
      await json('customers?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{...u,last_login:new Date().toISOString()}});
      cookie(res,'customer',u,90*DAY);
    }catch(e){console.error('Customer profile/session save failed');return res.status(500).json({error:'Email verified, but account setup failed. Contact the shop and request a new OTP.'});}
    return res.json(u);
  }catch(e){
    if(e.status===429)return res.status(429).json({error:'Too many requests. Wait before requesting another OTP.'});
    if(action==='send')return res.status(502).json({error:'Unable to send email OTP. Check the address or contact the shop.'});
    return res.status(400).json({error:'Invalid or expired email OTP. Request a new code if needed.'});
  }
};
