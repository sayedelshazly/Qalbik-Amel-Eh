// جولة v3: (1) أحواض مقاطع المشاعر — تحويل «الأعمق» لمقاطع + مقطع ثالث جديد لكل شعور
// (2) مقاطع «مواقف الحياة» الثمانية + آياتها الأعمق المفردة.
// كل النصوص من alquran.cloud وقت البناء (quran-uthmani + ar.muyassar + ar.alafasy) — لا نص من الذاكرة.
import { readFileSync, writeFileSync } from 'node:fs'
import { buildPassage } from './fetch-passages.mjs'

// أعمق كل شعور كمقطع (آية واحدة بصيغة مقطع عشان تدخل الحوض)
export const DEEP_AS_PASSAGE = {
  'anxious:deep':  { surah: 2,  from: 153, to: 153, themeRef: '2:153' },
  'afraid:deep':   { surah: 9,  from: 51,  to: 51,  themeRef: '9:51' },
  'sad:deep':      { surah: 94, from: 6,   to: 6,   themeRef: '94:6' },
  'lonely:deep':   { surah: 2,  from: 186, to: 186, themeRef: '2:186' },
  'lost:deep':     { surah: 93, from: 7,   to: 7,   themeRef: '93:7' },
  'guilty:deep':   { surah: 4,  from: 110, to: 110, themeRef: '4:110' },
  'angry:deep':    { surah: 42, from: 37,  to: 37,  themeRef: '42:37' },
  'rizq:deep':     { surah: 11, from: 6,   to: 6,   themeRef: '11:6' },
  'broken:deep':   { surah: 40, from: 44,  to: 44,  themeRef: '40:44' },
  'repent:deep':   { surah: 25, from: 70,  to: 70,  themeRef: '25:70' },
  'grateful:deep': { surah: 2,  from: 152, to: 152, themeRef: '2:152' },
}

// المقطع الثالث الجديد لكل شعور — متتالٍ، مريح النبرة فقط، وموثّق في README
export const THIRD_PASSAGES = {
  'anxious:3':  { surah: 48, from: 4,   to: 4,   themeRef: '48:4' },   // أنزل السكينة في قلوب المؤمنين
  'afraid:3':   { surah: 9,  from: 40,  to: 40,  themeRef: '9:40' },   // لا تحزن إن الله معنا
  'sad:3':      { surah: 3,  from: 139, to: 140, themeRef: '3:139' },  // ولا تهنوا ولا تحزنوا وأنتم الأعلون
  'lonely:3':   { surah: 57, from: 4,   to: 4,   themeRef: '57:4' },   // وهو معكم أينما كنتم
  'lost:3':     { surah: 10, from: 57,  to: 58,  themeRef: '10:57' },  // شفاء لما في الصدور وهدى ورحمة
  'tired:3':    { surah: 28, from: 73,  to: 73,  themeRef: '28:73' },  // جعل لكم الليل والنهار لتسكنوا فيه
  'guilty:3':   { surah: 11, from: 114, to: 115, themeRef: '11:114' }, // إن الحسنات يذهبن السيئات + واصبر
  'angry:3':    { surah: 41, from: 34,  to: 35,  themeRef: '41:34' },  // ادفع بالتي هي أحسن
  'rizq:3':     { surah: 51, from: 56,  to: 58,  themeRef: '51:58' },  // إن الله هو الرزاق ذو القوة المتين
  'broken:3':   { surah: 12, from: 90,  to: 90,  themeRef: '12:90' },  // من يتق ويصبر فإن الله لا يضيع أجر المحسنين
  'repent:3':   { surah: 11, from: 3,   to: 3,   themeRef: '11:3' },   // استغفروا ربكم ثم توبوا إليه يمتعكم متاعاً حسناً
  'grateful:3': { surah: 27, from: 40,  to: 40,  themeRef: '27:40' },  // هذا من فضل ربي ليبلوني أأشكر أم أكفر
}

// مقاطع مواقف الحياة الرئيسية
export const SITUATION_PASSAGES = {
  'sit:exam':    { surah: 20, from: 25,  to: 28,  themeRef: '20:25' },  // رب اشرح لي صدري ويسر لي أمري
  'sit:travel':  { surah: 43, from: 13,  to: 14,  themeRef: '43:13' },  // سبحان الذي سخر لنا هذا
  'sit:sick':    { surah: 26, from: 78,  to: 82,  themeRef: '26:80' },  // وإذا مرضت فهو يشفين
  'sit:newjob':  { surah: 12, from: 54,  to: 56,  themeRef: '12:55' },  // إني حفيظ عليم + التمكين
  // ملحوظة: مقترح 2:153–157 لـ«مستني نتيجة» اتجنّبناه لأن 2:153 جوه حوض «قلقان» — البديل 2:214 وخاتمتها «ألا إن نصر الله قريب»
  'sit:waiting': { surah: 2,  from: 214, to: 214, themeRef: '2:214' },
  'sit:wedding': { surah: 30, from: 21,  to: 22,  themeRef: '30:21' },  // لتسكنوا إليها وجعل بينكم مودة ورحمة
  'sit:grief':   { surah: 2,  from: 155, to: 157, themeRef: '2:156' },  // إنا لله وإنا إليه راجعون
  'sit:newborn': { surah: 42, from: 49,  to: 50,  themeRef: '42:49' },  // يهب لمن يشاء إناثاً ويهب لمن يشاء الذكور
}

// آيات أعمق مفردة للمواقف (بتدخل خريطة verses)
export const SITUATION_SINGLES = ['20:114', '11:41', '21:83', '28:26', '11:49', '7:189', '29:57', '3:38']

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

async function buildVerse(ref) {
  const [s, n] = ref.split(':').map(Number)
  const [uth, taf, aud] = await Promise.all([
    surahEdition(s, 'quran-uthmani'), surahEdition(s, 'ar.muyassar'), surahEdition(s, 'ar.alafasy'),
  ])
  const t = uth.ayahs[n - 1], f = taf.ayahs[n - 1], a = aud.ayahs[n - 1]
  if (!t || !f || !a) throw new Error(`missing verse ${ref}`)
  return { ref, surahName: uth.name, surahEnglish: uth.englishName, ayah: n, text: t.text, tafsir: f.text, audio: a.audio }
}

const file = new URL('../src/data/verses.json', import.meta.url)
const data = JSON.parse(readFileSync(file, 'utf8'))
const ALL = { ...DEEP_AS_PASSAGE, ...THIRD_PASSAGES, ...SITUATION_PASSAGES }
for (const [key, spec] of Object.entries(ALL)) {
  const p = await buildPassage(key, spec)
  data.passages[key] = p
  console.log(`${key}: ${p.surahName} ${p.from}-${p.to} | ${p.ayat.length} ayat | ${p.seconds}s`)
}
for (const ref of SITUATION_SINGLES) {
  if (!data.verses[ref]) {
    data.verses[ref] = await buildVerse(ref)
    console.log(`verse ${ref} fetched`)
  }
}
data.version = 3
writeFileSync(file, JSON.stringify(data, null, 1))
console.log('verses.json v3 written:', Object.keys(data.verses).length, 'verses,', Object.keys(data.passages).length, 'passages')
