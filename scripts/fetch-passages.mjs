// يجلب نصوص المقاطع (آيات متتالية) من alquran.cloud وقت البناء:
// quran-uthmani للنص العثماني + ar.muyassar للمعنى + ar.alafasy للتلاوة — ويقيس مدة كل آية بـ ffprobe.
// الناتج بيندمج في src/data/verses.json بصيغة v2: { verses: {...}, passages: {...} }
import { readFileSync, writeFileSync } from 'node:fs'

// المقاطع المختارة لكل شعور (الآية المحورية جوه المقطع) — repent يُحسم بعد قياس المدد
export const PASSAGES = {
  anxious:  { surah: 13, from: 28, to: 29, themeRef: '13:28' },
  afraid:   { surah: 3,  from: 173, to: 175, themeRef: '3:173' },
  sad:      { surah: 93, from: 1,  to: 11, themeRef: '93:3' },
  lonely:   { surah: 50, from: 16, to: 18, themeRef: '50:16' },
  lost:     { surah: 1,  from: 1,  to: 7,  themeRef: '1:6' },
  tired:    { surah: 94, from: 1,  to: 8,  themeRef: '94:5' },
  'tired:deep': { surah: 2, from: 285, to: 286, themeRef: '2:286' },
  guilty:   { surah: 39, from: 53, to: 54, themeRef: '39:53' },
  angry:    { surah: 3,  from: 133, to: 136, themeRef: '3:134' },
  rizq:     { surah: 65, from: 2,  to: 3,  themeRef: '65:3' },
  broken:   { surah: 12, from: 86, to: 87, themeRef: '12:86' },
  grateful: { surah: 14, from: 7,  to: 8,  themeRef: '14:7' },
  // التوبة: اتقاس المرشحان — التحريم 66:8 لوحدها 74 ثانية بـ ffprobe (آية طويلة ومريحة النبرة)
  // فاختيرت مقطعاً رئيسياً، والفرقان 25:70 فضلت هي الآية الأعمق زي ما هي.
  repent:   { surah: 66, from: 8, to: 8, themeRef: '66:8' },
}

const API = 'https://api.alquran.cloud/v1/surah'
const cache = {}
async function surahEdition(surah, edition) {
  const k = `${surah}:${edition}`
  if (!cache[k]) {
    const r = await fetch(`${API}/${surah}/${edition}`)
    if (!r.ok) throw new Error(`fetch ${k} -> ${r.status}`)
    cache[k] = (await r.json()).data
  }
  return cache[k]
}

// مدة ملفات 128kbps CBR تُحسب من Content-Length (اتحقق منها مقابل ffprobe: خطأ ~1%)
async function duration(audioUrl) {
  // الـ CDN مش بيرجع Content-Length في HEAD — بناخد الحجم الكلي من Content-Range
  const r = await fetch(audioUrl, { headers: { Range: 'bytes=0-0' } })
  const total = parseInt((r.headers.get('content-range') || '').split('/')[1], 10)
  await r.arrayBuffer().catch(() => {})
  return Math.round((total * 8) / 128000)
}

export async function buildPassage(key, spec) {
  const [uth, taf, aud] = await Promise.all([
    surahEdition(spec.surah, 'quran-uthmani'),
    surahEdition(spec.surah, 'ar.muyassar'),
    surahEdition(spec.surah, 'ar.alafasy'),
  ])
  const ayat = []
  let total = 0
  for (let n = spec.from; n <= spec.to; n++) {
    const t = uth.ayahs[n - 1], f = taf.ayahs[n - 1], a = aud.ayahs[n - 1]
    if (!t || !f || !a) throw new Error(`${key}: missing ayah ${spec.surah}:${n}`)
    const secs = await duration(a.audio)
    total += secs
    ayat.push({ ref: `${spec.surah}:${n}`, ayah: n, text: t.text, tafsir: f.text, audio: a.audio, seconds: secs })
  }
  return {
    key, surah: spec.surah, surahName: uth.name, surahEnglish: uth.englishName,
    from: spec.from, to: spec.to, themeRef: spec.themeRef, seconds: total, ayat,
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv[2]
  const keys = only ? [only] : Object.keys(PASSAGES)
  const built = {}
  for (const k of keys) {
    const p = await buildPassage(k, PASSAGES[k])
    built[k] = p
    console.log(`${k}: ${p.surahName} ${p.from}-${p.to} | ${p.ayat.length} ayat | ${p.seconds}s`)
  }
  if (!only) {
    const prev = JSON.parse(readFileSync(new URL('../src/data/verses.json', import.meta.url), 'utf8'))
    const singles = prev.verses || prev // v1 كان الآيات المفردة في الجذر نفسه
    writeFileSync(new URL('../src/data/verses.json', import.meta.url), JSON.stringify({ verses: singles, passages: built }, null, 1))
    console.log('verses.json v2 written:', Object.keys(singles).length, 'single verses,', Object.keys(built).length, 'passages')
  }
}
