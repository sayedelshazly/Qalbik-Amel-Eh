// ============================================================
// صفحات حقيقية لمحركات البحث — بتتولد وقت البناء (prerender)
// ------------------------------------------------------------
// ليه كده؟ الموقع SPA بالكامل (React + Vite) — يعني الزائر بياخد HTML فاضي
// والجافاسكريبت هو اللي بيرسم. محرك البحث اللي مش بيشغّل JS مش هيلاقي حاجة.
// بدل ما نضيف مكتبة SSG أو نحوّل التطبيق لراوتر، بنولّد بعد `vite build` صفحات
// HTML ثابتة من نفس بيانات الموقع (verses.json + feelings.js):
//   /feelings/<id>   صفحة لكل شعور
//   /surahs/<رقم-اسم> صفحة لكل سورة مستخدمة
//   /feelings/ و /surahs/ فهارس داخلية للربط
//   sitemap.xml + robots.txt
// كل صفحة فيها النص القرآني والتفسير والحديث والدعاء وروابط داخلية، وبزرار
// بيفتح نفس الحزمة جوه التطبيق (?f=id). التطبيق نفسه ما اتغيرش ولا سطره.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { loadSiteData, surahEntries as surahEntriesOf, surahSlug, toAr, DIST, SITE } from './site-data.mjs'

const ROOT = process.cwd()
const OG_HOME = `${SITE}/og/home.png`

// هوية الناشر — بتتكرر في البيانات المنظمة لكل صفحة
const PUBLISHER = {
  '@type': 'Organization',
  name: 'قلبك عامل ايه؟',
  url: SITE,
  logo: { '@type': 'ImageObject', url: `${SITE}/icons/icon-512.png` },
}
const crumbs = (...items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
})

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')

// ---------- 1. البيانات ----------
// التحميل المشترك في scripts/site-data.mjs (نفس اللي سكربت صور المشاركة بيستخدمه)

// ---------- 2. الخطوط: نربط نفس ملفات البناء بمسمّياتها ----------
function fontFaces() {
  const assetsDir = path.join(DIST, 'assets')
  const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : []
  const pick = (needle, weights) => {
    const out = []
    for (const w of weights) {
      const f = files.find((x) => x.includes(needle) && x.includes(`-${w}-normal`) && x.endsWith('.woff2'))
      if (f) out.push({ w, file: f })
    }
    return out
  }
  const groups = [
    { family: 'Amiri Quran', needle: 'amiri-quran-arabic', weights: [400] },
    { family: 'El Messiri', needle: 'el-messiri-arabic', weights: [600, 700] },
    { family: 'IBM Plex Sans Arabic', needle: 'ibm-plex-sans-arabic-arabic', weights: [400, 500, 600] },
  ]
  let css = ''
  for (const g of groups) {
    for (const { w, file } of pick(g.needle, g.weights)) {
      css += `@font-face{font-family:'${g.family}';font-style:normal;font-weight:${w};font-display:swap;src:url('/assets/${file}') format('woff2')}\n`
    }
  }
  return css
}

