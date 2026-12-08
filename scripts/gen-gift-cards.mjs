// ============================================================
// كروت الهدية — ٤ اتجاهات تصميم مختلفة على ١٢٠٠×٦٣٠
// ------------------------------------------------------------
// التشغيل:  node scripts/gen-gift-cards.mjs
//           node scripts/gen-gift-cards.mjs --out /downloads/og/variants
//           node scripts/gen-gift-cards.mjs --install v1-night
//
// كل كارت بيترسم في Chrome بالخطوط الحقيقية بتاعة الموقع، وبيتقرأ مقاسه
// (مفيش نص طالع برّه الكارت)، وبيتصوّر بالـ CDP على ١٢٠٠×٦٣٠ بالظبط.
//
// الآية من verses.json نفسه — مش مكتوبة بالإيد. أي نص قرآني في الموقع
// لازم ييجي من البيانات اللي اتجلبت واتوثّقت وقت البناء.
//
// الصور: Pexels (رخصة Pexels: استخدام تجاري مجاني، مفيش شرط ذكر،
// والتعديل مسموح — https://www.pexels.com/license/). الصور اتقصّت
// على ١٦٠٠×٨٤٠ وساكنة في scripts/og-src/:
//   lantern.jpg — https://www.pexels.com/photo/vibrant-egyptian-lantern-at-night-in-alexandria-36741816/
//   dried.jpg   — https://www.pexels.com/photo/beige-still-life-with-dry-plants-in-shell-shape-vase-6958755/
// ============================================================
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn, spawnSync } from 'node:child_process'
import { loadSiteData, toAr, ROOT } from './site-data.mjs'

const W = 1200
const H = 630
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome'
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'qalbik-gift-'))
const VERSE_REF = '94:6' // إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا — سورة الشرح

// الآية: أول حاجة نلاقيها بالمرجع في verses أو في مقاطع passages
function findAyah(mod, verses, ref) {
  if (verses.verses[ref]) return verses.verses[ref]
  for (const p of Object.values(verses.passages)) {
    const a = p.ayat.find((x) => x.ref === ref)
    if (a) return a
  }
  throw new Error(`الآية ${ref} مش موجودة في verses.json`)
}

const ORNAMENT = `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="42" stroke-width="2.4"/><g stroke-width="3">${[0, 45, 90, 135, 180, 225, 270, 315].map((r) => `<path d="M50 44 C57 38 57 26 50 17 C43 26 43 38 50 44" transform="rotate(${r} 50 50)"/>`).join('')}</g></g><path fill="currentColor" stroke="none" d="M50 62 C43 56.2 38.4 51.4 38.4 46.2 C38.4 42.3 41.3 39.4 45 39.4 C47.3 39.4 49.1 40.8 50 42.6 C50.9 40.8 52.7 39.4 55 39.4 C58.7 39.4 61.6 42.3 61.6 46.2 C61.6 51.4 57 56.2 50 62Z"/></svg>`

const BASE_CSS = `
@font-face{font-family:'El Messiri';font-weight:700;font-display:block;src:url('/node_modules/@fontsource/el-messiri/files/el-messiri-arabic-700-normal.woff2') format('woff2')}
@font-face{font-family:'Amiri Quran';font-weight:400;font-display:block;src:url('/node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2') format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:400;font-display:block;src:url('/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2') format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:500;font-display:block;src:url('/node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-500-normal.woff2') format('woff2')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#0B1426}
body{font-family:'IBM Plex Sans Arabic',sans-serif;-webkit-font-smoothing:antialiased}
.card{position:relative;width:${W}px;height:${H}px;overflow:hidden}
.phrase{font-family:'El Messiri',serif;font-weight:700;line-height:1.18}
.verse{font-family:'Amiri Quran',serif;line-height:1.9}
.brand,.domain{font-family:'IBM Plex Sans Arabic',sans-serif}
`

