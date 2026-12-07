// ============================================================
// صورة الآية بحجم الستوري — 1080×1920
// ------------------------------------------------------------
// ليه Canvas مباشرة ومش SVG/foreignObject؟
// لأن النص العربي لازم يتشكّل صح (حروف متصلة + تشكيل عثماني + اتجاه RTL).
// الـ Canvas في المتصفح بيمرّر النص على نفس محرّك التشكيل بتاع الصفحة (HarfBuzz)،
// فلو الخط العربي محمّل قبل الرسم، الحروف بتطلع متصلة ومظبوطة زي اللي على الشاشة.
// أما foreignObject + SVG + drawImage فسفاري بيفشل فيه أو بيمنع تصدير الصورة
// (tainted canvas)، وكمان مش بيضمن تحميل الخط جوه الـ SVG. فاخترنا الرسم المباشر.
// ============================================================

const W = 1080
const H = 1920
const GOLD = '#C9A24B'
const GOLD_SOFT = '#E3C98A'
const CREAM = '#F5EFE0'

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d])

const FONT_QURAN = '"Amiri Quran"'
const FONT_DISPLAY = '"El Messiri", "IBM Plex Sans Arabic", sans-serif'
const FONT_UI = '"IBM Plex Sans Arabic", system-ui, sans-serif'

// الخطوط بتتحمّل محلياً في البناء (fontsource) — بس لازم نتأكد إنها جاهزة
// قبل الرسم، وإلا الـ Canvas بيرسم بخط بديل والحروف تطلع غلط.
async function ensureFonts() {
  if (!document.fonts || !document.fonts.load) return
  const specs = [
    `400 100px ${FONT_QURAN}`,
    `600 100px ${FONT_DISPLAY}`,
    `700 100px ${FONT_DISPLAY}`,
    `400 100px ${FONT_UI}`,
    `600 100px ${FONT_UI}`,
  ]
  await Promise.all(specs.map((s) => document.fonts.load(s, 'قلبك عامل ايه').catch(() => {})))
  try { await document.fonts.ready } catch {}
}

// علامة الموقع في الكانفس: شمسة ثمانية البتلات — نفس رسم src/mark.jsx
// (الحلقة + ٨ بتلات + دايرة صغيرة في النص)، بمقاسات متناسبة مع نصف القطر r
function drawOrnament(ctx, cx, cy, r, alpha = 1) {
  const u = r / 46
  ctx.save()
  ctx.translate(cx, cy)
  ctx.globalAlpha = alpha
  ctx.strokeStyle = GOLD
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(1.5, 0.8 * u)
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = Math.max(2, 1.5 * u)
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate((i * Math.PI) / 4)
    ctx.beginPath()
    ctx.moveTo(0, -8 * u)
    ctx.bezierCurveTo(8 * u, -14 * u, 8 * u, -26 * u, 0, -35 * u)
    ctx.bezierCurveTo(-8 * u, -26 * u, -8 * u, -14 * u, 0, -8 * u)
    ctx.stroke()
    ctx.restore()
  }
  ctx.lineWidth = Math.max(1.5, 1.2 * u)
  ctx.beginPath(); ctx.arc(0, 0, 5.5 * u, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

function roundRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return }
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// تقسيم الآية لسطور على حدود الكلمات — التشكيل بيتحسب جوّه كل سطر
// فالحروف بتفضل متصلة، ومفيش كلمة بتتقصّ في النص.
function wrapArabic(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = w }
    else line = next
  }
  if (line) lines.push(line)
  return lines
}