const CSS = (faces) => `
${faces}
:root{--ink:#070E1B;--night:#0B1426;--night2:#101E38;--night3:#16263F;--gold:#C9A24B;--goldhi:#E9CE8C;--cream:#F5EFE0;--line:rgba(245,239,224,.12)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:radial-gradient(1200px 700px at 50% -10%,#16263F 0%,#0B1426 55%) no-repeat,#0B1426;color:var(--cream);font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;line-height:1.85}
a{color:var(--goldhi);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:760px;margin:0 auto;padding:0 20px 72px}
header.top{position:sticky;top:0;z-index:5;background:rgba(7,14,27,.86);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
header.top .in{max-width:760px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{font-family:'El Messiri',serif;font-weight:700;font-size:1.25rem;color:var(--gold);display:flex;align-items:center;gap:8px}
.brand span.dot{width:9px;height:9px;border-radius:50%;background:var(--gold);display:inline-block}
nav.mini{display:flex;gap:14px;font-size:.92rem;color:rgba(245,239,224,.72)}
nav.mini a{color:rgba(245,239,224,.72)}
.eyebrow{color:var(--gold);font-size:.95rem;margin:36px 0 6px;letter-spacing:0}
h1{font-family:'El Messiri',serif;font-size:clamp(1.9rem,5.4vw,2.6rem);line-height:1.4;margin:.2em 0 .3em}
h2{font-family:'El Messiri',serif;font-size:1.25rem;color:var(--gold);margin:2.2em 0 .6em}
.lede{color:rgba(245,239,224,.78);font-size:1.06rem;margin:0 0 22px}
.cta{display:inline-flex;align-items:center;gap:8px;background:var(--gold);color:#0B1426;font-weight:700;border-radius:999px;padding:14px 26px;margin:6px 0 8px}
.cta:hover{text-decoration:none;filter:brightness(1.06)}
.card{border:1px solid var(--line);border-radius:22px;padding:20px 18px;background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.015));margin:18px 0}
.ayah{font-family:'Amiri Quran',serif;font-size:1.55rem;line-height:2.15;color:var(--goldhi);margin:0 0 6px}
.ayah .bracket{color:var(--gold);font-size:1.15em;white-space:nowrap}
.tafsir{color:rgba(245,239,224,.86);margin:0 0 22px;font-size:1rem}
.src{color:rgba(245,239,224,.55);font-size:.85rem;margin:8px 0 0}
.hadith{font-family:'Amiri Quran',serif;font-size:1.25rem;line-height:2.05;margin:0}
.links{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0 0;padding:0;list-style:none}
.links a{display:inline-block;border:1px solid rgba(201,162,75,.4);border-radius:999px;padding:8px 16px;font-size:.95rem;color:var(--goldhi)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:16px 0 0;padding:0;list-style:none}
.grid a{display:block;border:1px solid var(--line);border-radius:16px;padding:12px 14px;color:var(--cream);font-weight:600}
footer{margin-top:44px;border-top:1px solid var(--line);padding-top:20px;color:rgba(245,239,224,.5);font-size:.86rem;line-height:2}
`

// ---------- 3. الميتا المشتركة ----------
// نفس البلوك بيتحقن في صفحات البناء وفي index.html الرئيسية، عشان كل
// صفحة تطلع بنفس الشكل في جوجل وفي كارت الواتساب/فيسبوك/تويتر.
function headTags({ title, description, url, image, imageAlt, type = 'article', robots = 'index,follow,max-image-preview:large', jsonLd }) {
  const img = image || OG_HOME
  const alt = imageAlt || title
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${url ? `<link rel="canonical" href="${url}">\n` : ''}<meta name="robots" content="${robots}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="قلبك عامل ايه؟">
<meta property="og:locale" content="ar_AR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${url ? `<meta property="og:url" content="${url}">\n` : ''}<meta property="og:image" content="${img}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${img}">
<meta name="twitter:image:alt" content="${esc(alt)}">
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ''}`
}

function page({ title, description, url, body, jsonLd, og, ogAlt, type = 'article' }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headTags({ title, description, url, image: og, imageAlt: ogAlt, type, jsonLd })}
<meta name="theme-color" content="#0B1426">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<style>${CSS_PLACEHOLDER}</style>
</head>
<body>
<header class="top"><div class="in">
  <a class="brand" href="/"><span class="dot"></span>قلبك عامل ايه؟</a>
  <nav class="mini"><a href="/feelings">المشاعر</a><a href="/surahs">السور</a></nav>
</div></header>
<div class="wrap">
${body}
<footer>
  <p>«قلبك عامل ايه؟» — نصوص القرآن بالرسم العثماني من المصحف الإلكتروني (alquran.cloud)، والتفسير من «التفسير الميسّر» لمجمع الملك فهد، والأحاديث بمصادرها ودرجاتها المكتوبة مع كل حديث. التلاوات بصوت مشاري راشد العفاسي وأحمد بن علي العجمي وعلي بن عبدالرحمن الحذيفي ومحمد جبريل ومحمد صديق المنشاوي وماهر المعيقلي.</p>
  <p><a href="/">افتح التطبيق</a> · <a href="/feelings">كل المشاعر</a> · <a href="/surahs">كل السور</a></p>
</footer>
</div>
</body>
</html>`
}

