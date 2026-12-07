// جولة v4: توسعة المحتوى — 12 شعوراً جديداً (حوض 3 مقاطع لكل شعور زي الموجود)
// + 6 مواقف حياة جديدة (مقطع رئيسي + آية أعمق مفردة).
// كل النصوص من alquran.cloud وقت البناء (quran-uthmani + ar.muyassar + ar.alafasy) — لا نص من الذاكرة.
// قاعدة صارمة: مفيش مقطع رئيسي بيتكرر بين حزمتين (اتفحصت ضد كل مقاطع v2/v3 قبل الاختيار).
import { readFileSync, writeFileSync } from 'node:fs'
import { buildPassage } from './fetch-passages.mjs'

// أحواض المشاعر الجديدة: [رئيسي، :deep (آيته المحورية = deepRef)، :3]
export const NEW_FEELING_PASSAGES = {
  // محبط — الصبر وعدم الحزن + جزاء المجاهدة + النهي عن الفشل مع الصبر
  'frustrated':        { surah: 16, from: 127, to: 127, themeRef: '16:127' },
  'frustrated:deep':   { surah: 29, from: 69,  to: 69,  themeRef: '29:69' },
  'frustrated:3':      { surah: 8,  from: 46,  to: 46,  themeRef: '8:46' },
  // فتور — لين القلوب للذكر + ازدياد الإيمان بتلاوة الآيات + إقامة الصلاة للذكر
  'futoor':            { surah: 39, from: 23,  to: 23,  themeRef: '39:23' },
  'futoor:deep':       { surah: 8,  from: 2,   to: 2,   themeRef: '8:2' },
  'futoor:3':          { surah: 20, from: 14,  to: 14,  themeRef: '20:14' },
  // كسلان ومأجل — العصر + لا تقل لشيء إني فاعل ذلك غداً + المسارعة للخيرات
  'lazy':              { surah: 103, from: 1,  to: 3,   themeRef: '103:2' },
  'lazy:deep':         { surah: 18, from: 23,  to: 24,  themeRef: '18:24' },
  'lazy:3':            { surah: 2,  from: 148, to: 148, themeRef: '2:148' },
  // بقارن نفسي بغيري — لا تمدن عينيك + تقسيم المعيشة + الكرامة بالتقوى
  'comparing':         { surah: 20, from: 131, to: 131, themeRef: '20:131' },
  'comparing:deep':    { surah: 43, from: 32,  to: 32,  themeRef: '43:32' },
  'comparing:3':       { surah: 49, from: 13,  to: 13,  themeRef: '49:13' },
  // خايف على أهلي وعيالي — وليخش الذين لو تركوا ذرية ضعافاً خافوا عليهم + دعاء إبراهيم للذرية + التوكل
  'familyfear':        { surah: 4,  from: 9,   to: 9,   themeRef: '4:9' },
  'familyfear:deep':   { surah: 14, from: 40,  to: 41,  themeRef: '14:40' },
  'familyfear:3':      { surah: 3,  from: 160, to: 160, themeRef: '3:160' },
  // مضغوط من أهلي — وصية الوالدين + الإحسان رغم الضغط + وصية لقمان
  'familypressure':       { surah: 31, from: 14, to: 15, themeRef: '31:14' },
  'familypressure:deep':  { surah: 17, from: 23, to: 24, themeRef: '17:24' },
  'familypressure:3':     { surah: 46, from: 15, to: 15, themeRef: '46:15' },
  // عليا ديون — إنظار المعسر + الصدقة بقضاء الدين + الاعتدال في الإنفاق
  'debt':              { surah: 2,  from: 280, to: 280, themeRef: '2:280' },
  'debt:deep':         { surah: 9,  from: 60,  to: 60,  themeRef: '9:60' },
  'debt:3':            { surah: 25, from: 67,  to: 67,  themeRef: '25:67' },
  // مغترب — من يهاجر في سبيل الله + يا عبادي الذين آمنوا إن أرضي واسعة + الإياب للوطن
  'expat':             { surah: 4,  from: 100, to: 100, themeRef: '4:100' },
  'expat:deep':        { surah: 29, from: 56,  to: 56,  themeRef: '29:56' },
  'expat:3':           { surah: 28, from: 85,  to: 85,  themeRef: '28:85' },
  // زهقان وفراغ — اذكر ربك في نفسك + قل إن صلاتي ونسكي + مجالسة الصابرين
  'bored':             { surah: 7,  from: 205, to: 205, themeRef: '7:205' },
  'bored:deep':        { surah: 6,  from: 162, to: 162, themeRef: '6:162' },
  'bored:3':           { surah: 18, from: 28,  to: 28,  themeRef: '18:28' },
  // مش قادر أسامح — وليعفوا وليصفحوا + الصفح الجميل + خذ العفو
  'unforgiving':       { surah: 24, from: 22,  to: 22,  themeRef: '24:22' },
  'unforgiving:deep':  { surah: 15, from: 85,  to: 85,  themeRef: '15:85' },
  'unforgiving:3':     { surah: 7,  from: 199, to: 199, themeRef: '7:199' },
  // متردد في قرار — فإذا عزمت فتوكل + عسى أن تكرهوا شيئاً + أمرهم شورى
  'indecisive':        { surah: 3,  from: 159, to: 159, themeRef: '3:159' },
  'indecisive:deep':   { surah: 2,  from: 216, to: 216, themeRef: '2:216' },
  'indecisive:3':      { surah: 42, from: 38,  to: 38,  themeRef: '42:38' },
  // وحشني حد — يعقوب وبياض العينين من الحزن + فرج الله قلب أم موسى + الشم عند القميص
  'missing':           { surah: 12, from: 84,  to: 84,  themeRef: '12:84' },
  'missing:deep':      { surah: 28, from: 10,  to: 10,  themeRef: '28:10' },
  'missing:3':         { surah: 12, from: 94,  to: 94,  themeRef: '12:94' },
}

