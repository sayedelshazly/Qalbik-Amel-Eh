// ===== مزامنة دفترك وآياتك بين أجهزتك =====
// الفكرة: مفيش حسابات ومفيش إيميلات. انت بتختار «كود سري» بنفسك على كل جهاز،
// والكود ده هو اللي بيفتح بياناتك: منه بنطلع مفتاح تشفير (PBKDF2) وبنشفّر الحاجة
// قبل ما تطلع من الجهاز. السيرفر بيشيل نص مشفّر بس، ومحدش يقدر يقراه غير اللي معاه الكود.
// لو مفيش إعداد (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY) المزامنة بتتقفل بأدب
// والموقع بيفضل شغال على الجهاز لوحده زي ما هو.

const URL_BASE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY || ''
const TABLE = 'qalbik_sync'
const SYNC_KEY = 'qalbik.sync'

export const syncConfigured = Boolean(URL_BASE && ANON)

export const loadSyncMeta = () => {
  try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || null } catch { return null }
}
export const saveSyncMeta = (meta) => {
  try { localStorage.setItem(SYNC_KEY, JSON.stringify(meta)) } catch {}
}
export const clearSyncMeta = () => {
  try { localStorage.removeItem(SYNC_KEY) } catch {}
}

const enc = new TextEncoder()
const dec = new TextDecoder()

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0))
const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')

const subtle = () => {
  const s = globalThis.crypto?.subtle
  if (!s) throw new Error('المتصفح ده مش بيدعم التشفير — افتح الموقع على https أو localhost')
  return s
}

// كود المستخدم → (spaceId عام + مفتاح تشفير). نفس الكود + نفس الملح = نفس النتيجة على أي جهاز.
const deriveKey = async (code, saltB64) => {
  const base = await subtle().importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey'])
  return subtle().deriveKey(
    { name: 'PBKDF2', salt: unb64(saltB64), iterations: 150000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

const spaceIdFor = async (code, saltB64) => {
  const digest = await subtle().digest('SHA-256', enc.encode(`${saltB64}:${code}`))
  return hex(digest).slice(0, 32)
}

// الملح ثابت مشتق من الكود نفسه — كده نفس الكود على أي جهاز بيفتح نفس المساحة
// من غير ما تنقل أي حاجة غير الكود. التشفير نفسه PBKDF2 بـ150 ألف لفة قبل المفتاح.
const saltFor = async (code) => {
  const digest = await subtle().digest('SHA-256', enc.encode(`qalbik-sync-v1:${code}`))
  return b64(new Uint8Array(digest).slice(0, 16))
}

// ربط الجهاز بكود: بيشتغل أول مرة وعلى أي جهاز تاني بنفس الشكل
export const connectWithCode = async (code) => {
  const salt = await saltFor(code)
  const spaceId = await spaceIdFor(code, salt)
  return { code, salt, spaceId, lastSync: null }
}

const encrypt = async (key, obj) => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))
  const merged = new Uint8Array(iv.byteLength + ct.byteLength)
  merged.set(iv, 0); merged.set(new Uint8Array(ct), iv.byteLength)
  return b64(merged.buffer)
}

const decrypt = async (key, payloadB64) => {
  const all = unb64(payloadB64)
  const iv = all.slice(0, 12)
  const ct = all.slice(12)
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv }, key, ct)
  return JSON.parse(dec.decode(plain))
}

const headers = () => ({
  apikey: ANON,
  Authorization: `Bearer ${ANON}`,
  'Content-Type': 'application/json',
})

export const pushState = async (meta, state) => {
  const key = await deriveKey(meta.code, meta.salt)
  const payload = await encrypt(key, { ...state, pushedAt: new Date().toISOString() })
  const res = await fetch(`${URL_BASE}/rest/v1/${TABLE}?on_conflict=space_id`, {
    method: 'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ space_id: meta.spaceId, payload, updated_at: new Date().toISOString() }]),
  })
  if (!res.ok) throw new Error(`فشل الرفع (${res.status})`)
}

export const pullState = async (meta) => {
  const res = await fetch(`${URL_BASE}/rest/v1/${TABLE}?space_id=eq.${meta.spaceId}&select=payload,updated_at`, { headers: headers() })
  if (!res.ok) throw new Error(`فشل التنزيل (${res.status})`)
  const rows = await res.json()
  if (!rows.length) return null
  const key = await deriveKey(meta.code, meta.salt)
  return { state: await decrypt(key, rows[0].payload), updatedAt: rows[0].updated_at }
}

// الدمج: الاتحاد بالمعرّف. مفيش حاجة بتتمسح من أي جهاز بالغلط، والأحدث الأول.
const entryId = (e) => String(e.id)
const savedId = (s) => (s.kind === 'passage' ? `p:${s.key}` : `v:${s.ref}`)

const unionById = (a = [], b = [], idOf, cap = 500) => {
  const map = new Map()
  ;[...a, ...b].forEach((item) => {
    if (!item) return
    const id = idOf(item)
    const prev = map.get(id)
    if (!prev) { map.set(id, item); return }
    // لو نفس العنصر في النسختين، بناخد الأحدث تاريخ (أو الأول لو مفيش تاريخ)
    const t1 = Date.parse(prev.date || 0) || 0
    const t2 = Date.parse(item.date || 0) || 0
    if (t2 > t1) map.set(id, item)
  })
  const out = Array.from(map.values())
  out.sort((x, y) => (Date.parse(y.date || 0) || 0) - (Date.parse(x.date || 0) || 0))
  return out.slice(0, cap)
}

export const mergeStates = (local, remote) => {
  const r = remote || {}
  return {
    diary: unionById(local.diary, r.diary, entryId),
    saved: unionById(local.saved, r.saved, savedId),
  }
}

// ===== نسخة احتياطية بملف — بتشتغل من غير أي سيرفر =====
export const downloadBackup = (state) => {
  const body = JSON.stringify({ app: 'qalbik', version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)
  const blob = new Blob([body], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  const d = new Date()
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  a.download = `qalbik-backup-${stamp}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

export const readBackupFile = (file) => new Promise((resolve, reject) => {
  const fr = new FileReader()
  fr.onerror = () => reject(new Error('مش قادر أقرا الملف'))
  fr.onload = () => {
    try {
      const data = JSON.parse(String(fr.result))
      if (!data || data.app !== 'qalbik') throw new Error('الملف ده مش نسخة من قلبك')
      resolve({ diary: Array.isArray(data.diary) ? data.diary : [], saved: Array.isArray(data.saved) ? data.saved : [] })
    } catch (e) { reject(e) }
  }
  fr.readAsText(file)
})