let CSS_PLACEHOLDER = ''

// ---------- 4. بناء الصفحات ----------
async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/index.html مش موجود — شغّل vite build الأول')
  }
  CSS_PLACEHOLDER = CSS(fontFaces())
  const { mod, verses } = await loadSiteData()
  const { FEELINGS, SITUATIONS, getPassage, getVerse } = mod

  const urls = []

  // --- فهرس المشاعر ---
  const feelingsList = FEELINGS.map((f) => `<li><a href="/feelings/${f.id}">${esc(f.label)}</a></li>`).join('')
  const idxFeelings = page({
    title: 'آيات لكل شعور — قلبك عامل ايه؟',
    description: 'اختار اللي حاسس بيه دلوقتي: قلق، خوف، حزن، وحدة، ذنب، غضب… ولكل شعور آيات قرآنية بمعانيها وحديث صحيح ودعاء.',
    url: `${SITE}/feelings`,
    og: `${SITE}/og/feelings.png`,
    ogAlt: 'آيات على قد كل شعور — قلبك عامل ايه؟',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'آيات لكل شعور',
      inLanguage: 'ar',
      url: `${SITE}/feelings`,
      isPartOf: { '@type': 'WebSite', name: 'قلبك عامل ايه؟', url: SITE },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: FEELINGS.length,
        itemListElement: FEELINGS.map((f, i) => ({ '@type': 'ListItem', position: i + 1, name: f.label, url: `${SITE}/feelings/${f.id}` })),
      },
    },
    body: `<p class="eyebrow">فهرس</p>
<h1>آيات على قد كل شعور</h1>
<p class="lede">كل شعور ليه صفحته: الآيات بالرسم العثماني، معانيها من التفسير الميسّر، حديث صحيح بمصدره، ودعاء مأثور. اختار اللي حاسس بيه واقرأ على مهلك.</p>
<ul class="grid">${feelingsList}</ul>
<p style="margin-top:28px"><a class="cta" href="/">افتح التطبيق وسمعها بصوتك</a></p>`,
  })
  writePage('feelings.html', idxFeelings)
  urls.push(`${SITE}/feelings`)

  // --- صفحة لكل شعور ---
  for (let i = 0; i < FEELINGS.length; i++) {
    const f = FEELINGS[i]
    const poolKeys = (f.pool || [f.passageKey]).filter(Boolean)
    const passages = poolKeys.map((k) => getPassage(k)).filter(Boolean)
    const main = passages[0] || getPassage(f.passageKey)
    if (!main) continue
    const deep = f.deepPassageKey ? getPassage(f.deepPassageKey) : null
    const deepVerse = !deep && f.deepRef ? getVerse(f.deepRef) : null

    const ayatHtml = main.ayat.map((a) => `<p class="ayah">${esc(a.text)} <span class="bracket">﴿${toAr(a.ayah)}﴾</span></p>
<p class="tafsir">${esc(a.tafsir)}</p>`).join('\n')

    const hadithHtml = f.hadith
      ? `<h2>وحديث نبوي يطمّنك</h2><div class="card"><p class="hadith">${esc(f.hadith.text)}</p><p class="src">${esc(f.hadith.source)}</p></div>`
      : ''

    const surahNums = [...new Set(passages.map((p) => p.surah))]
    const surahLinks = surahNums
      .map((n) => {
        const p = passages.find((x) => x.surah === n)
        return `<li><a href="/surahs/${surahSlug(p.surahEnglish, n)}">${esc(p.surahName)}</a></li>`
      }).join('')

    const others = [1, 2, 3].map((d) => FEELINGS[(i + d) % FEELINGS.length]).filter((x) => x && x.id !== f.id)
    const otherLinks = others.map((o) => `<li><a href="/feelings/${o.id}">${esc(o.label)}</a></li>`).join('')

    const refLabel = main.from === main.to
      ? `${main.surahName} · الآية ${toAr(main.from)}`
      : `${main.surahName} · الآيات ${toAr(main.from)} – ${toAr(main.to)}`

    const body = `<p class="eyebrow">آيات للسكينة</p>
<h1>للي حاسس إنه ${esc(f.label)}</h1>
<p class="lede">لو قلبك واخدك ناحية ${esc(f.label)}، الآيات دي بتقولك إن ربنا معاك وبيبصّرك. اقراها بالرسم العثماني، وبعدها معانيها ببساطة، ولو حبيت اسمعها بصوت قارئ افتحها في التطبيق.</p>
<p><a class="cta" href="/?f=${f.id}">اسمعها بصوت قارئ في «قلبك عامل ايه؟»</a></p>

<h2>${esc(refLabel)}</h2>
${ayatHtml}
<p class="src">المصدر: التفسير الميسّر — مجمع الملك فهد لطباعة المصحف الشريف</p>
${hadithHtml}
<h2>ادعِ بيها دلوقتي</h2>
<div class="card"><p class="hadith">${esc(f.dua?.text)}</p><p class="src">${esc(f.dua?.source)}</p></div>
<h2>خطوة صغيرة دلوقتي</h2>
<div class="card"><p style="margin:0">${esc(f.action)}</p></div>
${deep ? `<h2>وآيات أعمق لو لسه تقيل عليك</h2><p class="tafsir">${esc(deep.ayat.map((a) => a.text).join(' '))}</p><p class="src">${esc(deep.from === deep.to ? `${deep.surahName} · الآية ${toAr(deep.from)}` : `${deep.surahName} · الآيات ${toAr(deep.from)} – ${toAr(deep.to)}`)}</p>` : ''}
${deepVerse ? `<h2>وآية أعمق لو لسه تقيل عليك</h2><p class="ayah">${esc(deepVerse.text)} <span class="bracket">﴿${toAr(deepVerse.ayah)}﴾</span></p><p class="tafsir">${esc(deepVerse.tafsir)}</p>` : ''}
<h2>السور اللي فيها الآيات دي</h2>
<ul class="links">${surahLinks}</ul>
<h2>مشاعر قريبة من اللي انت فيه</h2>
<ul class="links">${otherLinks}</ul>
<p style="margin-top:26px"><a href="/feelings">كل المشاعر</a> · <a href="/">التطبيق</a></p>`

    const html = page({
      title: `للي حاسس إنه ${f.label} — آيات تطمّن القلب | قلبك عامل ايه؟`,
      description: `آيات للي حاسس إنه ${f.label} من ${main.surahName.replace(/^سُورَةُ\s*/, 'سورة ')} — النص بالرسم العثماني، ومعانيها من التفسير الميسّر، وحديث صحيح بمصدره، ودعاء مأثور. من «قلبك عامل ايه؟».`,
      url: `${SITE}/feelings/${f.id}`,
      og: `${SITE}/og/f/${f.id}.png`,
      ogAlt: `آية للي حاسس إنه ${f.label} — قلبك عامل ايه؟`,
      body,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: `للي حاسس إنه ${f.label} — آيات تطمّن القلب`,
          description: `آيات للي حاسس إنه ${f.label} من ${main.surahName.replace(/^سُورَةُ\s*/, 'سورة ')} بمعانيها من التفسير الميسّر، وحديث صحيح ودعاء مأثور.`,
          inLanguage: 'ar',
          mainEntityOfPage: `${SITE}/feelings/${f.id}`,
          isPartOf: { '@type': 'WebSite', name: 'قلبك عامل ايه؟', url: SITE },
          publisher: PUBLISHER,
          image: `${SITE}/og/f/${f.id}.png`,
          about: main.ayat.map((a) => a.text).join(' ').slice(0, 300),
        },
        crumbs(
          { name: 'الرئيسية', url: `${SITE}/` },
          { name: 'المشاعر', url: `${SITE}/feelings` },
          { name: `للي حاسس إنه ${f.label}`, url: `${SITE}/feelings/${f.id}` },
        ),
      ],
    })
    writePage(`feelings/${f.id}.html`, html)
    urls.push(`${SITE}/feelings/${f.id}`)
  }

  // --- تجميع كل الآيات المستخدمة لكل سورة ---
  const surahEntries = surahEntriesOf(mod, verses)
  const idxSurahs = page({
    title: 'السور اللي فيها آيات الطمأنينة — قلبك عامل ايه؟',
    description: 'كل سورة فيها آيات من «قلبك عامل ايه؟» — اقرأ الآيات بمعانيها، واعرف كل آية بتطمّن مين.',
    url: `${SITE}/surahs`,
    og: `${SITE}/og/surahs.png`,
    ogAlt: 'السور اللي فيها آيات الطمأنينة — قلبك عامل ايه؟',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'السور اللي فيها آيات الطمأنينة',
      inLanguage: 'ar',
      url: `${SITE}/surahs`,
      isPartOf: { '@type': 'WebSite', name: 'قلبك عامل ايه؟', url: SITE },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: surahEntries.length,
        itemListElement: surahEntries.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.surahName, url: `${SITE}/surahs/${surahSlug(s.surahEnglish, s.surah)}` })),
      },
    },
    body: `<p class="eyebrow">فهرس</p>
<h1>السور اللي فيها آيات الطمأنينة</h1>
<p class="lede">دي السور اللي بنستخدم آياتها في حزم الطمأنينة — كل سورة بصفحتها، فيها الآيات ومعانيها والمواقف اللي بتناسبها.</p>
<ul class="grid">${surahEntries.map((s) => `<li><a href="/surahs/${surahSlug(s.surahEnglish, s.surah)}">${esc(s.surahName)}</a></li>`).join('')}</ul>`,
  })
  writePage('surahs.html', idxSurahs)
  urls.push(`${SITE}/surahs`)

  // --- صفحة لكل سورة ---
  for (const s of surahEntries) {
    const ayat = [...s.ayat.values()].sort((a, b) => a.ayah - b.ayah)
    const body = `<p class="eyebrow">سورة</p>
<h1>${esc(s.surahName)}</h1>
<p class="lede">الآيات اللي من سورة ${esc(s.surahName.replace(/^سُورَةُ\s*/, ''))} في «قلبك عامل ايه؟» — ${toAr(ayat.length)} ${ayat.length === 1 ? 'آية' : 'آيات'}، بمعانيها من التفسير الميسّر، وكل آية جنبها المواقف اللي بتطمّن فيها.</p>
${ayat.map((a) => `<div class="card"><p class="ayah">${esc(a.text)} <span class="bracket">﴿${toAr(a.ayah)}﴾</span></p><p class="tafsir">${esc(a.tafsir)}</p>${a.uses.length ? `<ul class="links">${a.uses.map((u) => {
      const f = FEELINGS.find((x) => x.label === u)
      return f ? `<li><a href="/feelings/${f.id}">${esc(u)}</a></li>` : `<li><span style="color:rgba(245,239,224,.7)">${esc(u)}</span></li>`
    }).join('')}</ul>` : ''}</div>`).join('\n')}
<h2>سور تانية</h2>
<ul class="links">${surahEntries.filter((x) => x.surah !== s.surah).slice(0, 8).map((x) => `<li><a href="/surahs/${surahSlug(x.surahEnglish, x.surah)}">${esc(x.surahName)}</a></li>`).join('')}</ul>
<p style="margin-top:26px"><a class="cta" href="/">افتح التطبيق واسمعها</a></p>`
    const html = page({
      title: `${s.surahName} — آياتها اللي بتطمّن القلب | قلبك عامل ايه؟`,
      description: `آيات سورة ${s.surahName.replace(/^سُورَةُ\s*/, '')} المستخدمة في «قلبك عامل ايه؟» بمعانيها من التفسير الميسّر، والمواقف اللي بتناسبها.`,
      url: `${SITE}/surahs/${surahSlug(s.surahEnglish, s.surah)}`,
      og: `${SITE}/og/s/${surahSlug(s.surahEnglish, s.surah)}.png`,
      ogAlt: `${s.surahName} — آياتها اللي بتطمّن القلب | قلبك عامل ايه؟`,
      body,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: `${s.surahName} — آياتها اللي بتطمّن القلب`,
          description: `آيات سورة ${s.surahName.replace(/^سُورَةُ\s*/, '')} المستخدمة في «قلبك عامل ايه؟» بمعانيها من التفسير الميسّر.`,
          inLanguage: 'ar',
          mainEntityOfPage: `${SITE}/surahs/${surahSlug(s.surahEnglish, s.surah)}`,
          isPartOf: { '@type': 'WebSite', name: 'قلبك عامل ايه؟', url: SITE },
          publisher: PUBLISHER,
          image: `${SITE}/og/s/${surahSlug(s.surahEnglish, s.surah)}.png`,
        },
        crumbs(
          { name: 'الرئيسية', url: `${SITE}/` },
          { name: 'السور', url: `${SITE}/surahs` },
          { name: s.surahName, url: `${SITE}/surahs/${surahSlug(s.surahEnglish, s.surah)}` },
        ),
      ],
    })
    writePage(`surahs/${surahSlug(s.surahEnglish, s.surah)}.html`, html)
    urls.push(`${SITE}/surahs/${surahSlug(s.surahEnglish, s.surah)}`)
  }

  // --- sitemap + robots ---
  const today = new Date().toISOString().slice(0, 10)
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`${SITE}/`, ...urls].map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemap)
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)
  writeShells()
  console.log(`prerender: ${FEELINGS.length} feeling pages, ${surahEntries.length} surah pages, sitemap with ${urls.length + 1} URLs`)
}