// مقاطع مواقف الحياة الجديدة (رئيسية)
export const NEW_SITUATION_PASSAGES = {
  'sit:medical':   { surah: 17, from: 82,  to: 82,  themeRef: '17:82' },  // وننزل من القرآن ما هو شفاء ورحمة
  'sit:interview': { surah: 28, from: 24,  to: 24,  themeRef: '28:24' },  // رب إني لما أنزلت إلي من خير فقير
  'sit:jobloss':   { surah: 29, from: 60,  to: 60,  themeRef: '29:60' },  // وكأين من دابة لا تحمل رزقها الله يرزقها
  'sit:breakup':   { surah: 20, from: 130, to: 130, themeRef: '20:130' }, // فاصبر على ما يقولون وسبح بحمد ربك
  'sit:pregnancy': { surah: 19, from: 24,  to: 26,  themeRef: '19:26' },  // فلا تحزني وقري عيناً
  'sit:quarrel':   { surah: 49, from: 10,  to: 10,  themeRef: '49:10' },  // إنما المؤمنون إخوة فأصلحوا بين أخويكم
}

// آيات أعمق مفردة جديدة (بتدخل خريطة verses): أعمق المشاعر + أعمق المواقف الجديدة
// (أعمق medical = 2:186، وinterview = 65:3، وjobloss = 94:6 — موجودة أصلاً في البيانات)
export const NEW_SINGLES = [
  '29:69', '8:2', '18:24', '43:32', '14:40', '17:24', '9:60', '29:56',
  '6:162', '15:85', '2:216', '28:10',
  '4:130', '3:36', '8:1',
]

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
const ALL = { ...NEW_FEELING_PASSAGES, ...NEW_SITUATION_PASSAGES }
for (const [key, spec] of Object.entries(ALL)) {
  if (data.passages[key]) { console.log(`${key}: موجود أصلاً — تخطي`); continue }
  const p = await buildPassage(key, spec)
  data.passages[key] = p
  console.log(`${key}: ${p.surahName} ${p.from}-${p.to} | ${p.ayat.length} ayat | ${p.seconds}s`)
}
for (const ref of NEW_SINGLES) {
  if (!data.verses[ref]) {
    data.verses[ref] = await buildVerse(ref)
    console.log(`verse ${ref} fetched`)
  }
}
data.version = 4
writeFileSync(file, JSON.stringify(data, null, 1))
console.log('verses.json v4 written:', Object.keys(data.verses).length, 'verses,', Object.keys(data.passages).length, 'passages')
