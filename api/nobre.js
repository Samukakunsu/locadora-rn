module.exports = async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(400).json({message:'Requisição inválida.'})
 const {username,password}=req.body||{}
 if(typeof password!=='string'||!password||password.length>4096||typeof username!=='string'||username.toLowerCase()!=='nobre')return res.status(400).json({message:'Usuário ou senha inválidos.'})
 const email=process.env.NOBRE_EMAIL?.trim()
 if(!email)return res.status(503).json({message:'Para ativar Nobre, configure NOBRE_EMAIL na Vercel. Por enquanto entre com seu e-mail.'})
 function read(name){
  for(const prefix of ['','NEXT_PUBLIC_','VITE_','PUBLIC_']){
   const value=process.env[prefix+name]?.trim()
   if(value)return value.replace(/^(['"])(.*)\1$/, '$2').trim()
  }
  return ''
 }
 const url=read('SUPABASE_URL').replace(/\/+$/,'')
 const key=read('SUPABASE_PUBLISHABLE_KEY')
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!key.startsWith('sb_publishable_'))return res.status(503).json({message:'Confira a configuração do Supabase.'})
 try{
  const upstream=await fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',redirect:'error',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(10000)})
  if(!upstream.ok)return res.status(upstream.status).json({message:upstream.status===429?'Aguarde antes de tentar novamente.':'Não foi possível entrar. Confira o usuário e a senha.'})
  return res.status(200).json(await upstream.json())
 }catch{return res.status(502).json({message:'Falha na conexão com o Supabase.'})}
}