// ---------- ١. ليلي: صورة سماء حقيقية + ذهب ----------
const V1 = (d) => `
<div class="card v1">
  <img class="bg" src="/scripts/og-src/lantern.jpg" alt="">
  <div class="scrim"></div>
  <div class="frame"></div>
  <div class="mid">
    <div class="brand">قلبك عامل ايه؟</div>
    <div class="phrase">${d.phrase}</div>
    <div class="rule"></div>
    <div class="verse">${d.verse}</div>
    <div class="ref">${d.ref}</div>
  </div>
  <div class="domain">${d.domain}</div>
</div>
<style>
.v1 .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.v1 .scrim{position:absolute;inset:0;
  background:radial-gradient(700px 430px at 50% 46%, rgba(7,14,27,.62), rgba(7,14,27,.8) 68%, rgba(7,14,27,.86) 100%),
             linear-gradient(180deg, rgba(7,14,27,.3), rgba(7,14,27,.55))}
.v1 .frame{position:absolute;inset:20px;border:1.5px solid rgba(233,206,140,.4);border-radius:18px}
.v1 .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 90px 46px;text-align:center}
.v1 .brand{font-size:23px;font-weight:500;color:rgba(245,239,224,.72);letter-spacing:.12em}
.v1 .phrase{font-size:92px;color:#F1DDA9;margin-top:16px;text-shadow:0 4px 30px rgba(0,0,0,.55)}
.v1 .rule{width:110px;height:1.5px;background:linear-gradient(90deg,transparent,#E9CE8C,transparent);margin:24px 0 20px}
.v1 .verse{font-size:46px;color:#FBF6EA;text-shadow:0 2px 18px rgba(0,0,0,.6)}
.v1 .ref{font-size:23px;color:#E9CE8C;margin-top:12px}
.v1 .domain{position:absolute;left:0;right:0;bottom:44px;text-align:center;font-size:21px;color:rgba(245,239,224,.5)}
</style>`

// ---------- ٢. ورق: كارت مطبوع على كريمي ----------
const V2 = (d) => `
<div class="card v2">
  <div class="grain"></div>
  <div class="frame"></div>
  <div class="orn">${ORNAMENT}</div>
  <div class="mid">
    <div class="brand">قلبك عامل ايه؟</div>
    <div class="phrase">${d.phrase}</div>
    <div class="rule"></div>
    <div class="verse">${d.verse}</div>
    <div class="ref">${d.ref}</div>
  </div>
  <div class="domain">${d.domain}</div>
</div>
<style>
.v2{background:radial-gradient(760px 460px at 50% 40%, #FFFCF4 0%, #F5EDDD 62%, #EFE4D0 100%)}
.v2 .grain{position:absolute;inset:0;opacity:.35;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='.22'/%3E%3C/svg%3E")}
.v2 .frame{position:absolute;inset:22px;border:1px solid rgba(22,38,63,.18);border-radius:6px}
.v2 .frame::before{content:'';position:absolute;inset:9px;border:1px solid rgba(176,136,62,.45);border-radius:3px}
.v2 .orn{position:absolute;top:44px;left:0;right:0;margin:auto;width:58px;height:58px;color:#B0883E;opacity:.9}
.v2 .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 96px 54px;text-align:center}
.v2 .brand{font-size:22px;font-weight:500;color:#7A6A4E;letter-spacing:.16em}
.v2 .phrase{font-size:92px;color:#16263F;margin-top:14px}
.v2 .rule{width:96px;height:1px;background:linear-gradient(90deg,transparent,#B0883E,transparent);margin:24px 0 20px}
.v2 .verse{font-size:44px;color:#1E3350}
.v2 .ref{font-size:22px;color:#8A6E33;margin-top:12px;font-weight:500}
.v2 .domain{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-size:20px;color:rgba(22,38,63,.45)}
</style>`