// ---------- 5. الرئيسية وصفحة الهدية و404 ----------
// الرئيسية بتطلع من index.html بعد البناء: بنحط العنوان والوصف والكارت
// والبيانات المنظمة، وبنعمل preload لأهم خطين قبل الـ CSS عشان أول رسم
// للنص ميتأخرش.
const HOME_DESC = 'اختار اللي حاسس بيه — قلق، خوف، حزن، وحدة، ذنب، غضب — وخُد آيات قرآنية بمعانيها وحديث صحيح ودعاء، بصوت قارئ تحبه. تطبيق عربي مجاني، ويشتغل أوفلاين.'
const GIFT_DESC = 'حد بعتلك حاجة من القلب: آية على قد اللي انت فيه بمعناها، وحديث صحيح، ودعاء. افتحها من «قلبك عامل ايه؟»'

function injectHead(html, tags) {
  if (!html.includes('</head>')) throw new Error('index.html: مفيش </head>')
  const out = html
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/\s*<title>[^<]*<\/title>/, '')
  return out.replace('</head>', `${tags}\n  </head>`)
}

function fontFile(needle, weight) {
  const dir = path.join(DIST, 'assets')
  if (!fs.existsSync(dir)) return null
  return fs.readdirSync(dir).find((f) => f.includes(needle) && f.includes(`-${weight}-normal`) && f.endsWith('.woff2')) || null
}

