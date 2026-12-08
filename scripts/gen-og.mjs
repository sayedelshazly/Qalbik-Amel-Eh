// ============================================================
// صور المشاركة 1200×630 — بتتولّد مرة واحدة وبتتحفظ في public/og/
// ------------------------------------------------------------
// ليه سكربت منفصل مش جزء من البناء؟ لأن الرسم محتاج Chrome (محرك نصوص
// عربي حقيقي)، وChrome مش موجود على Vercel. فالصور بتتولّد هنا وقت
// التطوير وبتتكمّت في الريبو، والبناء (prerender.mjs) بيربط كل صفحة
// بصورتها من غير أي توليد وقت التشغيل.
//
// التشغيل:  node scripts/gen-og.mjs            (كل الكروت)
//           node scripts/gen-og.mjs home gift  (كروت محددة بالاسم أو بالملف)
//
// اللي بيحصل: بيقرأ نفس بيانات الموقع (feelings.js + verses.json)، بيرسم
// كل كارت في Chrome على مقاس 1200×630 بالخطوط الحقيقية بتاعة الموقع،
// وبيصغّر الخطوط تلقائياً لو المحتوى مش داخل الكارت، وبيصوّره بالـ CDP
// على المقاس بالظبط، وبعدها بيحوّل لـ PNG.
// ============================================================
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { loadSiteData, surahEntries, surahSlug, toAr, ROOT } from './site-data.mjs'

const OUT = path.join(ROOT, 'public', 'og')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'qalbik-og-'))
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome'
const W = 1200
const H = 630
const AR = toAr

// ---------- الكروت ----------
async function buildCards() {
  const { mod, verses } = await loadSiteData()
  const { FEELINGS, getPassage } = mod
  const cards = []

  // أقصر آية كاملة في المقطع — بنعرض آية كاملة، عمرنا ما بنقطع نص آية
  const shortestAyah = (ayat) => ayat.reduce((a, b) => (String(b.text).length < String(a.text).length ? b : a))
  // آية بمرجعها من verses.json نفسه — أي نص قرآني في الموقع لازم ييجي من البيانات الموثّقة
  const ayahByRef = (ref) => verses.verses[ref]
    || Object.values(verses.passages).map((p) => p.ayat.find((a) => a.ref === ref)).find(Boolean)
    || (() => { throw new Error(`الآية ${ref} مش موجودة في verses.json`) })()
  const refLabel = (a) => `${String(a.surahName).replace(/^سُورَةُ\s*/, 'سورة ')} · ${AR(a.ayah)}`
  const refOf = (surahName, a) => `${String(surahName).replace(/^سُورَةُ\s*/, 'سورة ')} · ${AR(a.ayah)}`

  cards.push({
    file: 'home', kind: 'home',
    eyebrow: 'آيات على قد اللي حاسس بيه',
    title: 'قلبك عامل ايه؟',
    verse: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    ref: 'الرعد · ٢٨',
    footer: 'اختار اللي حاسس بيه وخُد اللي يطمّن قلبك · qalbik-amel-eh.vercel.app',
  })

  const giftAyah = ayahByRef('94:6') // إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا
  cards.push({
    file: 'gift', kind: 'gift',
    eyebrow: 'قلبك عامل ايه؟ · هدية',
    title: 'حاجة من القلب',
    verse: giftAyah.text,
    ref: refLabel(giftAyah),
    footer: 'افتح الهدية: آية وتفسير ودعاء · qalbik-amel-eh.vercel.app',
  })

  cards.push({
    file: 'feelings', kind: 'index',
    eyebrow: 'قلبك عامل ايه؟ · فهرس',
    title: '٢٤ إحساس، ولكل واحد آياته',
    verse: 'وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِّلْمُؤْمِنِينَ',
    ref: 'الإسراء · ٨٢',
    footer: 'قلق، خوف، حزن، وحدة، ذنب، غضب… ولكل واحد آياته · qalbik-amel-eh.vercel.app',
  })

  cards.push({
    file: 'surahs', kind: 'index',
    eyebrow: 'قلبك عامل ايه؟ · فهرس',
    title: 'السور اللي فيها آيات الطمأنينة',
    verse: 'إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ',
    ref: 'الإسراء · ٩',
    footer: 'آيات بمعانيها ومواقفها · qalbik-amel-eh.vercel.app',
  })

  for (const f of FEELINGS) {
    const poolKeys = (f.pool || [f.passageKey]).filter(Boolean)
    const passages = poolKeys.map((k) => getPassage(k)).filter(Boolean)
    const main = passages[0] || getPassage(f.passageKey)
    if (!main) continue
    const a = shortestAyah(main.ayat)
    cards.push({
      file: `f/${f.id}`, kind: 'feeling',
      eyebrow: 'قلبك عامل ايه؟ · آيات للسكينة',
      title: `للي حاسس إنه ${f.label}`,
      verse: a.text,
      ref: refOf(main.surahName, a),
      footer: 'اقراها بالرسم العثماني، ومعاها معانيها وحديث ودعاء · qalbik-amel-eh.vercel.app',
    })
  }

  for (const s of surahEntries(mod, verses)) {
    const ayat = [...s.ayat.values()].sort((a, b) => a.ayah - b.ayah)
    const a = shortestAyah(ayat)
    cards.push({
      file: `s/${surahSlug(s.surahEnglish, s.surah)}`, kind: 'surah',
      title: s.surahName,
      eyebrow: 'قلبك عامل ايه؟ · سور',
      verse: a.text,
      ref: refOf(s.surahName, a),
      footer: `آياتها اللي بتطمّن القلب · ${AR(ayat.length)} ${ayat.length === 1 ? 'آية' : 'آيات'} · qalbik-amel-eh.vercel.app`,
    })
  }

  return cards
}