// ---------- ٣. بوستر: الخط هو الصورة ----------
const V3 = (d) => `
<div class="card v3">
  <div class="glow"></div>
  <div class="watermark">${ORNAMENT}</div>
  <div class="brand">قلبك عامل ايه؟</div>
  <div class="type">${d.phraseLines}</div>
  <div class="foot">
    <div class="bar"></div>
    <div>
      <div class="verse">${d.verse}</div>
      <div class="ref">${d.ref}</div>
    </div>
  </div>
  <div class="domain">${d.domain}</div>
</div>
<style>
.v3{background:#0B1426}
.v3 .glow{position:absolute;inset:0;background:radial-gradient(680px 420px at 88% 8%, rgba(201,162,75,.18), transparent 70%),radial-gradient(700px 500px at 6% 100%, rgba(37,64,110,.55), transparent 72%)}
.v3 .watermark{position:absolute;left:-190px;top:60px;width:760px;height:760px;color:#C9A24B;opacity:.07}
.v3 .brand{position:absolute;top:58px;right:64px;font-size:23px;font-weight:500;color:#C9A24B;letter-spacing:.14em}
.v3 .type{position:absolute;right:60px;left:60px;top:132px;text-align:right;
  font-family:'El Messiri',serif;font-weight:700;font-size:132px;line-height:1.06;color:#F2DFAF;
  text-shadow:0 6px 40px rgba(0,0,0,.45)}
.v3 .foot{position:absolute;right:64px;bottom:96px;left:64px;display:flex;align-items:flex-start;gap:18px;justify-content:flex-start}
.v3 .bar{width:3px;align-self:stretch;background:linear-gradient(180deg,#E9CE8C,rgba(233,206,140,.15));border-radius:2px}
.v3 .verse{font-size:38px;color:#F7F1E3}
.v3 .ref{font-size:21px;color:#C9A24B;margin-top:8px}
.v3 .domain{position:absolute;left:64px;bottom:44px;font-size:20px;color:rgba(245,239,224,.42);letter-spacing:.04em}
</style>`

// ---------- ٤. نصف صورة ونصف ورقة ----------
const V4 = (d) => `
<div class="card v4">
  <div class="photo"><img src="/scripts/og-src/dried.jpg" alt=""></div>
  <div class="panel">
    <div class="brand">قلبك عامل ايه؟</div>
    <div class="phrase">${d.phrase}</div>
    <div class="rule"></div>
    <div class="verse">${d.verse}</div>
    <div class="ref">${d.ref}</div>
    <div class="domain">${d.domain}</div>
  </div>
</div>
<style>
.v4{background:#F7F0E3}
.v4 .photo{position:absolute;left:0;top:0;width:42%;height:100%;overflow:hidden}
.v4 .photo img{width:100%;height:100%;object-fit:cover}
.v4 .photo::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent 55%,#F7F0E3 100%)}
.v4 .panel{position:absolute;right:0;top:0;width:60%;height:100%;padding:0 76px 0 60px;
  display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:right}
.v4 .panel::before{content:'';position:absolute;right:auto;left:0;top:52px;bottom:52px;width:1px;background:linear-gradient(180deg,transparent,rgba(176,136,62,.5),transparent)}
.v4 .brand{font-size:21px;font-weight:500;color:#8A7550;letter-spacing:.16em}
.v4 .phrase{font-size:76px;color:#16263F;margin-top:14px}
.v4 .rule{width:80px;height:1px;background:#B0883E;margin:20px 0 18px;opacity:.7}
.v4 .verse{font-size:36px;color:#1E3350}
.v4 .ref{font-size:21px;color:#8A6E33;margin-top:10px;font-weight:500}
.v4 .domain{position:absolute;bottom:44px;right:76px;font-size:19px;color:rgba(22,38,63,.42)}
</style>`

