import {writeFileSync} from 'node:fs'
function read(name) {
  for (const prefix of ['', 'NEXT_PUBLIC_', 'VITE_', 'PUBLIC_']) {
    const value = process.env[prefix + name]?.trim()
    if (value) return value.replace(/^(['"])(.*)\1$/, '$2').trim()
  }
  return ''
}
const url = read('SUPABASE_URL').replace(/\/+$/, '')
const key = read('SUPABASE_PUBLISHABLE_KEY')
const errors = []
if (!url) errors.push('SUPABASE_URL ausente. Confira o ambiente deste deploy na Vercel.')
else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) errors.push('SUPABASE_URL inválida. Use apenas https://SEU-PROJETO.supabase.co')
if (!key) errors.push('SUPABASE_PUBLISHABLE_KEY ausente. Confira o ambiente deste deploy na Vercel.')
else if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) errors.push('SUPABASE_PUBLISHABLE_KEY inválida. Copie a Publishable key completa iniciada por sb_publishable_.')
if (errors.length) throw new Error(errors.join('\n'))
writeFileSync('public/config.js','window.config='+JSON.stringify({url,key}))
