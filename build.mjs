import {writeFileSync} from 'node:fs'
const url=(process.env.SUPABASE_URL||'').trim().replace(/\/+$/,'')
const key=(process.env.SUPABASE_PUBLISHABLE_KEY||'').trim()
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!key.startsWith('sb_publishable_'))throw Error('Confira SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY na Vercel')
writeFileSync('public/config.js','window.config='+JSON.stringify({url,key}))