// ---------- الكارت ----------
const ORNAMENT = `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="none" stroke="#C9A24B" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="42" stroke-width="3"/><g stroke-width="3.6">${[0, 45, 90, 135, 180, 225, 270, 315].map((r) => `<path d="M50 44 C57 38 57 26 50 17 C43 26 43 38 50 44" transform="rotate(${r} 50 50)"/>`).join('')}</g></g><path fill="#C9A24B" stroke="none" d="M50 62 C43 56.2 38.4 51.4 38.4 46.2 C38.4 42.3 41.3 39.4 45 39.4 C47.3 39.4 49.1 40.8 50 42.6 C50.9 40.8 52.7 39.4 55 39.4 C58.7 39.4 61.6 42.3 61.6 46.2 C61.6 51.4 57 56.2 50 62Z"/></svg>`

const CSS = `
@font-face{font-family:'El Messiri';font-weight:700;font-display:block;src:url('/node_modules/@fontsource/el-messiri/files/el-messiri-arabic-700-normal.woff2') format('woff2')}
@font-face{font-family:'Amiri Quran';font-weight:400;font-display:block;src:url('/node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2') format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:400;font-display:block;src:url('/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2') format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:500;font-display:block;src:url('/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-500-normal.woff2') format('woff2')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#0B1426}
body{font-family:'IBM Plex Sans Arabic',sans-serif;-webkit-font-smoothing:antialiased}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden;
  background:radial-gradient(940px 560px at 50% -12%, #1D3256 0%, #122142 42%, #0B1426 76%)}
.card::after{content:'';position:absolute;inset:0;background:radial-gradient(620px 300px at 50% 108%, rgba(201,162,75,.10), transparent 70%)}
.frame{position:absolute;inset:16px;border:2px solid rgba(201,162,75,.5);border-radius:30px}
.frame::before{content:'';position:absolute;inset:9px;border:1px solid rgba(201,162,75,.18);border-radius:22px}
.orn{position:absolute;top:34px;right:40px;width:68px;height:68px;opacity:.8}
.orn.l{right:auto;left:40px}
.content{position:absolute;left:0;right:0;top:66px;bottom:118px;display:flex;flex-direction:column;
  align-items:center;justify-content:center;padding:0 92px;text-align:center}
.eyebrow{font-size:24px;font-weight:500;color:#C9A24B;line-height:1.5}
.title{font-family:'El Messiri',serif;font-weight:700;color:#EBD6A2;line-height:1.34;margin-top:8px}
.rule{width:104px;height:2px;background:linear-gradient(90deg,transparent,#C9A24B,transparent);margin:18px 0 16px;opacity:.85;flex:0 0 auto}
.verse{font-family:'Amiri Quran',serif;color:#F7F1E3;line-height:1.95}
.ref{color:#C9A24B;font-weight:500;margin-top:8px;font-size:24px;line-height:1.6}
.footer{position:absolute;left:0;right:0;bottom:40px;text-align:center;color:rgba(245,239,224,.55);font-size:22px;line-height:1.6}
`

