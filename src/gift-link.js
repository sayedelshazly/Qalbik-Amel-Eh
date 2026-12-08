// ===== لينك الهدية =====
// تلات صيغ، والقارئ بيفهم التلاتة عشان أي لينك اتبعت قبل كده يفضل شغال:
//   v1  ?g=<base64url(JSON)>                        — القديمة، JSON كامل باسم الحقول
//   v2  ?g=z1<base64url(deflate-raw(binary))>       — جديدة، أرقام بدل أسماء + ضغط
//       ?g=z0<base64url(binary)>                    — لو المتصفح مش بيدعم الضغط
//   v3  /g/<id>                                     — الهدية متخزّنة على Supabase (لما المفاتيح موجودة)
//
// ترتيب الجدول ده ثابت للأبد: أول بايت في v2 هو رقم الحزمة هنا.
// لو زوّدت حزمة جديدة زوّدها في الآخر بس، ومتشيلش ولا تعيد ترتيب أي عنصر.
export const GIFT_PACK_IDS = [
  // 0..23 — مشاعر (FEELINGS)
  'anxious', 'afraid', 'sad', 'lonely', 'lost', 'tired', 'guilty', 'angry', 'rizq', 'broken', 'repent', 'grateful',
  'frustrated', 'futoor', 'lazy', 'comparing', 'familyfear', 'familypressure', 'debt', 'expat', 'bored', 'unforgiving', 'indecisive', 'missing',
  // 24..37 — مواقف (SITUATIONS)
  'exam', 'travel', 'sick', 'newjob', 'waiting', 'wedding', 'grief', 'newborn', 'medical', 'interview', 'jobloss', 'breakup', 'pregnancy', 'quarrel',
]
export const GIFT_FEELINGS_COUNT = 24

const toB64url = (bytes) => {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64url = (str) => {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
const putVarint = (out, n) => { while (n > 127) { out.push((n & 127) | 128); n >>= 7 } out.push(n) }
const readVarint = (u, i) => { let n = 0, sh = 0, b; do { b = u[i++]; n |= (b & 127) << sh; sh += 7 } while (b & 128); return [n, i] }

// {to, k, id, msg?, from?} → [رقم الحزمة, أعلام, نص بطول متغيّر...]
export const giftToBytes = (g) => {
  const idx = GIFT_PACK_IDS.indexOf(g && g.id)
  if (idx < 0) return null
  const out = [idx, (g.msg ? 1 : 0) | (g.from ? 2 : 0)]
  const enc = new TextEncoder()
  for (const s of [g.to, g.msg, g.from]) {
    if (s === undefined || s === null) continue
    const u = enc.encode(s)
    putVarint(out, u.length)
    for (const b of u) out.push(b)
  }
  return new Uint8Array(out)
}
export const giftFromBytes = (u) => {
  if (!u || u.length < 2) return null
  const idx = u[0], flags = u[1]
  const id = GIFT_PACK_IDS[idx]
  if (!id) return null
  const dec = new TextDecoder()
  let i = 2
  const next = () => { const [n, j] = readVarint(u, i); const s = dec.decode(u.subarray(j, j + n)); i = j + n; return s }
  try {
    const to = next()
    const msg = (flags & 1) ? next() : undefined
    const from = (flags & 2) ? next() : undefined
    return { to, k: idx < GIFT_FEELINGS_COUNT ? 'f' : 's', id, msg, from }
  } catch { return null }
}

const deflateRaw = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
const inflateRaw = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())

export const encodeGiftParam = async (gift) => {
  const raw = giftToBytes(gift)
  if (!raw) return null
  try {
    const z = await deflateRaw(raw)
    if (z.length < raw.length) return 'z1' + toB64url(z)
  } catch {}
  return 'z0' + toB64url(raw)
}

export const decodeGiftParam = async (g) => {
  if (!g) return null
  if (g[0] !== 'z') return JSON.parse(new TextDecoder().decode(fromB64url(g))) // v1
  const mode = g[1]
  const body = fromB64url(g.slice(2))
  const u8 = mode === '1' ? await inflateRaw(body) : body
  return giftFromBytes(u8)
}

export const giftPathId = () => {
  try {
    // آخر /g/<id> في المسار — عشان اللينك اللي اتكرر مرتين (/g/<a>/g/<b>) يفتح برضه
    const path = window.location.pathname.replace(/\/+$/, '')
    if (!/^(?:\/g\/[A-Za-z0-9]{4,12})+$/.test(path)) return null
    const m = path.match(/\/g\/([A-Za-z0-9]{4,12})$/)
    return m ? m[1] : null
  } catch { return null }
}

// أصل الموقع اللي بنبني عليه أي لينك هدية: الدومين + مسار النشر، من غير أي مسار صفحة.
// مش window.location.href — لأن اللي واقف على /g/<id> كان بياخد اللينك ده كله كأساس
// فيطلع لينك متكرر /g/<id>/g/<id> وبعدها 404.
export const siteBase = () => {
  let origin = ''
  try { origin = window.location.origin } catch {}
  if (!origin || origin === 'null') origin = 'https://qalbik-amel-eh.vercel.app'
  const base = String((import.meta.env && import.meta.env.BASE_URL) || '/').replace(/\/+$/, '')
  return origin + base
}

// ===== Supabase (اختياري): المفاتيح بتيجي من متغيرات Vercel وقت البناء، مش من الريبو =====
const SUPA_URL = String(import.meta.env?.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const SUPA_KEY = String(import.meta.env?.VITE_SUPABASE_ANON_KEY || '')
export const giftCloudReady = Boolean(SUPA_URL && SUPA_KEY)

const rpc = async (fn, body) => {
  const r = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`rpc ${fn} ${r.status}`)
  return r.json()
}
export const createGiftInCloud = async (gift) => {
  if (!giftCloudReady) return null
  try {
    const j = await rpc('qalbik_gift_create', { p: gift })
    return typeof j === 'string' ? j : (j && j.id) || null
  } catch { return null }
}
export const readGiftFromCloud = async (id) => {
  if (!giftCloudReady) return null
  try {
    const j = await rpc('qalbik_gift_get', { p_id: id })
    return j && j.to ? j : null
  } catch { return null }
}
