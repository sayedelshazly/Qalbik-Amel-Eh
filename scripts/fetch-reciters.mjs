// جولة اختيار القارئ: التحقق من توفر ملفات 3 قرّاء جدد من alquran.cloud لكل آية مستخدمة في verses.json
// + حساب مدة كل آية لكل قارئ من حجم ملف الـ 128kbps CBR (نفس طريقة fetch-passages.mjs: Content-Range).
// الناتج: src/data/durations.json — { edition: { globalAyahNumber: seconds } } للقرّاء الجدد بس
// (العفاسي مدد آياته موجودة أصلاً جوه verses.json). وتقرير التوفر بيتبع على الشاشة وبيتحفظ في /tmp.
import { readFileSync, writeFileSync } from 'node:fs'

export const NEW_EDITIONS = {
  'ar.ahmedajamy': 'أحمد بن علي العجمي',
  'ar.hudhaify': 'علي بن عبدالرحمن الحذيفي',
  'ar.muhammadjibreel': 'محمد جبريل',
}
const CDN = 'https://cdn.islamic.network/quran/audio/128'
// معدل البت الفعلي لكل قارئ — اتحقق منه بـ ffprobe على عينات من ملفاته (الحجم × ٨ ÷ مدة ffprobe):
// المنشاوي (والعفاسي) 128kbps CBR، أما ماهر المعيقلي فملفاته على نفس مسار /128/
// بتيجي 64kbps فعلياً — من غير التصحيح ده كانت مدده هتطلع نص الحقيقي.
// مدد التلاتة الجداد اللي في durations.json اتقاست بـffprobe على ملفات الـCDN نفسها، مش بالحسبة دي؛
// لو هتعيد تشغيل السكربت راجع الـbitrate الفعلي لكل قارئ الأول.
const BITRATES = { 'ar.ahmedajamy': 128000, 'ar.hudhaify': 128000, 'ar.muhammadjibreel': 128000 }

const data = JSON.parse(readFileSync(new URL('../src/data/verses.json', import.meta.url), 'utf8'))
const nums = new Set()
const grab = (audio) => { const m = /\/(\d+)\.mp3$/.exec(audio || ''); if (m) nums.add(+m[1]) }
for (const p of Object.values(data.passages)) for (const a of p.ayat) grab(a.audio)
for (const v of Object.values(data.verses)) grab(v.audio)
const ALL = [...nums].sort((a, b) => a - b)
console.log(`unique global ayah numbers used: ${ALL.length}`)

async function probe(edition, n) {
  const url = `${CDN}/${edition}/${n}.mp3`
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=0-0' } })
      const total = parseInt((r.headers.get('content-range') || '').split('/')[1], 10)
      await r.arrayBuffer().catch(() => {})
      if ((r.status === 200 || r.status === 206) && total > 1000) {
        return { ok: true, seconds: Math.round((total * 8) / (BITRATES[edition] || 128000)) }
      }
    } catch {}
  }
  return { ok: false }
}

async function runPool(items, size, fn) {
  const out = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]) }
  }))
  return out
}

const durations = {}
const report = {}
for (const edition of Object.keys(NEW_EDITIONS)) {
  const results = await runPool(ALL, 14, async (n) => ({ n, ...(await probe(edition, n)) }))
  const missing = results.filter(r => !r.ok).map(r => r.n)
  durations[edition] = {}
  for (const r of results) if (r.ok) durations[edition][r.n] = r.seconds
  report[edition] = { found: results.length - missing.length, missing: missing.length, missingNums: missing }
  console.log(`${edition} (${NEW_EDITIONS[edition]}): found ${report[edition].found}/${ALL.length}, missing ${missing.length}${missing.length ? ' -> ' + missing.join(',') : ''}`)
}

writeFileSync(new URL('../src/data/durations.json', import.meta.url), JSON.stringify(durations))
writeFileSync('/tmp/reciter-report.json', JSON.stringify({ totalAyahs: ALL.length, report }, null, 1))
console.log('durations.json written')