const FIT_JS = `
const T = () => document.getElementById('title')
const V = () => document.getElementById('verse')
function set(el, px){ el.style.fontSize = px + 'px' }
function over(){ const c = document.querySelector('.content'); return c.scrollHeight - c.clientHeight }
async function draw(card){
  document.getElementById('eyebrow').textContent = card.eyebrow
  document.getElementById('title').textContent = card.title
  document.getElementById('verse').textContent = card.verse
  document.getElementById('ref').textContent = card.ref
  document.getElementById('footer').textContent = card.footer
  await document.fonts.ready
  await new Promise(r => requestAnimationFrame(r))
  // مقاسات مبدئية
  let t = 72, v = 44
  set(T(), t); set(V(), v)
  // لو المحتوى أطول من الكارت: نصغّر العنوان الأول لحد 52، بعدين الآية لحد 32،
  // وبعدها نصغّر الاتنين بالتناوب. الترتيب بيخلي العنوان مقروء دايماً.
  const steps = [
    () => { if (t > 52) { t -= 2; set(T(), t); return true } return false },
    () => { if (v > 32) { v -= 2; set(V(), v); return true } return false },
    () => { if (t > 40) { t -= 2; set(T(), t); return true } return false },
    () => { if (v > 24) { v -= 2; set(V(), v); return true } return false },
    () => { if (t > 30) { t -= 2; set(T(), t); return true } return false },
  ]
  let guard = 0
  while (over() > 0 && guard++ < 400) {
    let moved = false
    for (const s of steps) { if (s()) { moved = true; break } }
    if (!moved) break
  }
  const c = document.querySelector('.content')
  const cardEl = document.querySelector('.card')
  return {
    file: card.file, titleSize: t, verseSize: v,
    titleLines: Math.round(T().scrollHeight / (t * 1.34)),
    verseLines: Math.round(V().scrollHeight / (v * 1.95)),
    overflowY: c.scrollHeight - c.clientHeight,
    overflowX: cardEl.scrollWidth - cardEl.clientWidth,
    refBottom: Math.round(document.getElementById('ref').getBoundingClientRect().bottom),
    footerTop: Math.round(document.getElementById('footer').getBoundingClientRect().top),
  }
}
`

function cardHtml(card) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${CSS}</style></head>
<body><div class="card">
  <div class="frame"></div><div class="orn">${ORNAMENT}</div><div class="orn l">${ORNAMENT}</div>
  <div class="content">
    <div class="eyebrow" id="eyebrow"></div>
    <div class="title" id="title"></div>
    <div class="rule"></div>
    <div class="verse" id="verse"></div>
    <div class="ref" id="ref"></div>
  </div>
  <div class="footer" id="footer"></div>