export async function renderStoryImage({ verse, feelingLabel }) {
  if (!verse || !verse.text) throw new Error('مفيش آية للرسم')
  await ensureFonts()

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('المتصفح مش بيدعم Canvas')

  // الاتجاه RTL على مستوى السياق: ترتيب النص والعلامات زي الصفحة
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // ---- الخلفية: ليل متدرّج زي الموقع ----
  ctx.fillStyle = '#070E1B'
  ctx.fillRect(0, 0, W, H)
  const bg = ctx.createRadialGradient(W / 2, 560, 80, W / 2, 980, 1500)
  bg.addColorStop(0, '#1E3557')
  bg.addColorStop(0.45, '#0E1C33')
  bg.addColorStop(1, '#070E1B')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // هالة ذهبية خفيفة حوالين نص الآية
  const halo = ctx.createRadialGradient(W / 2, 980, 40, W / 2, 980, 620)
  halo.addColorStop(0, 'rgba(201,162,75,.16)')
  halo.addColorStop(1, 'rgba(201,162,75,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H)

  // ---- الإطار: خطين ذهبيين زي كروت الموقع ----
  ctx.strokeStyle = GOLD
  ctx.globalAlpha = 0.85
  ctx.lineWidth = 3
  roundRect(ctx, 44, 44, W - 88, H - 88, 34)
  ctx.stroke()
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 1.5
  roundRect(ctx, 64, 64, W - 128, H - 128, 26)
  ctx.stroke()
  ctx.globalAlpha = 1

  // ---- الزخرفة فوق ----
  drawOrnament(ctx, W / 2, 214, 74, 0.85)

  // ---- سطر الشعور ----
  ctx.fillStyle = 'rgba(245,239,224,.82)'
  ctx.font = `400 40px ${FONT_UI}`
  const label = feelingLabel ? `للي حاسس إنه ${feelingLabel}…` : 'آية تطمّن قلبك'
  ctx.fillText(label, W / 2, 392)

  // ---- نص الآية: أكبر حجم ممكن من غير ما يفيض ----
  const maxWidth = 850
  let size = 92
  let lineH = 0
  let lines = []
  while (size >= 44) {
    ctx.font = `400 ${size}px ${FONT_QURAN}`
    lines = wrapArabic(ctx, verse.text, maxWidth)
    lineH = Math.round(size * 1.92)
    if (lines.length * lineH <= 780) break
    size -= 4
  }
  const blockH = lines.length * lineH
  const blockTop = 940 - blockH / 2
  ctx.fillStyle = GOLD_SOFT
  ctx.font = `400 ${size}px ${FONT_QURAN}`
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, blockTop + lineH * (i + 1) - Math.round(size * 0.42)))

  // ---- مرجع السورة والآية ----
  const refY = Math.min(blockTop + blockH + 96, 1560)
  ctx.fillStyle = 'rgba(245,239,224,.9)'
  ctx.font = `600 42px ${FONT_UI}`
  const refLine = verse.ayah ? `${verse.surahName} · الآية ${toAr(verse.ayah)}` : verse.surahName
  ctx.fillText(refLine, W / 2, refY)

  // ---- فاصل ذهبي رفيع ----
  ctx.strokeStyle = 'rgba(201,162,75,.45)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(W / 2 - 90, refY + 54)
  ctx.lineTo(W / 2 + 90, refY + 54)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(W / 2, refY + 54, 6, 0, Math.PI * 2)
  ctx.fillStyle = GOLD
  ctx.fill()

  // ---- علامة الموقع ----
  ctx.fillStyle = GOLD
  ctx.font = `700 62px ${FONT_DISPLAY}`
  ctx.fillText('قلبك عامل ايه؟', W / 2, H - 330)

  ctx.fillStyle = 'rgba(245,239,224,.62)'
  ctx.font = `400 32px ${FONT_UI}`
  ctx.fillText('قُلّنا حاسس بإيه… وخُد اللي يطمّن قلبك', W / 2, H - 262)

  ctx.direction = 'ltr'
  ctx.fillStyle = 'rgba(245,239,224,.38)'
  ctx.font = `400 26px ${FONT_UI}`
  ctx.fillText('qalbik-amel-eh.vercel.app', W / 2, H - 186)
  ctx.direction = 'rtl'

  const blob = await new Promise((resolve, reject) => {
    try { canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('الصورة مش اتولدت'))), 'image/png', 0.95) }
    catch (e) { reject(e) }
  })

  const ref = verse.ayah ? `${verse.surahEnglish || ''} ${verse.ayah}`.trim() : 'qalbik'
  const filename = `qalbik-${String(ref).replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() || 'ayah'}.png`
  return { blob, filename }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function canShareFiles(blob) {
  try {
    if (!navigator.canShare || typeof File !== 'function') return false
    const f = new File([blob], 'qalbik.png', { type: 'image/png' })
    return navigator.canShare({ files: [f] })
  } catch { return false }
}

export async function shareBlob(blob, filename, text) {
  const file = new File([blob], filename, { type: 'image/png' })
  await navigator.share({ files: [file], text })
}
