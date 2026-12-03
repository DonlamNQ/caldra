// Nettoyage ponctuel : supprime les anciens comptes MT5 de test de mt5_accounts,
// et les clés api_keys MT5-API devenues orphelines. Usage :
//   node scripts/clean-mt5.mjs            → LISTE seulement (dry-run)
//   node scripts/clean-mt5.mjs --apply    → supprime les logins ci-dessous
import { readFileSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

// Charge .env.local
for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
  const t = line.trim()
  if (!t || t.startsWith('#') || !t.includes('=')) continue
  const i = t.indexOf('=')
  const k = t.slice(0, i).trim()
  let v = t.slice(i + 1).trim()
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
  if (!(k in process.env)) process.env[k] = v
}

const KEEP = ['26513175']                     // compte actif (sécurité : jamais supprimé)
const APPLY = process.argv.includes('--apply')

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const { data: rows, error } = await db.from('mt5_accounts').select('user_id, mt5_login, mt5_server, status')
if (error) { console.error('Erreur lecture mt5_accounts:', error.message); process.exit(1) }

console.log('\n=== mt5_accounts (actuel) ===')
for (const r of rows) console.log(`  ${r.mt5_login}  ${r.mt5_server}  status=${r.status}  user=${r.user_id}`)

const targets = rows.filter(r => !KEEP.includes(String(r.mt5_login)))
console.log(`\n=== à supprimer (${targets.length}) ===`)
for (const r of targets) console.log(`  ${r.mt5_login}  ${r.mt5_server}`)

if (!APPLY) { console.log('\n(dry-run — relance avec --apply pour supprimer)'); process.exit(0) }

for (const r of targets) {
  const { error: e1 } = await db.from('mt5_accounts').delete().eq('user_id', r.user_id).eq('mt5_login', r.mt5_login)
  console.log(`  mt5_accounts ${r.mt5_login}:`, e1 ? 'ERREUR ' + e1.message : 'supprimé')
  // La clé MT5-API de cet utilisateur n'est supprimée que s'il n'a plus aucun compte MT5.
  const { data: left } = await db.from('mt5_accounts').select('user_id').eq('user_id', r.user_id)
  if (!left || left.length === 0) {
    const { error: e2 } = await db.from('api_keys').delete().eq('user_id', r.user_id).eq('label', 'MT5-API')
    console.log(`  api_keys MT5-API user ${r.user_id}:`, e2 ? 'ERREUR ' + e2.message : 'supprimée')
  }
}

const { data: after } = await db.from('mt5_accounts').select('mt5_login, mt5_server, status')
console.log('\n=== mt5_accounts (après) ===')
for (const r of after) console.log(`  ${r.mt5_login}  ${r.mt5_server}  status=${r.status}`)
console.log()