function writeShells() {
  const indexPath = path.join(DIST, 'index.html')
  const raw = fs.readFileSync(indexPath, 'utf8')

  const homeTags = headTags({
    title: 'قلبك عامل ايه؟ — آيات تطمّن قلبك على قد اللي حاسس بيه',
    description: HOME_DESC,
    url: `${SITE}/`,
    image: `${SITE}/og/home.png`,
    imageAlt: 'قلبك عامل ايه؟ — آيات على قد اللي حاسس بيه',
    type: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'قلبك عامل ايه؟',
        alternateName: 'قلبك',
        url: `${SITE}/`,
        inLanguage: 'ar',
        description: HOME_DESC,
        publisher: PUBLISHER,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'قلبك عامل ايه؟',
        url: `${SITE}/`,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        browserRequirements: 'requires JavaScript',
        inLanguage: 'ar',
        description: HOME_DESC,
        image: `${SITE}/og/home.png`,
        screenshot: `${SITE}/og/home.png`,
        isAccessibleForFree: true,
        featureList: [
          'آيات على قد ٢٤ إحساس وموقف',
          'التفسير الميسّر مع كل آية',
          'تلاوة بستة قرّاء',
          'دفتر وسور محفوظة على الجهاز',
          'هدية بلينك مشاركة',
        ],
      },
    ],
  })

  const preloads = [
    fontFile('el-messiri-arabic', 700),
    fontFile('ibm-plex-sans-arabic-arabic', 400),
    fontFile('amiri-quran-arabic', 400),
  ]
    .filter(Boolean)
    .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin>`)
    .join('\n    ')

  fs.writeFileSync(indexPath, injectHead(raw, `${preloads ? preloads + '\n    ' : ''}${homeTags}`))

  // صفحة الهدية: نفس التطبيق بالحرف، بس بعنوان وكارت الهدية.
  // vercel.json بيوجّه /g/* عليها، فواتساب وفيسبوك بياخدوا كارت محترم،
  // والتطبيق بيفتح عادي ويقرأ /g/<id> ويعرض الهدية.
  fs.writeFileSync(path.join(DIST, 'gift.html'), injectHead(raw, headTags({
    title: 'حاجة من القلب — قلبك عامل ايه؟',
    description: GIFT_DESC,
    url: null,
    image: `${SITE}/og/gift.png`,
    imageAlt: 'حاجة من القلب — قلبك عامل ايه؟',
    type: 'website',
    robots: 'noindex,follow',
  })))

  // صفحة 404 عربية بدل صفحة فيرسل الإنجليزية
  fs.writeFileSync(path.join(DIST, '404.html'), `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headTags({
    title: 'الصفحة مش موجودة — قلبك عامل ايه؟',
    description: 'اللينك ده مش شغّال. ارجع للرئيسية واختار اللي حاسس بيه.',
    url: null,
    image: `${SITE}/og/home.png`,
    imageAlt: 'قلبك عامل ايه؟',
    type: 'website',
    robots: 'noindex,follow',
  })}
<meta name="theme-color" content="#0B1426">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<style>${CSS_PLACEHOLDER}</style>
</head>
<body>
<header class="top"><div class="in"><a class="brand" href="/"><span class="dot"></span>قلبك عامل ايه؟</a></div></header>
<div class="wrap">
<p class="eyebrow">٤٠٤</p>
<h1>الصفحة دي مش موجودة</h1>
<p class="lede">يمكن اللينك قديم أو مكتوب غلط. متقلقش، اللي يطمّن قلبك موجود في مكانه.</p>
<p><a class="cta" href="/">افتح التطبيق</a></p>
<ul class="links"><li><a href="/feelings">كل المشاعر</a></li><li><a href="/surahs">السور</a></li></ul>
<footer><p>لو وصلت هنا من لينك هدية، اتأكد إن اللينك كامل زي ما اتبعتلك بالظبط.</p></footer>
</div>
</body>
</html>
`)
}

function writePage(rel, html) {
  const p = path.join(DIST, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, html)
}

main().catch((e) => { console.error('prerender failed:', e); process.exit(1) })