// ---------- ٥. بوستر بنص في النص: نفس بحر البوستر، والمحتوى متوسّط زي الأول ----------
const V5 = (d) => `
<div class="card v5">
  <div class="glow"></div>
  <div class="watermark">${ORNAMENT}</div>
  <div class="mid">
    <div class="brand">قلبك عامل ايه؟</div>
    <div class="phrase">${d.phrase}</div>
    <div class="rule"></div>
    <div class="verse">${d.verse}</div>
    <div class="ref">${d.ref}</div>
  </div>
  <div class="domain">${d.domain}</div>
</div>
<style>
.v5{background:#0B1426}
.v5 .glow{position:absolute;inset:0;background:radial-gradient(760px 470px at 50% 44%, rgba(37,64,110,.42), transparent 72%),radial-gradient(600px 380px at 92% 6%, rgba(201,162,75,.16), transparent 70%),radial-gradient(560px 360px at 4% 96%, rgba(201,162,75,.1), transparent 72%)}
.v5 .watermark{position:absolute;left:50%;top:50%;width:860px;height:860px;margin:-430px 0 0 -430px;color:#C9A24B;opacity:.055}
.v5 .mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 84px 44px;text-align:center}
.v5 .brand{font-size:23px;font-weight:500;color:#C9A24B;letter-spacing:.14em}
.v5 .phrase{font-size:118px;color:#F2DFAF;margin-top:14px;text-shadow:0 6px 40px rgba(0,0,0,.5)}
.v5 .rule{width:110px;height:1.5px;background:linear-gradient(90deg,transparent,#E9CE8C,transparent);margin:26px 0 22px}
.v5 .verse{font-size:46px;color:#F7F1E3}
.v5 .ref{font-size:23px;color:#C9A24B;margin-top:12px}
.v5 .domain{position:absolute;left:0;right:0;bottom:44px;text-align:center;font-size:21px;color:rgba(245,239,224,.45);letter-spacing:.04em}
</style>`

const VARIANTS = [
  { id: 'v1-night', label: 'ليلي — صورة سماء حقيقية', html: V1 },
  { id: 'v2-paper', label: 'ورق — كارت مطبوع كريمي', html: V2 },
  { id: 'v3-poster', label: 'بوستر — الخط هو الصورة', html: V3 },
  { id: 'v4-split', label: 'نص صورة ونص ورقة', html: V4 },
  { id: 'v5-poster-centered', label: 'بوستر — المحتوى متوسّط', html: V5 },
]

const FIT_JS = `
window.__fit = async () => {
  await document.fonts.ready
  await new Promise(r => requestAnimationFrame(r))
  const card = document.querySelector('.card')
  const phrase = document.querySelector('.phrase') || document.querySelector('.type')
  const verse = document.querySelector('.verse')
  const box = (el) => { const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) } }
  const out = { phrase: phrase.textContent.trim(), sizes: {} }
  out.sizes.phrase = getComputedStyle(phrase).fontSize
  out.sizes.verse = getComputedStyle(verse).fontSize
  const pr = box(phrase), vr = box(verse), dr = box(document.querySelector('.domain'))
  out.phraseBox = pr; out.verseBox = vr
  out.overflowY = card.scrollHeight - card.clientHeight
  out.overflowX = card.scrollWidth - card.clientWidth
  out.phraseLines = Math.round(phrase.scrollHeight / parseFloat(out.sizes.phrase) / 1.18)
  // تداخل: النص فوق حد الكارت أو فوق بعضه
  out.bad = pr.l < 8 || pr.r > 1192 || pr.t < 8 || pr.b > 622 || vr.b > dr.t - 4 || vr.b > 622 || vr.l < 8 || vr.r > 1192
  return out
}
`