</div>
<script>${FIT_JS}
window.__draw = draw
</script>
</body></html>`
}

// ---------- سيرفر صغير: الريبو (للخطوط) + صفحات الكروت ----------
function serve() {
  const mime = { '.html': 'text/html; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json; charset=utf-8' }
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const file = path.join(TMP, p.replace(/^\//, ''))
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream')
      return res.end(fs.readFileSync(file))
    }
    const repoFile = path.join(ROOT, p.replace(/^\//, ''))
    if (fs.existsSync(repoFile) && fs.statSync(repoFile).isFile()) {
      res.setHeader('content-type', mime[path.extname(repoFile)] || 'application/octet-stream')
      return res.end(fs.readFileSync(repoFile))
    }
    res.statusCode = 404; res.end('not found')
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

// ---------- CDP بسيط: متصفح واحد لكل الكروت ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// الصورة ٢٤-بت بتطلع ~٢٧٠ كيلو للكارت. PNG8 بـ128 لون من غير dither بتنزّل
// الحجم للنُص تقريباً، والنص بيفضل نضيف والتدرّج من غير نقط ضجيج.
function optimize(file) {
  const tmp = file + '.opt.png'
  const r = spawnSync('magick', [file, '-strip', '-dither', 'None', '-colors', '128', `PNG8:${tmp}`], { stdio: 'ignore' })
  if (r.status === 0 && fs.existsSync(tmp)) fs.renameSync(tmp, file)
  else fs.rmSync(tmp, { force: true })
}

async function launchChrome() {
  const profile = path.join(TMP, 'profile')
  fs.mkdirSync(profile, { recursive: true })
  const p = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--mute-audio', '--no-first-run',
    '--disable-extensions', '--disable-background-timer-throttling',
    `--window-size=${W},${H}`, '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    'about:blank'], { stdio: 'ignore', detached: false })
  const portFile = path.join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(portFile)) {
      const txt = fs.readFileSync(portFile, 'utf8').split('\n')
      if (txt[0] && txt[1]) return { proc: p, port: Number(txt[0]) }
    }
    await sleep(100)
  }
  throw new Error('chrome did not start')
}

async function cdp(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = list.find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
  }
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id
    pending.set(mid, resolve)
    ws.send(JSON.stringify({ id: mid, method, params }))
  })
  return { send, close: () => ws.close() }
}

async function main() {
  const only = process.argv.slice(2)
  let cards = await buildCards()
  if (only.length) cards = cards.filter((c) => only.some((o) => c.file === o || c.file.endsWith('/' + o)))
  if (!cards.length) throw new Error('no cards matched')

  fs.mkdirSync(OUT, { recursive: true })
  for (let i = 0; i < cards.length; i++) fs.writeFileSync(path.join(TMP, `c${i}.html`), cardHtml(cards[i]))

  const server = await serve()
  const base = `http://127.0.0.1:${server.address().port}`
  const { proc, port } = await launchChrome()
  const { send, close } = await cdp(port)

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })

  const report = []
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i]
    await send('Page.navigate', { url: `${base}/c${i}.html` })
    // استنى الخطوط والرسم
    let res
    for (let tries = 0; tries < 40; tries++) {
      res = await send('Runtime.evaluate', {
        expression: `(async () => { if (!window.__draw) return null; return JSON.stringify(await window.__draw(${JSON.stringify(c)})) })()`,
        awaitPromise: true, returnByValue: true,
      })
      const val = res?.result?.result?.value
      if (val) { report.push(JSON.parse(val)); break }
      await sleep(120)
    }
    if (!res?.result?.result?.value) { console.error('\ndraw failed for', c.file); continue }
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
      captureBeyondViewport: false,
    })
    const dest = path.join(OUT, c.file + '.png')
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, Buffer.from(shot.result.data, 'base64'))
    optimize(dest)
    process.stdout.write(`\r${i + 1}/${cards.length} ${c.file}`.padEnd(60))
  }
  console.log('\n')

  const bad = report.filter((r) => r.overflowY > 0 || r.overflowX > 0 || r.refBottom > r.footerTop - 12)
  console.log(`fit: ${report.length} cards drawn, ${bad.length} with problems`)
  for (const b of bad) console.log('  !', JSON.stringify(b))
  const sizes = report.map((r) => r.titleSize)
  console.log(`title size range: ${Math.min(...sizes)}–${Math.max(...sizes)}`)

  close()
  try { proc.kill() } catch {}
  server.close()
}

main().catch((e) => { console.error(e); process.exit(1) })
