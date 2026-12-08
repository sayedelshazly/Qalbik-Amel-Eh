// ============================================================
// تحميل بيانات الموقع لسكربتات البناء (prerender + صور المشاركة)
// ------------------------------------------------------------
// feelings.js بيستورد JSON، وNode بيحتاج import attributes، فبنستبدل
// سطري الاستيراد بقراءة مباشرة من الملفات ونستورد نسخة مؤقتة.
// صفر تكرار للبيانات: نفس اللي التطبيق بيستخدمه.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { pathToFileURL } from 'node:url'

export const ROOT = process.cwd()
export const SRC = path.join(ROOT, 'src')
export const DIST = path.join(ROOT, 'dist')
export const SITE = 'https://qalbik-amel-eh.vercel.app'

export async function loadSiteData() {
  const feelingsPath = path.join(SRC, 'data', 'feelings.js')
  const versesPath = path.join(SRC, 'data', 'verses.json')
  const durationsPath = path.join(SRC, 'data', 'durations.json')
  let code = fs.readFileSync(feelingsPath, 'utf8')
  code = code.replace(
    /import verses from '\.\/verses\.json'/,
    `const verses = JSON.parse(require$fs.readFileSync(${JSON.stringify(versesPath)}, 'utf8'))`
  ).replace(
    /import reciterDurations from '\.\/durations\.json'/,
    `const reciterDurations = JSON.parse(require$fs.readFileSync(${JSON.stringify(durationsPath)}, 'utf8'))`
  )
  code = `import * as require$fs from 'node:fs'\n` + code
  const tmp = path.join(os.tmpdir(), `qalbik-feelings-${process.pid}.mjs`)
  fs.writeFileSync(tmp, code)
  const mod = await import(pathToFileURL(tmp).href)
  fs.unlinkSync(tmp)
  const verses = JSON.parse(fs.readFileSync(versesPath, 'utf8'))
  return { mod, verses }
}

export const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
export const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d])

export function surahSlug(name, num) {
  const en = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `${num}${en ? '-' + en : ''}`
}

// كل السور اللي الموقع بيستخدم آياتها، بنفس منطق prerender
export function surahEntries(mod, verses) {
  const { FEELINGS, SITUATIONS } = mod
  const bySurah = new Map()
  const addAyah = (surah, surahName, surahEnglish, ayah, where) => {
    if (!bySurah.has(surah)) bySurah.set(surah, { surah, surahName, surahEnglish, ayat: new Map() })
    const s = bySurah.get(surah)
    if (!s.ayat.has(ayah.ref)) s.ayat.set(ayah.ref, { ...ayah, uses: [] })
    if (where && !s.ayat.get(ayah.ref).uses.includes(where)) s.ayat.get(ayah.ref).uses.push(where)
  }
  for (const [key, p] of Object.entries(verses.passages)) {
    const label = key.startsWith('sit:')
      ? (SITUATIONS.find((s) => `sit:${s.id}` === key)?.label || null)
      : (FEELINGS.find((f) => f.id === key || (f.pool || []).includes(key))?.label || null)
    for (const a of p.ayat) addAyah(p.surah, p.surahName, p.surahEnglish, a, label)
  }
  for (const [ref, v] of Object.entries(verses.verses)) {
    const label = FEELINGS.find((f) => f.deepRef === ref)?.label || null
    addAyah(Number(ref.split(':')[0]), v.surahName, v.surahEnglish, v, label)
  }
  return [...bySurah.values()].sort((a, b) => a.surah - b.surah)
}