function page(variant, data) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
<body>${variant.html(data)}<script>${FIT_JS}</script></body></html>`
}

// ---------- سيرفر + CDP (نفس فكرة scripts/gen-og.mjs) ----------
function serve() {
  const mime = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' }
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const file = path.join(TMP, p.replace(/^\//, ''))
    const repo = path.join(ROOT, p.replace(/^\//, ''))
    const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file
      : (fs.existsSync(repo) && fs.statSync(repo).isFile() ? repo : null)
    if (!target) { res.statusCode = 404; return res.end('not found') }
    res.setHeader('content-type', mime[path.extname(target)] || 'application/octet-stream')
    res.end(fs.readFileSync(target))
  })
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)))
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function launch() {
  const profile = path.join(TMP, 'profile')
  fs.mkdirSync(profile, { recursive: true })
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--mute-audio', '--no-first-run', '--disable-extensions',
    `--window-size=${W},${H}`, '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: 'ignore' })
  const pf = path.join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(pf)) {
      const t = fs.readFileSync(pf, 'utf8').split('\n')
      if (t[0] && t[1]) return { proc, port: Number(t[0]) }
    }
    await sleep(100)
  }
  throw new Error('chrome did not start')
}

async function cdp(port) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const target = list.find((t) => t.type === 'page')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  }
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  return { send, close: () => ws.close() }
}

async function main() {
  const args = process.argv.slice(2)
  const outArg = args.indexOf('--out')
  const outDir = outArg >= 0 ? args[outArg + 1] : path.join(TMP, 'out')
  const instArg = args.indexOf('--install')
  const install = instArg >= 0 ? args[instArg + 1] : null
  fs.mkdirSync(outDir, { recursive: true })

  const { mod, verses } = await loadSiteData()
  const ayah = findAyah(mod, verses, VERSE_REF)
  const data = {
    phrase: 'حاجة من القلب',
    phraseLines: 'حاجة<br>من القلب',
    verse: ayah.text,
    ref: `${String(ayah.surahName).replace(/^سُورَةُ\s*/, 'سورة ')} · ${toAr(ayah.ayah)}`,
    domain: 'qalbik-amel-eh.vercel.app',
  }
  console.log('verse:', data.verse, '—', data.ref)

  for (let i = 0; i < VARIANTS.length; i++) {
    fs.writeFileSync(path.join(TMP, `${VARIANTS[i].id}.html`), page(VARIANTS[i], data))
  }

  const server = await serve()
  const base = `http://127.0.0.1:${server.address().port}`
  const { proc, port } = await launch()
  const { send, close } = await cdp(port)
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })

  for (const v of VARIANTS) {
    await send('Page.navigate', { url: `${base}/${v.id}.html` })
    let res
    for (let i = 0; i < 40; i++) {
      res = await send('Runtime.evaluate', { expression: '(async()=>{ if(!window.__fit) return null; return JSON.stringify(await window.__fit()) })()', awaitPromise: true, returnByValue: true })
      if (res?.result?.result?.value) break
      await sleep(120)
    }
    const fit = res?.result?.result?.value ? JSON.parse(res.result.result.value) : null
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: W, height: H, scale: 1 }, captureBeyondViewport: false })
    const dest = path.join(outDir, `${v.id}.png`)
    fs.writeFileSync(dest, Buffer.from(shot.result.data, 'base64'))
    // PNG8 للوزن
    const tmp8 = dest + '.8.png'
    if (spawnSync('magick', [dest, '-strip', '-dither', 'None', '-colors', '180', `PNG8:${tmp8}`], { stdio: 'ignore' }).status === 0 && fs.existsSync(tmp8)) fs.renameSync(tmp8, dest)
    console.log(`${v.id}  ${fit ? `phrase ${fit.sizes.phrase} / verse ${fit.sizes.verse} / lines ${fit.phraseLines} / ${fit.bad ? 'BAD ' + JSON.stringify(fit) : 'ok'}` : 'fit failed'}`)
  }

  close(); try { proc.kill() } catch {}
  server.close()

  if (install) {
    const src = path.join(outDir, `${install}.png`)
    if (!fs.existsSync(src)) throw new Error(`مفيش ${src}`)
    fs.copyFileSync(src, path.join(ROOT, 'public/og/gift.png'))
    console.log(`installed ${install} → public/og/gift.png`)
  }
  console.log('out:', outDir)
}

main().catch((e) => { console.error(e); process.exit(1) })
