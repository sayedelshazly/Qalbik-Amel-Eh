import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import {
  Waves, Shield, CloudRain, Moon, Compass, BatteryLow, HeartCrack, Flame,
  Sprout, HeartHandshake, Undo2, Sun, Mic, Send, BookOpen, Bookmark,
  BookmarkCheck, Share2, Volume2, Home, CalendarHeart, Type, Heart,
  Sparkles, HandHeart, Check, Play, Pause, RotateCcw, ChevronDown,
  GraduationCap, Plane, HeartPulse, Briefcase, Hourglass, Gem, Flower2, Baby,
  Gift, Download, Copy, MessageCircle, X,
  TrendingDown, CloudMoon, AlarmClock, Scale, Users, MessagesSquare, Wallet,
  Globe, Wind, Lock, GitBranch, Stethoscope, Headphones, SkipBack, SkipForward, Sunrise,
} from 'lucide-react'
import {
  syncConfigured, loadSyncMeta, saveSyncMeta, clearSyncMeta, connectWithCode,
  pushState, pullState, mergeStates, downloadBackup, readBackupFile,
} from './sync'
import {
  FEELINGS, SITUATIONS, getVerse, getPassage, matchFeeling, poolSorted,
  RECITERS, DEFAULT_RECITER, reciterName, audioFor, ayahSeconds, passageSeconds,
  PLAYLISTS, playlistSeconds, dailyVerseFor,
} from './data/feelings'
import { renderStoryImage, downloadBlob, canShareFiles, shareBlob } from './share-story'

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const toAr = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d])

const ICONS = {
  waves: Waves, shield: Shield, rain: CloudRain, moon: Moon, compass: Compass,
  battery: BatteryLow, heartcrack: HeartCrack, flame: Flame, wheat: Sprout,
  bandage: HeartHandshake, undo: Undo2, sun: Sun,
  trendingdown: TrendingDown, cloudmoon: CloudMoon, alarm: AlarmClock, scale: Scale,
  users: Users, messages: MessagesSquare, wallet: Wallet, globe: Globe,
  wind: Wind, lock: Lock, branch: GitBranch, heart: Heart,
}
const SIT_ICONS = {
  exam: GraduationCap, travel: Plane, sick: HeartPulse, job: Briefcase,
  waiting: Hourglass, wedding: Gem, grief: Flower2, newborn: Baby,
  stethoscope: Stethoscope, interview: MessagesSquare, jobloss: TrendingDown,
  breakup: HeartCrack, pregnancy: Sprout, quarrel: HeartHandshake,
}
const INTENSITIES = {
  light: { label: 'خفيف', desc: 'مقطع قصير هادي يطمّنك' },
  heavy: { label: 'تقيل', desc: 'مقطع أطول تعيش معاه أكتر' },
  heaviest: { label: 'تقيل أوي', desc: 'مقطعين ورا بعض — احنا معاك للآخر' },
}
// تنسيق مدة تقريبية بالعربي لوصف كل مستوى شدة
const fmtDur = (s) => {
  if (!s) return ''
  if (s < 55) return `حوالي ${toAr(s)} ثانية`
  const m = Math.round(s / 60)
  return m <= 1 ? 'حوالي دقيقة' : `حوالي ${toAr(m)} دقايق`
}
// مدة بصيغة دقايق:ثواني بأرقام عربية (لمدد المقاطع والقوائم في المكتبة)
const fmtTime = (s) => {
  if (s == null) return ''
  const m = Math.floor(s / 60)
  const ss = String(Math.round(s % 60)).padStart(2, '0')
  return `${toAr(m)}:${toAr(ss)}`
}
const GOLD = '#C9A24B'
// انتقالات موحّدة بين كل الشاشات: هادية وبطيئة (دخول 0.8s / خروج 0.5s، easeOut دايماً)
const SCREEN_IN = { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
const SCREEN_OUT = { duration: 0.5, ease: 'easeOut' }
const load = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb } catch { return fb } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

// ===== آية اليوم + عدّاد الأيام المتتالية =====
// التاريخ بيتحسب بالتوقيت المحلي بتاع الجهاز، والعدّاد بيتحفظ في qalbik.streak:
// نفس اليوم = زي ما هو، اليوم اللي بعده = +1، وأي فجوة = يبدأ من 1 تاني.
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// صيغة عربية سليمة لعدد الأيام: ١ يوم، ٢ يومين، ٣–١٠ أيام، ١١+ يوم
const daysWord = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${toAr(n)} أيام` : `${toAr(n)} يوم`)
const bumpStreak = (prev) => {
  const today = dayKey()
  if (!prev || !prev.last) return { last: today, count: 1, best: 1 }
  if (prev.last === today) return prev
  const y = new Date(); y.setDate(y.getDate() - 1)
  const count = prev.last === dayKey(y) ? (Number(prev.count) || 0) + 1 : 1
  return { last: today, count, best: Math.max(count, Number(prev.best) || 0) }
}

// ===== ابعت طمأنينة لحد: الهدية بتسافر جوه اللينك نفسه (من غير أي باك إند) =====
// صيغة اللينك: ?g=<base64url JSON> — الحمولة {to, k:'f'|'s', id, msg?, from?}
// أي نص بيدخل من اللينك بيتنضّف ويتقصّ وبيتعرض كنص عادي بس (مفيش HTML بيتنفذ).
const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
const b64urlEncode = (obj) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let bin = ''
  bytes.forEach(b => { bin += String.fromCharCode(b) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const b64urlDecode = (str) => {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))))
}
const buildGiftLink = (gift) => `${window.location.href.split(/[?#]/)[0]}?g=${b64urlEncode(gift)}`
// لينك هدية سليم → {to, msg, from, pack} — أي حاجة بايظة بتترجع null وبتتطنّش بهدوء
const parseGift = () => {
  try {
    const g = new URLSearchParams(window.location.search).get('g')
    if (!g || g.length > 1500) return null
    const raw = b64urlDecode(g)
    const to = cleanText(raw.to, 30)
    if (!to) return null
    const pack = raw.k === 's' ? SITUATIONS.find(s => s.id === raw.id)
      : raw.k === 'f' ? FEELINGS.find(f => f.id === raw.id) : null
    if (!pack) return null
    return { to, msg: cleanText(raw.msg, 140), from: cleanText(raw.from, 30), pack }
  } catch { return null }
}
// تحية على قد الساعة — صباح/نهار/مسا/سكون الليل، من غير وعود تنبيهات وهمية
const greetingNow = () => {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'صباح الخير'
  if (h >= 12 && h < 17) return 'نهارك سعيد'
  if (h >= 17) return 'مساء الخير'
  return 'في سكون الليل… ربنا سامعك'
}
const isStandaloneMode = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true } catch { return false } }
const isIOSDevice = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent || '')

// ظهور متدرج هادي للأقسام (بهتان + صعود 14px)
function Reveal({ children, delay = 0 }) {
  const reduce = useReducedMotion()
  return (
    <motion.div initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.7, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

// معادل صوت ذهبي صغير بيتحرك طول ما التلاوة شغالة وبيهدى مع الإيقاف
const EQ_BARS = [0.9, 0.5, 1.15, 0.7, 1.0, 0.55, 0.85]
function EqBars({ playing }) {
  return (
    <div className={`eq ${playing ? '' : 'paused'}`} aria-hidden="true">
      {EQ_BARS.map((d, i) => (
        <span key={i} style={{ animationDelay: `${i * 0.13}s`, animationDuration: `${d}s` }} />
      ))}
    </div>
  )
}

function Ornament({ className = '' }) {
  const reduce = useReducedMotion()
  return (
    <motion.svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" stroke={GOLD}
      animate={reduce ? undefined : { scale: [1, 1.05, 1] }}
      transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}>
      <g>
        <rect x="28" y="28" width="44" height="44" strokeWidth="1.4" />
        <rect x="28" y="28" width="44" height="44" strokeWidth="1.4" transform="rotate(45 50 50)" />
        <circle cx="50" cy="50" r="10" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="46" strokeWidth="0.7" />
      </g>
    </motion.svg>
  )
}

function VerseWords({ text, playKey, duration }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  // لما نعرف مدة تلاوة الآية، الكلمات بتتوزع على مدتها عشان الكشف يمشي مع صوت القارئ
  const delayFor = (i) => (duration ? (i * (duration * 0.92)) / words.length : 0.25 + i * 0.12)
  return (
    <p key={playKey} className="font-quran text-gold-soft text-center" style={{ fontSize: 'clamp(1.7rem, 5.2vw, 2.9rem)', lineHeight: 2.2 }} dir="rtl">
      {words.map((w, i) => (
        <motion.span key={i} initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : delayFor(i), duration: 0.55, ease: 'easeOut' }} className="inline-block mx-1">
          {w}
        </motion.span>
      ))}
    </p>
  )
}

function AyahText({ text }) {
  return (
    <p className="font-quran text-gold-soft text-center" style={{ fontSize: 'clamp(1.7rem, 5.2vw, 2.9rem)', lineHeight: 2.2 }} dir="rtl">{text}</p>
  )
}

// اختيار القارئ: شريحة صغيرة باسم القارئ الحالي بتفتح قائمة القرّاء الأربعة
// (الاختيار بيتحفظ في qalbik.reciter وبيسري على كل التلاوات في الموقع)
function ReciterPicker({ reciter, onChange }) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="listbox"
        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 bg-night-3 ring-1 ring-white/15 hover:ring-gold/60 transition min-h-[48px] text-base">
        <Headphones size={18} className="text-gold" />
        <span>القارئ: <span className="text-gold-soft font-semibold">{reciterName(reciter)}</span></span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="flex"><ChevronDown size={17} className="text-gold" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0.15 : 0.45, ease: 'easeOut' }} className="overflow-hidden">
            <ul role="listbox" aria-label="اختار القارئ" className="mt-3 rounded-2xl bg-night/80 ring-1 ring-white/10 p-2 space-y-1 text-start">
              {RECITERS.map(r => (
                <li key={r.id}>
                  <button role="option" aria-selected={r.id === reciter}
                    onClick={() => { onChange(r.id); setOpen(false) }}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-4 py-3 min-h-[48px] transition ${r.id === reciter ? 'bg-gold/20 text-gold-soft ring-1 ring-gold/60' : 'hover:bg-white/5 text-cream/85'}`}>
                    <span className="font-semibold">{r.name}</span>
                    {r.id === reciter && <Check size={18} className="text-gold shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function VerseBlock({ verseRef, feelingLabel, saved, onToggleSave, onShare, showDeep = false, reciter = DEFAULT_RECITER, onReciterChange }) {
  const v = getVerse(verseRef)
  const [playKey, setPlayKey] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [shared, setShared] = useState(false)
  const shareTimer = useRef(null)
  if (!v) return null
  const doShare = () => {
    onShare(v, feelingLabel)
    setShared(true)
    clearTimeout(shareTimer.current)
    shareTimer.current = setTimeout(() => setShared(false), 3000)
  }
  return (
    <section className="relative rounded-3xl glass px-5 py-10 sm:px-10 sm:py-12 overflow-hidden"
      style={{
        transition: 'box-shadow 1.1s ease',
        boxShadow: playing
          ? '0 0 55px rgba(201,162,75,.30), 0 0 130px rgba(201,162,75,.13), inset 0 0 0 1px rgba(201,162,75,.5)'
          : '0 0 0 rgba(201,162,75,0), inset 0 0 0 1px rgba(255,255,255,.10)',
      }}>
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 90% 55% at 50% 30%, rgba(201,162,75,.20) 0%, transparent 70%)', opacity: playing ? 1 : 0, transition: 'opacity 1.1s ease' }} />
      <Ornament className="absolute -top-10 -left-10 w-40 h-40 opacity-[0.07] pointer-events-none" />
      <Ornament className="absolute -bottom-12 -right-12 w-48 h-48 opacity-[0.06] pointer-events-none" />
      <div className="relative">
        <p className="text-center text-gold mb-6 font-display text-lg">{showDeep ? 'وآية تانية أعمق ليك…' : 'آية من ربنا ليك دلوقتي'}</p>
        <div style={{ filter: playing ? 'drop-shadow(0 0 16px rgba(201,162,75,.35))' : 'drop-shadow(0 0 0 rgba(201,162,75,0))', transition: 'filter 1.1s ease' }}>
          <VerseWords text={v.text} playKey={playKey} />
        </div>
        <p className="text-center mt-7 text-cream/85 font-quran text-xl" style={{ lineHeight: 1.9 }}>{v.surahName} · الآية {v.ayah}</p>
        <div className="mt-7 rounded-2xl bg-night/60 p-3">
          <audio controls src={audioFor(v.audio, reciter)} preload="none" aria-label={`اسمع تلاوة الآية بصوت الشيخ ${reciterName(reciter)}`}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <p className="text-center text-sm text-cream/60 mt-2">تلاوة: {reciterName(reciter)}</p>
          {onReciterChange && <div className="text-center"><ReciterPicker reciter={reciter} onChange={onReciterChange} /></div>}
        </div>
        <div className="mt-8">
          <h3 className="text-gold font-semibold mb-2 flex items-center gap-2"><BookOpen size={19} /> معناها ببساطة</h3>
          <p className="text-cream/90 text-lg" style={{ lineHeight: 2 }}>{v.tafsir}</p>
          <p className="text-sm text-cream/60 mt-2">المصدر: التفسير الميسّر — مجمع الملك فهد لطباعة المصحف الشريف</p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => onToggleSave(v)} className="flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 hover:ring-gold/60 transition min-h-[52px]" aria-live="polite">
            <motion.span key={saved ? 'saved' : 'unsaved'} initial={{ scale: 0.5, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="flex">
              {saved ? <BookmarkCheck size={19} className="text-gold" /> : <Bookmark size={19} />}
            </motion.span>
            {saved ? 'محفوظة في «آيات طمّنتني»' : 'احفظها في «آيات طمّنتني»'}
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={doShare} className={`flex items-center gap-2 rounded-full px-5 py-3 ring-1 transition min-h-[52px] ${shared ? 'bg-gold/20 ring-gold/70 text-gold-soft' : 'bg-night-3 ring-white/15 hover:ring-gold/60'}`} aria-live="polite">
            {shared ? <Check size={19} className="text-gold" /> : <Share2 size={19} />}
            {shared ? 'الصورة جاهزة — ابعتها لحد يطمّن' : 'شاركها صورة ستوري'}
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => setPlayKey(k => k + 1)} className="flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 hover:ring-gold/60 transition min-h-[52px]">
            <Sparkles size={19} /> الآية كلمة كلمة تاني
          </motion.button>
        </div>
      </div>
    </section>
  )
}

// مقطع قرآني كامل: آيات متتالية بتتلو ورا بعضها، والآية الجارية هي اللي بتتكشف كلمة كلمة مع التلاوة.
// كارت المشاركة بيستخدم الآية المحورية بس (themeRef) — المقطع كله للاستماع والعيش معاه هنا.
function PassageBlock({ passageKey, feelingLabel, saved, onToggleSave, onShare, showDeep = false, autoStart = false, onComplete, reciter = DEFAULT_RECITER, onReciterChange }) {
  const reduce = useReducedMotion()
  const p = getPassage(passageKey)
  const [idx, setIdx] = useState(0)
  const [wantPlay, setWantPlay] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [session, setSession] = useState(0)
  const [frac, setFrac] = useState(0)
  const [meaningsOpen, setMeaningsOpen] = useState(false)
  const [shared, setShared] = useState(false)
  // آيات رجعنا فيها لصوت العفاسي بعد خطأ تحميل عند القارئ المختار (شبكة أمان — المشغّل عمره ما يموت)
  const [fb, setFb] = useState({})
  const audioRef = useRef(null)
  const rowRefs = useRef([])
  const shareTimer = useRef(null)
  const completedRef = useRef(false)
  const reciterSeenRef = useRef(reciter)
  const total = p ? p.ayat.length : 0
  const effUrl = (a) => (fb[a.ref] ? a.audio : audioFor(a.audio, reciter))
  const effSeconds = (a) => (fb[a.ref] ? a.seconds : ayahSeconds(a, reciter))

  // بداية تلقائية (المقطع التاني في جلسة «تقيل أوي» المتسلسلة)
  useEffect(() => {
    if (autoStart && !started) { setStarted(true); setSession(s => s + 1); setWantPlay(true) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart])

  // تغيير القارئ أثناء التشغيل: الآية الحالية تبدأ من أولها بالصوت الجديد وبمدده
  useEffect(() => {
    if (reciterSeenRef.current === reciter) return
    reciterSeenRef.current = reciter
    setFrac(0)
    if (started) setSession(s => s + 1)
  }, [reciter, started])

  useEffect(() => {
    const a = audioRef.current
    if (!a || !p) return
    if (wantPlay) {
      const cur = p.ayat[idx]
      const key = `${reciter}:${cur.ref}:${fb[cur.ref] ? 'fb' : 'main'}`
      if (a.dataset.key !== key) { a.src = effUrl(cur); a.dataset.key = key }
      a.play().catch(() => setWantPlay(false))
    } else {
      a.pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, wantPlay, p, reciter, fb])

  // خطأ في ملف القارئ المختار لآية معينة → رجوع تلقائي لتلاوة العفاسي لنفس الآية
  const onAudioError = () => {
    if (!p || reciter === DEFAULT_RECITER) return
    const cur = p.ayat[idx]
    if (cur && !fb[cur.ref]) setFb(f => ({ ...f, [cur.ref]: true }))
  }

  useEffect(() => () => { audioRef.current?.pause() }, [])

  useEffect(() => {
    if (!started) return
    rowRefs.current[idx]?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [idx, started, reduce])

  if (!p) return null
  const themeAyah = p.ayat.find(a => a.ref === p.themeRef) || p.ayat[0]
  const themeVerse = { ...themeAyah, surahName: p.surahName }
  const refLabel = p.from === p.to ? `${p.surahName} · الآية ${toAr(p.from)}` : `${p.surahName} · الآيات ${toAr(p.from)} – ${toAr(p.to)}`
  const progress = Math.min(1, (idx + frac) / total)

  const togglePlay = () => {
    if (!wantPlay && !started) { setStarted(true); setSession(s => s + 1) }
    if (!wantPlay && idx === total - 1 && audioRef.current?.ended) setIdx(0)
    setWantPlay(w => !w)
  }
  const replay = () => { setIdx(0); setFrac(0); setStarted(true); setSession(s => s + 1); setWantPlay(true) }
  // دوس على أي آية تسمعها من أولها — والآية الجارية بتفضل في نص الشاشة لوحدها
  const jumpAyah = (i) => { setIdx(i); setFrac(0); setStarted(true); setSession(s => s + 1); setWantPlay(true) }
  const onEnded = () => {
    if (idx < total - 1) { setIdx(idx + 1); setFrac(0) }
    else {
      setWantPlay(false); setPlaying(false); setFrac(1)
      if (onComplete && !completedRef.current) { completedRef.current = true; onComplete() }
    }
  }
  const doShare = () => {
    onShare(themeVerse, feelingLabel)
    setShared(true)
    clearTimeout(shareTimer.current)
    shareTimer.current = setTimeout(() => setShared(false), 3000)
  }

  return (
    <section className="relative rounded-3xl glass px-5 py-10 sm:px-10 sm:py-12 overflow-hidden"
      style={{
        transition: 'box-shadow 1.1s ease',
        boxShadow: playing
          ? '0 0 55px rgba(201,162,75,.30), 0 0 130px rgba(201,162,75,.13), inset 0 0 0 1px rgba(201,162,75,.5)'
          : '0 0 0 rgba(201,162,75,0), inset 0 0 0 1px rgba(255,255,255,.10)',
      }}>
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 90% 55% at 50% 30%, rgba(201,162,75,.20) 0%, transparent 70%)', opacity: playing ? 1 : 0, transition: 'opacity 1.1s ease' }} />
      <Ornament className="absolute -top-10 -left-10 w-40 h-40 opacity-[0.07] pointer-events-none" />
      <Ornament className="absolute -bottom-12 -right-12 w-48 h-48 opacity-[0.06] pointer-events-none" />
      <div className="relative">
        <p className="text-center text-gold mb-3 font-display text-lg">{showDeep ? 'وآيات تانية أعمق ليك…' : 'آيات من ربنا ليك دلوقتي — عيش معاها'}</p>
        <p className="text-center mb-8 text-cream/85 font-quran text-xl" style={{ lineHeight: 1.9 }}>{refLabel}</p>

        <div className="space-y-9">
          {p.ayat.map((a, i) => {
            const state = i < idx ? 'done' : i === idx ? 'current' : 'next'
            return (
              <div key={a.ref} ref={el => { rowRefs.current[i] = el }}
                role="button" tabIndex={0} title="دوس على الآية تسمعها من أولها"
                onClick={() => jumpAyah(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpAyah(i) } }}
                aria-label={`اسمع الآية ${toAr(a.ayah)} من أولها`}
                className="rounded-2xl cursor-pointer hover:bg-white/[.03] focus-visible:bg-white/[.05] transition-colors"
                style={{ opacity: state === 'done' ? 0.88 : state === 'current' ? 1 : 0.45, transition: 'opacity 1s ease' }}>
                <div className="flex justify-center mb-3">
                  <span className="w-10 h-10 rounded-full ring-1 flex items-center justify-center text-base font-bold shrink-0"
                    style={{
                      color: GOLD, borderColor: GOLD,
                      boxShadow: state === 'current' ? 'inset 0 0 0 1px rgba(201,162,75,.8), 0 0 18px rgba(201,162,75,.35)' : 'inset 0 0 0 1px rgba(201,162,75,.35)',
                      transition: 'box-shadow 1s ease',
                    }}>{toAr(a.ayah)}</span>
                </div>
                <div style={{ filter: state === 'current' && playing ? 'drop-shadow(0 0 16px rgba(201,162,75,.35))' : 'drop-shadow(0 0 0 rgba(201,162,75,0))', transition: 'filter 1.1s ease' }}>
                  {state === 'current' && started
                    ? <VerseWords text={a.text} playKey={`${session}-${idx}`} duration={effSeconds(a)} />
                    : <AyahText text={a.text} />}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-9 rounded-2xl bg-night/60 p-4">
          <audio ref={audioRef} preload="none" aria-label={`اسمع تلاوة المقطع كاملاً بصوت الشيخ ${reciterName(reciter)}`}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onEnded} onError={onAudioError}
            onTimeUpdate={(e) => { const a = e.currentTarget; if (a.duration) setFrac(Math.min(1, a.currentTime / a.duration)) }} />
          <div className="flex items-center justify-center gap-3">
            <motion.button whileTap={{ scale: 0.93 }} onClick={togglePlay}
              className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-gold text-night flex items-center justify-center shrink-0"
              aria-label={playing ? 'أوقف التلاوة مؤقتاً' : 'شغّل تلاوة المقطع كاملاً'}>
              {playing ? <Pause size={26} /> : <Play size={26} className="-scale-x-100" />}
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }} onClick={replay}
              className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center shrink-0"
              aria-label="أعد التلاوة من أول المقطع">
              <RotateCcw size={20} />
            </motion.button>
            <p className="text-cream/75 text-base">الآية {toAr(idx + 1)} من {toAr(total)}</p>
            <EqBars playing={playing} />
          </div>
          <div className="mt-4 h-1 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="تقدّم التلاوة">
            <div className="h-full bg-gold" style={{ width: `${progress * 100}%`, transition: 'width .4s linear' }} />
          </div>
          <p className="text-center text-sm text-cream/60 mt-3">تلاوة: {reciterName(reciter)} — المقطع بيكمل لوحده آية ورا آية</p>
          <p className="text-center text-sm text-cream/50 mt-1">دوس على أي آية تسمعها من أولها</p>
          {onReciterChange && <div className="text-center"><ReciterPicker reciter={reciter} onChange={onReciterChange} /></div>}
        </div>

        <div className="mt-8">
          <button onClick={() => setMeaningsOpen(o => !o)} aria-expanded={meaningsOpen}
            className="w-full flex items-center justify-between gap-2 rounded-2xl bg-night/50 px-4 py-3 min-h-[52px] ring-1 ring-white/10 hover:ring-gold/50 transition">
            <span className="text-gold font-semibold flex items-center gap-2 font-display"><BookOpen size={19} /> معنى الآيات</span>
            <motion.span animate={{ rotate: meaningsOpen ? 180 : 0 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="flex"><ChevronDown size={20} className="text-gold" /></motion.span>
          </button>
          <AnimatePresence initial={false}>
            {meaningsOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }} className="overflow-hidden">
                <div className="pt-5 space-y-5">
                  {p.ayat.map(a => (
                    <div key={a.ref} className="flex gap-3">
                      <span className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-sm font-bold ring-1 ring-gold/40 text-gold">{toAr(a.ayah)}</span>
                      <p className="text-cream/90 text-lg flex-1" style={{ lineHeight: 2 }}>{a.tafsir}</p>
                    </div>
                  ))}
                  <p className="text-sm text-cream/60">المصدر: التفسير الميسّر — مجمع الملك فهد لطباعة المصحف الشريف</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => onToggleSave({ key: passageKey, label: feelingLabel, refLabel })} className="flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 hover:ring-gold/60 transition min-h-[52px]" aria-live="polite">
            <motion.span key={saved ? 'saved' : 'unsaved'} initial={{ scale: 0.5, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="flex">
              {saved ? <BookmarkCheck size={19} className="text-gold" /> : <Bookmark size={19} />}
            </motion.span>
            {saved ? 'محفوظ في «آيات طمّنتني»' : 'احفظ المقطع في «آيات طمّنتني»'}
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={doShare} className={`flex items-center gap-2 rounded-full px-5 py-3 ring-1 transition min-h-[52px] ${shared ? 'bg-gold/20 ring-gold/70 text-gold-soft' : 'bg-night-3 ring-white/15 hover:ring-gold/60'}`} aria-live="polite">
            {shared ? <Check size={19} className="text-gold" /> : <Share2 size={19} />}
            {shared ? 'الصورة جاهزة — ابعتها لحد يطمّن' : 'شارك الآية صورة ستوري'}
          </motion.button>
        </div>
      </div>
    </section>
  )
}

const PL_ICONS = { moon: Moon, sunrise: Sunrise, exam: GraduationCap, travel: Plane, cloudmoon: CloudMoon, sun: Sun }

// مشغّل بلاي ليست من مكتبة السكينة: مقاطع بتتشال ورا بعضها تلقائياً، وقايمة مقاطع تقدر تقفز لأي واحد.
// استماع بس — لا بيكتب في الدفتر ولا بيأثر في تتبّع «اللي اتسمع» بتاع جلسات الطمأنينة.
// ===== تنزيل التلاوة أوفلاين =====
// بنجمع روابط كل آيات البلاي ليست بالقارئ المختار، والـ Service Worker هو اللي
// بينزّلها في كاش منفصل (qalbik-offline-v1) وبيرجّع التقدّم عبر MessageChannel.
const playlistAudioUrls = (playlist, reciter) => {
  const urls = []
  for (const k of playlist.keys) {
    const p = getPassage(k)
    if (!p) continue
    for (const a of p.ayat) {
      const u = audioFor(a.audio, reciter)
      if (u && !urls.includes(u)) urls.push(u)
    }
  }
  return urls
}

const swMessage = (payload, onProgress) => new Promise((resolve, reject) => {
  if (!('serviceWorker' in navigator)) { reject(new Error('no-sw')); return }
  navigator.serviceWorker.ready.then((reg) => {
    const sw = reg.active || reg.waiting || reg.installing
    if (!sw) { reject(new Error('no-sw')); return }
    const ch = new MessageChannel()
    const timer = setTimeout(() => reject(new Error('timeout')), 180000)
    ch.port1.onmessage = (e) => {
      const d = e.data || {}
      if (d.type === 'progress') onProgress?.(d.done, d.total)
      if (d.type === 'done') { clearTimeout(timer); resolve(d) }
    }
    sw.postMessage(payload, [ch.port2])
  }).catch(reject)
})

const cacheAudioUrls = (urls, onProgress) => swMessage({ type: 'cache-audio', urls }, onProgress)
const uncacheAudioUrls = (urls) => swMessage({ type: 'uncache-audio', urls })

// زرار تنزيل البلاي ليست للاستماع أوفلاين — بيوضّح التقدّم والحالة والقارئ
function OfflineDownload({ playlist, reciter }) {
  const [saved, setSaved] = useState(() => load('qalbik.offline', {}))
  const [prog, setProg] = useState(null)
  const [err, setErr] = useState(false)
  const entry = saved[playlist.id]
  const urls = playlistAudioUrls(playlist, reciter)
  const sameReciter = entry && entry.reciter === reciter

  const start = async () => {
    setErr(false)
    setProg({ done: 0, total: urls.length })
    try {
      const res = await cacheAudioUrls(urls, (done, total) => setProg({ done, total }))
      const next = { ...saved, [playlist.id]: { reciter, count: urls.length - (res.failed || 0), total: urls.length, at: new Date().toISOString() } }
      setSaved(next); save('qalbik.offline', next)
      setProg(null)
      if (res.failed) setErr(true)
    } catch { setProg(null); setErr(true) }
  }
  const remove = async () => {
    try { await uncacheAudioUrls(urls) } catch {}
    const next = { ...saved }
    delete next[playlist.id]
    setSaved(next); save('qalbik.offline', next)
  }

  return (
    <div className="mt-4 rounded-2xl bg-night/70 p-4 ring-1 ring-white/10 text-center">
      {sameReciter ? (
        <>
          <p className="text-gold-soft font-semibold flex items-center justify-center gap-2" aria-live="polite">
            <Check size={18} className="text-gold" /> متاح أوفلاين — {toAr(entry.count)} آية بصوت {reciterName(reciter)}
          </p>
          <button onClick={remove} className="mt-1 text-sm text-cream/55 underline min-h-[44px]">امسح التنزيل</button>
        </>
      ) : prog ? (
        <div aria-live="polite">
          <p className="text-cream/85">بنزّل التلاوة… {toAr(prog.done)} من {toAr(prog.total)}</p>
          <div className="mt-2 h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-gold" style={{ width: `${prog.total ? (prog.done / prog.total) * 100 : 0}%`, transition: 'width .3s linear' }} />
          </div>
        </div>
      ) : (
        <>
          <button onClick={start} className="inline-flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-gold/50 text-gold-soft font-semibold min-h-[52px]">
            <Download size={19} /> نزّل البلاي ليست للاستماع أوفلاين
          </button>
          <p className="mt-2 text-sm text-cream/55">بتنزّل آيات البلاي ليست بصوت {reciterName(reciter)} على جهازك — تسمعها من غير نت.</p>
          {entry && !sameReciter && <p className="mt-1 text-sm text-gold-soft">في تنزيل قديم بصوت {reciterName(entry.reciter)} — نزّل تاني عشان تسمع بصوت {reciterName(reciter)}.</p>}
          {err && <p className="mt-1 text-sm text-gold-soft">معلش، التنزيل مكمّلش. جرّب تاني وانت على نت مستقر.</p>}
        </>
      )}
    </div>
  )
}

function PlaylistPlayer({ playlist, reciter, onReciterChange }) {
  const reduce = useReducedMotion()
  const tracks = playlist.keys.map(k => getPassage(k)).filter(Boolean)
  const [tIdx, setTIdx] = useState(0)
  const [aIdx, setAIdx] = useState(0)
  const [wantPlay, setWantPlay] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [session, setSession] = useState(0)
  const [frac, setFrac] = useState(0)
  const [fb, setFb] = useState({})
  const audioRef = useRef(null)
  const rowRefs = useRef([])
  const reciterSeenRef = useRef(reciter)
  const p = tracks[tIdx]
  const total = p ? p.ayat.length : 0
  const effUrl = (a) => (fb[a.ref] ? a.audio : audioFor(a.audio, reciter))
  const effSeconds = (a) => (fb[a.ref] ? a.seconds : ayahSeconds(a, reciter))

  useEffect(() => {
    if (reciterSeenRef.current === reciter) return
    reciterSeenRef.current = reciter
    setFrac(0)
    if (started) setSession(s => s + 1)
  }, [reciter, started])

  useEffect(() => {
    const a = audioRef.current
    if (!a || !p) return
    if (wantPlay) {
      const cur = p.ayat[aIdx]
      const key = `${reciter}:${p.key}:${cur.ref}:${fb[cur.ref] ? 'fb' : 'main'}`
      if (a.dataset.key !== key) { a.src = effUrl(cur); a.dataset.key = key }
      a.play().catch(() => setWantPlay(false))
    } else {
      a.pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tIdx, aIdx, wantPlay, p, reciter, fb])

  useEffect(() => () => { audioRef.current?.pause() }, [])

  useEffect(() => {
    if (!started) return
    rowRefs.current[aIdx]?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
  }, [aIdx, tIdx, started, reduce])

  if (!p) return null
  const progress = Math.min(1, (aIdx + frac) / total)
  const refLabelOf = (t) => (t.from === t.to ? `${t.surahName} · الآية ${toAr(t.from)}` : `${t.surahName} · الآيات ${toAr(t.from)} – ${toAr(t.to)}`)

  const jumpTo = (i) => { setTIdx(i); setAIdx(0); setFrac(0); setStarted(true); setSession(s => s + 1); setWantPlay(true) }
  const jumpAyah = (i) => { setAIdx(i); setFrac(0); setStarted(true); setSession(s => s + 1); setWantPlay(true) }
  const nextTrack = () => { if (tIdx < tracks.length - 1) jumpTo(tIdx + 1) }
  const prevTrack = () => { if (tIdx > 0) jumpTo(tIdx - 1) }
  const togglePlay = () => {
    if (!wantPlay && !started) { setStarted(true); setSession(s => s + 1) }
    if (!wantPlay && tIdx === tracks.length - 1 && aIdx === total - 1 && audioRef.current?.ended) { setTIdx(0); setAIdx(0); setFrac(0); setSession(s => s + 1) }
    setWantPlay(w => !w)
  }
  const replay = () => { setAIdx(0); setFrac(0); setStarted(true); setSession(s => s + 1); setWantPlay(true) }
  const onEnded = () => {
    if (aIdx < total - 1) { setAIdx(aIdx + 1); setFrac(0) }
    else if (tIdx < tracks.length - 1) { setTIdx(tIdx + 1); setAIdx(0); setFrac(0); setSession(s => s + 1) }
    else { setWantPlay(false); setPlaying(false); setFrac(1) }
  }
  const onAudioError = () => {
    if (reciter === DEFAULT_RECITER) return
    const cur = p.ayat[aIdx]
    if (cur && !fb[cur.ref]) setFb(f => ({ ...f, [cur.ref]: true }))
  }

  return (
    <section className="relative rounded-3xl glass px-5 py-10 sm:px-10 sm:py-12 overflow-hidden"
      style={{
        transition: 'box-shadow 1.1s ease',
        boxShadow: playing
          ? '0 0 55px rgba(201,162,75,.30), 0 0 130px rgba(201,162,75,.13), inset 0 0 0 1px rgba(201,162,75,.5)'
          : '0 0 0 rgba(201,162,75,0), inset 0 0 0 1px rgba(255,255,255,.10)',
      }}>
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 90% 55% at 50% 30%, rgba(201,162,75,.20) 0%, transparent 70%)', opacity: playing ? 1 : 0, transition: 'opacity 1.1s ease' }} />
      <Ornament className="absolute -top-10 -left-10 w-40 h-40 opacity-[0.07] pointer-events-none" />
      <Ornament className="absolute -bottom-12 -right-12 w-48 h-48 opacity-[0.06] pointer-events-none" />
      <div className="relative">
        <p className="text-center text-gold mb-3 font-display text-lg">بتسمع دلوقتي من «{playlist.title}»</p>
        <p className="text-center mb-8 text-cream/85 font-quran text-xl" style={{ lineHeight: 1.9 }}>{refLabelOf(p)}</p>

        <div className="space-y-9">
          {p.ayat.map((a, i) => {
            const state = i < aIdx ? 'done' : i === aIdx ? 'current' : 'next'
            return (
              <div key={a.ref} ref={el => { rowRefs.current[i] = el }}
                role="button" tabIndex={0} title="دوس على الآية تسمعها من أولها"
                onClick={() => jumpAyah(i)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpAyah(i) } }}
                aria-label={`اسمع الآية ${toAr(a.ayah)} من أولها`}
                className="rounded-2xl cursor-pointer hover:bg-white/[.03] focus-visible:bg-white/[.05] transition-colors"
                style={{ opacity: state === 'done' ? 0.88 : state === 'current' ? 1 : 0.45, transition: 'opacity 1s ease' }}>
                <div className="flex justify-center mb-3">
                  <span className="w-10 h-10 rounded-full ring-1 flex items-center justify-center text-base font-bold shrink-0"
                    style={{
                      color: GOLD, borderColor: GOLD,
                      boxShadow: state === 'current' ? 'inset 0 0 0 1px rgba(201,162,75,.8), 0 0 18px rgba(201,162,75,.35)' : 'inset 0 0 0 1px rgba(201,162,75,.35)',
                      transition: 'box-shadow 1s ease',
                    }}>{toAr(a.ayah)}</span>
                </div>
                <div style={{ filter: state === 'current' && playing ? 'drop-shadow(0 0 16px rgba(201,162,75,.35))' : 'drop-shadow(0 0 0 rgba(201,162,75,0))', transition: 'filter 1.1s ease' }}>
                  {state === 'current' && started
                    ? <VerseWords text={a.text} playKey={`${session}-${tIdx}-${aIdx}`} duration={effSeconds(a)} />
                    : <AyahText text={a.text} />}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-9 rounded-2xl bg-night/60 p-4">
          <audio ref={audioRef} preload="none" aria-label={`اسمع بلاي ليست ${playlist.title} بصوت الشيخ ${reciterName(reciter)}`}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onEnded} onError={onAudioError}
            onTimeUpdate={(e) => { const a = e.currentTarget; if (a.duration) setFrac(Math.min(1, a.currentTime / a.duration)) }} />
          <div className="flex items-center justify-center gap-3">
            <motion.button whileTap={{ scale: 0.93 }} onClick={prevTrack} disabled={tIdx === 0}
              className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center shrink-0 disabled:opacity-35"
              aria-label="المقطع اللي قبله">
              <SkipForward size={20} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }} onClick={togglePlay}
              className="w-14 h-14 min-w-[56px] min-h-[56px] rounded-full bg-gold text-night flex items-center justify-center shrink-0"
              aria-label={playing ? 'أوقف التلاوة مؤقتاً' : 'شغّل البلاي ليست'}>
              {playing ? <Pause size={26} /> : <Play size={26} className="-scale-x-100" />}
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }} onClick={replay}
              className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center shrink-0"
              aria-label="أعد المقطع الحالي من أوله">
              <RotateCcw size={20} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }} onClick={nextTrack} disabled={tIdx === tracks.length - 1}
              className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center shrink-0 disabled:opacity-35"
              aria-label="المقطع اللي بعده">
              <SkipBack size={20} />
            </motion.button>
          </div>
          <p className="text-center text-cream/75 text-base mt-3">المقطع {toAr(tIdx + 1)} من {toAr(tracks.length)} · الآية {toAr(aIdx + 1)} من {toAr(total)}</p>
          <div className="mt-3 h-1 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="تقدّم المقطع الحالي">
            <div className="h-full bg-gold" style={{ width: `${progress * 100}%`, transition: 'width .4s linear' }} />
          </div>
          <p className="text-center text-sm text-cream/60 mt-3">تلاوة: {reciterName(reciter)} — المقاطع بتكمل لوحدها ورا بعضها</p>
          <p className="text-center text-sm text-cream/50 mt-1">دوس على أي آية تسمعها من أولها</p>
          <div className="text-center"><ReciterPicker reciter={reciter} onChange={onReciterChange} /></div>
          <OfflineDownload playlist={playlist} reciter={reciter} />
        </div>

        <div className="mt-8">
          <h3 className="text-gold font-semibold mb-3 font-display text-lg">مقاطع البلاي ليست</h3>
          <ul className="space-y-2">
            {tracks.map((t, i) => {
              const active = i === tIdx
              return (
                <li key={t.key}>
                  <button onClick={() => jumpTo(i)} aria-current={active ? 'true' : undefined}
                    className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 min-h-[56px] text-start transition ${active ? 'bg-gold/15 ring-1 ring-gold/60' : 'bg-night/50 ring-1 ring-white/10 hover:ring-white/25'}`}>
                    <span className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-sm font-bold ring-1 ${active ? 'ring-gold text-gold' : 'ring-white/20 text-cream/60'}`}>
                      {active && playing ? <EqBars playing /> : toAr(i + 1)}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className={`block font-quran text-lg ${active ? 'text-gold-soft' : 'text-cream/90'}`}>{refLabelOf(t)}</span>
                    </span>
                    <span className="text-sm text-cream/55 shrink-0">{fmtTime(passageSeconds(t, reciter))}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

// شاشة مكتبة السكينة: البلاي ليستس الستة + المشغّل — استماع هادي من غير جلسات ولا دفتر
function LibraryScreen({ seedId, reciter, onReciterChange, onHome, reduce }) {
  const [selId, setSelId] = useState(seedId || PLAYLISTS[0].id)
  useEffect(() => { if (seedId) setSelId(seedId) }, [seedId])
  const pl = PLAYLISTS.find(x => x.id === selId) || PLAYLISTS[0]
  return (
    <div className="pt-8 max-w-3xl mx-auto">
      <div className="text-center mb-8">
        <span className="mx-auto mb-4 w-14 h-14 rounded-full bg-gold/15 ring-1 ring-gold/40 flex items-center justify-center"><Headphones size={28} className="text-gold" /></span>
        <h2 className="text-3xl font-bold font-display mb-2">مكتبة السكينة</h2>
        <p className="text-cream/65 text-lg" style={{ lineHeight: 2 }}>بلاي ليستس جاهزة على وقتك وحالتك — شغّل وسيب الآيات تمشي ورا بعضها.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-10">
        {PLAYLISTS.map((x, i) => {
          const Icon = PL_ICONS[x.icon] || Headphones
          const active = x.id === selId
          return (
            <motion.button key={x.id} onClick={() => setSelId(x.id)} aria-pressed={active}
              initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : i * 0.05, duration: 0.6, ease: 'easeOut' }}
              whileTap={{ scale: 0.97 }}
              className={`rounded-3xl px-4 py-6 flex flex-col items-center gap-2.5 min-h-[168px] justify-center transition ${active ? 'bg-gold/15 ring-2 ring-gold' : 'glass hover:ring-gold/40 ring-1 ring-white/10'}`}>
              <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                style={{ background: `${x.color}26`, color: x.color }}>
                <Icon size={26} strokeWidth={1.6} />
              </span>
              <span className="text-base sm:text-lg font-semibold font-display" style={{ lineHeight: 1.6 }}>{x.title}</span>
              <span className="text-sm text-cream/55">{toAr(x.keys.length)} مقاطع · {fmtTime(playlistSeconds(x, reciter))}</span>
            </motion.button>
          )
        })}
      </div>

      <PlaylistPlayer key={pl.id} playlist={pl} reciter={reciter} onReciterChange={onReciterChange} />

      <div className="text-center mt-10">
        <button onClick={onHome} className="rounded-full px-7 py-4 bg-night-2 ring-1 ring-white/15 min-h-[56px]">ارجع للبداية</button>
      </div>
    </div>
  )
}

function DhikrCounter({ dhikr, dua }) {
  const reduce = useReducedMotion()
  const [count, setCount] = useState(0)
  const target = 33
  const done = count >= target
  return (
    <section className="rounded-3xl glass px-5 py-8 text-center">
      <h3 className="text-gold font-semibold mb-3 font-display text-lg">ادعِ بيها دلوقتي</h3>
      <p className="font-quran text-xl sm:text-2xl text-cream" style={{ lineHeight: 2.1 }}>{dua.text}</p>
      <p className="text-sm text-cream/60 mt-3">{dua.source}</p>
      <div className="my-6 h-px bg-white/8" />
      <p className="text-cream/70 mb-2">وبعدها ردّد الذكر ده على مهلك:</p>
      <p className="font-quran text-2xl sm:text-3xl text-gold-soft" style={{ lineHeight: 2 }}>{dhikr}</p>
      <div className="relative mt-5 w-44 h-44 mx-auto">
        <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 176 176" aria-hidden="true">
          <circle cx="88" cy="88" r="80" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="5" />
          <motion.circle cx="88" cy="88" r="80" fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round"
            strokeDasharray={502.65} initial={{ strokeDashoffset: 502.65 }}
            animate={{ strokeDashoffset: 502.65 * (1 - count / target) }}
            transition={{ duration: reduce ? 0 : 0.5, ease: 'easeOut' }} />
        </svg>
      <motion.button onClick={() => setCount(c => (c >= target ? 0 : c + 1))}
        whileTap={reduce ? undefined : { scale: 0.93 }}
        animate={done && !reduce
          ? { boxShadow: ['0 0 34px rgba(201,162,75,.35)', '0 0 60px rgba(201,162,75,.55)', '0 0 34px rgba(201,162,75,.35)'] }
          : { boxShadow: '0 0 0px rgba(201,162,75,0)' }}
        transition={done && !reduce ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6, ease: 'easeOut' }}
        className="absolute inset-[13px] rounded-full flex flex-col items-center justify-center bg-night-3 ring-2 ring-gold"
        style={done && reduce ? { boxShadow: '0 0 44px rgba(201,162,75,.45)' } : undefined} aria-label="زوّد عدّاد الذكر">
        {count > 0 && !done && (
          <motion.span key={count} aria-hidden="true" className="absolute inset-0 rounded-full ring-2 ring-gold/60 pointer-events-none"
            initial={{ opacity: reduce ? 0 : 0.7, scale: 1 }} animate={{ opacity: 0, scale: reduce ? 1 : 1.28 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
        )}
        {done && (
          <motion.span initial={{ scale: reduce ? 1 : 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="flex mb-1">
            <Check size={22} className="text-gold" />
          </motion.span>
        )}
        <motion.span key={count} initial={{ scale: reduce ? 1 : 1.16 }} animate={{ scale: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="text-4xl font-bold text-gold-soft leading-none">{count}</motion.span>
        <span className="text-sm text-cream/60 mt-1 px-3">{done ? 'تقبّل الله — دوس تبدأ من جديد' : `من ${target} · دوس مع كل مرة`}</span>
      </motion.button>
      </div>
    </section>
  )
}

// لوحة المزامنة: كود سري انت اللي بتختاره، والبيانات بتتشفّر على الجهاز قبل ما تطلع
function SyncPanel({ diary, saved, onMerge, onLinkedChange }) {
  const [meta, setMeta] = useState(() => loadSyncMeta())
  const [code, setCode] = useState('')
  const [showCode, setShowCode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [err, setErr] = useState(null)
  const fileRef = useRef(null)

  const doSync = async (m) => {
    if (!m) return
    setBusy(true); setErr(null); setMsg(null)
    try {
      const remote = await pullState(m)
      const merged = mergeStates({ diary, saved }, remote && remote.state)
      onMerge(merged)
      await pushState(m, merged)
      const next = { ...m, lastSync: new Date().toISOString() }
      saveSyncMeta(next); setMeta(next)
      setMsg(`تمّت المزامنة — الدفتر: ${toAr(merged.diary.length)} إدخال، وآياتك: ${toAr(merged.saved.length)}`)
    } catch (e) {
      setErr(e && e.message ? e.message : 'حصلت مشكلة في المزامنة، جرّب تاني')
    } finally { setBusy(false) }
  }

  const connect = async () => {
    const c = code.trim()
    if (c.length < 8) { setErr('اختار كود أطول شوية (8 حروف على الأقل) — الكود ده هو اللي بيحمي بياناتك'); return }
    setBusy(true); setErr(null)
    try {
      const m = await connectWithCode(c)
      saveSyncMeta(m); setMeta(m); setCode('')
      if (onLinkedChange) onLinkedChange(true)
      await doSync(m)
    } catch (e) {
      setErr(e && e.message ? e.message : 'مش قادر أربط الجهاز')
      setBusy(false)
    }
  }

  const disconnect = () => {
    clearSyncMeta(); setMeta(null); setMsg(null); setErr(null)
    if (onLinkedChange) onLinkedChange(false)
    setMsg('اتفصل الجهاز — بياناتك اللي على الجهاز زي ما هي')
  }

  const doExport = () => {
    downloadBackup({ diary, saved })
    setMsg('نزّلنا نسخة من دفترك وآياتك كملف — تقدر تحتفظ بيها أو تحطها على جهاز تاني')
  }

  const doImport = async (file) => {
    if (!file) return
    setErr(null); setMsg(null)
    try {
      const incoming = await readBackupFile(file)
      const merged = mergeStates({ diary, saved }, incoming)
      onMerge(merged)
      setMsg(`اتضاف من الملف: الدفتر بقى ${toAr(merged.diary.length)} إدخال، وآياتك ${toAr(merged.saved.length)}`)
    } catch (e) {
      setErr(e && e.message ? e.message : 'الملف مش مقروء')
    }
  }

  const last = meta && meta.lastSync ? new Date(meta.lastSync).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : null

  return (
    <section className="mt-12 rounded-3xl glass p-5 sm:p-6">
      <h3 className="font-display font-bold text-xl flex items-center gap-2 mb-2"><CloudMoon size={20} className="text-gold" /> زامن بين أجهزتك</h3>
      <p className="text-cream/65 text-sm leading-7">
        دفترك وآياتك محفوظين على الجهاز ده لوحده. لو عايز تلاقيهم على موبايل تاني أو لابتوب، اربط الأجهزة بكود سري انت اللي بتختاره —
        البيانات بتتشفّر على جهازك قبل ما تطلع، ومحدش بيشوفها غيرك.
      </p>

      {!syncConfigured && (
        <p className="mt-4 rounded-2xl bg-night-3/70 ring-1 ring-gold/25 px-4 py-3 text-sm text-gold-soft leading-7">
          المزامنة السحابية لسه محتاجة مفتاح المشروع من صاحب الموقع. لحد ساعتها، النسخة الاحتياطية بملف شغالة وممكن تنقل بيها دفترك وجهاز تاني.
        </p>
      )}

      {syncConfigured && !meta && (
        <div className="mt-4">
          <label htmlFor="sync-code" className="block text-sm text-cream/70 mb-2">كود المزامنة (اكتب نفس الكود على كل أجهزتك)</label>
          <div className="flex flex-wrap gap-2">
            <input id="sync-code" type={showCode ? 'text' : 'password'} value={code} onChange={(e) => setCode(e.target.value)}
              autoComplete="off" spellCheck={false} placeholder="مثال: قمر وردة ٢٠٢٦"
              className="flex-1 min-w-[200px] rounded-full bg-night/70 ring-1 ring-white/15 px-4 py-3 text-cream placeholder:text-cream/35 min-h-[52px]" />
            <button onClick={connect} disabled={busy} className="rounded-full px-6 py-3 bg-gold text-night font-bold min-h-[52px] disabled:opacity-60">
              {busy ? 'باريط…' : 'اربط'}
            </button>
          </div>
          <button onClick={() => setShowCode(v => !v)} className="mt-2 text-xs text-cream/55 underline">
            {showCode ? 'خبّي الكود' : 'وريني الكود وأنا بكتب'}
          </button>
          <p className="mt-3 text-xs text-cream/45 leading-6">الكود مش بيتحفظ على أي سيرفر ومفيش استرجاع لو نسيته — خزّنه في مكان آمن.</p>
        </div>
      )}

      {syncConfigured && meta && (
        <div className="mt-4 rounded-2xl bg-night/50 p-4">
          <p className="text-sm text-cream/70">متصل بكود: <span className="font-mono text-gold-soft">{meta.code}</span></p>
          <p className="text-xs text-cream/50 mt-1">{last ? `آخر مزامنة: ${last}` : 'لسه ما اتعملتش مزامنة'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => doSync(meta)} disabled={busy} className="rounded-full px-5 py-3 bg-gold text-night font-bold min-h-[48px] disabled:opacity-60">
              {busy ? 'باريط…' : 'زامن دلوقتي'}
            </button>
            <button onClick={disconnect} className="rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 min-h-[48px]">افصل الجهاز</button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={doExport} className="inline-flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 min-h-[48px]">
          <Download size={17} /> نزّل نسخة احتياطية
        </button>
        <button onClick={() => fileRef.current && fileRef.current.click()} className="inline-flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 min-h-[48px]">
          <Download size={17} className="rotate-180" /> استورد نسخة
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden"
          onChange={(e) => { doImport(e.target.files && e.target.files[0]); e.target.value = '' }} />
      </div>

      {msg && <p className="mt-3 text-sm text-gold-soft" role="status">{msg}</p>}
      {err && <p className="mt-3 text-sm text-red-300" role="alert">{err}</p>}
    </section>
  )
}

// شيت آية اليوم: النص كامل + معناها + تلاوة + حفظ + مشاركة
function DailyVerseSheet({ verse, reciter, saved, onToggleSave, onShare, onClose }) {
  const reduce = useReducedMotion()
  const closeRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const t = setTimeout(() => closeRef.current?.focus(), 60)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t) }
  }, [onClose])
  if (!verse) return null
  return (
    <motion.div className="fixed inset-0 z-[70] flex items-center justify-center px-4 py-6"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.15 : 0.35 }}
      role="dialog" aria-modal="true" aria-label="آية النهارده">
      <button aria-label="اقفل" onClick={onClose} className="absolute inset-0 bg-night/85" style={{ backdropFilter: 'blur(6px)' }} />
      <motion.div initial={{ y: reduce ? 0 : 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduce ? 0.15 : 0.5, ease: 'easeOut' }}
        className="relative w-full max-w-lg rounded-3xl glass p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        <button ref={closeRef} onClick={onClose} aria-label="اقفل آية اليوم"
          className="absolute top-3 left-3 w-11 h-11 rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center">
          <X size={18} />
        </button>
        <p className="text-center text-gold font-display font-bold mb-4 mt-1">آية النهارده</p>
        <p className="font-quran text-center text-gold-soft" style={{ fontSize: 'clamp(1.4rem,4.6vw,2rem)', lineHeight: 2.15 }} dir="rtl">{verse.text}</p>
        <p className="text-center mt-4 text-cream/80 font-quran text-lg">{verse.surahName} · الآية {toAr(verse.ayah)}</p>
        <div className="mt-5 rounded-2xl bg-night/60 p-3">
          <audio controls src={audioFor(verse.audio, reciter)} preload="none" aria-label={`تلاوة الآية بصوت الشيخ ${reciterName(reciter)}`} />
          <p className="text-center text-sm text-cream/60 mt-2">تلاوة: {reciterName(reciter)}</p>
        </div>
        <div className="mt-5">
          <h3 className="text-gold font-semibold mb-2 flex items-center gap-2"><BookOpen size={18} /> معناها ببساطة</h3>
          <p className="text-cream/90" style={{ lineHeight: 2 }}>{verse.tafsir}</p>
          <p className="text-xs text-cream/55 mt-2">المصدر: التفسير الميسّر — مجمع الملك فهد</p>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={() => onToggleSave(verse)} aria-live="polite"
            className="flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-white/15 min-h-[52px]">
            {saved ? <BookmarkCheck size={19} className="text-gold" /> : <Bookmark size={19} />}
            {saved ? 'محفوظة في «آيات طمّنتني»' : 'احفظها في «آيات طمّنتني»'}
          </button>
          <button onClick={() => onShare(verse, null)} className="flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-gold/50 text-gold-soft min-h-[52px]">
            <Share2 size={19} /> شاركها صورة ستوري
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// شيت مشاركة الآية كصورة ستوري 1080×1920 — معاينة حقيقية + تنزيل + مشاركة لو المتصفح بيدعمها
function StoryShareSheet({ data, onClose }) {
  const reduce = useReducedMotion()
  const [state, setState] = useState({ status: 'working' })
  const closeRef = useRef(null)

  useEffect(() => {
    let alive = true
    let url = ''
    setState({ status: 'working' })
    renderStoryImage({ verse: data.verse, feelingLabel: data.feelingLabel })
      .then(({ blob, filename }) => {
        if (!alive) return
        url = URL.createObjectURL(blob)
        setState({ status: 'ready', blob, filename, url, canShare: canShareFiles(blob) })
      })
      .catch(() => { if (alive) setState({ status: 'error' }) })
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [data])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const t = setTimeout(() => closeRef.current?.focus(), 60)
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t) }
  }, [onClose])

  const doShare = async () => {
    try { await shareBlob(state.blob, state.filename, 'آية تطمّن قلبك — من «قلبك عامل ايه؟»') }
    catch { /* المستخدم قفل الشيت — مفيش حاجة نعملها */ }
  }

  return (
    <motion.div className="fixed inset-0 z-[70] flex items-center justify-center px-4 py-6"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.15 : 0.35 }}
      role="dialog" aria-modal="true" aria-label="صورة الآية جاهزة للمشاركة">
      <button aria-label="اقفل" onClick={onClose} className="absolute inset-0 bg-night/85" style={{ backdropFilter: 'blur(6px)' }} />
      <motion.div initial={{ y: reduce ? 0 : 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduce ? 0.15 : 0.5, ease: 'easeOut' }}
        className="relative w-full max-w-md rounded-3xl glass p-5 max-h-[92vh] overflow-y-auto">
        <button ref={closeRef} onClick={onClose} aria-label="اقفل صورة المشاركة"
          className="absolute top-3 left-3 w-11 h-11 rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center z-10">
          <X size={18} />
        </button>
        <p className="text-center text-gold-soft font-display font-bold text-xl mt-1 mb-1">صورتك جاهزة</p>
        <p className="text-center text-cream/65 text-sm mb-4">مقاس الستوري ١٠٨٠×١٩٢٠ — فيها الآية ومرجعها وعلامة الموقع</p>

        {state.status === 'working' && (
          <div className="h-64 rounded-2xl bg-night/60 ring-1 ring-white/10 flex flex-col items-center justify-center gap-3" aria-live="polite">
            <motion.span animate={reduce ? {} : { rotate: 360 }} transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
              className="w-9 h-9 rounded-full border-2 border-gold/30 border-t-gold" />
            <p className="text-cream/70">بنجهّز الصورة…</p>
          </div>
        )}

        {state.status === 'error' && (
          <div className="rounded-2xl bg-night/60 ring-1 ring-white/10 p-5 text-center" aria-live="polite">
            <p className="text-cream/85 mb-2">معلش، المتصفح ده مش راضي يولّد الصورة.</p>
            <p className="text-cream/60 text-sm">جرّب تفتح الموقع من كروم أو سفاري، أو احفظ الآية من الشاشة نفسها.</p>
          </div>
        )}

        {state.status === 'ready' && (
          <>
            <div className="rounded-2xl overflow-hidden ring-1 ring-gold/30 bg-night flex items-center justify-center">
              <img src={state.url} alt="صورة الآية بحجم الستوري" className="block w-full h-auto max-h-[58vh] object-contain" />
            </div>
            <div className="mt-5 space-y-3">
              <motion.button whileTap={{ scale: 0.97 }} onClick={() => downloadBlob(state.blob, state.filename)}
                className="w-full flex items-center justify-center gap-2 rounded-full px-6 py-4 bg-gold text-night font-bold min-h-[56px]">
                <Download size={20} /> نزّل الصورة على جهازك
              </motion.button>
              {state.canShare && (
                <motion.button whileTap={{ scale: 0.97 }} onClick={doShare}
                  className="w-full flex items-center justify-center gap-2 rounded-full px-6 py-4 bg-night-3 ring-1 ring-gold/50 text-gold-soft font-bold min-h-[56px]">
                  <Share2 size={20} /> شاركها على طول
                </motion.button>
              )}
              <p className="text-center text-cream/55 text-sm" style={{ lineHeight: 1.9 }}>
                لو الصورة فتحت لوحدها على الآيفون، اضغط عليها مطوّلاً واختار «حفظ في الصور».
              </p>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

function FeelingCard({ f, i, onPick, reduce }) {
  const [hov, setHov] = useState(false)
  const Icon = ICONS[f.icon] || Heart
  return (
    <motion.button onClick={() => onPick(f)}
      initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduce ? 0 : i * 0.06, duration: 0.6, ease: 'easeOut' }}
      whileHover={reduce ? undefined : { y: -4 }} whileTap={{ scale: 0.97 }}
      onHoverStart={() => setHov(true)} onHoverEnd={() => setHov(false)}
      onFocus={() => setHov(true)} onBlur={() => setHov(false)}
      className="rounded-3xl glass sheen-host group px-4 py-6 flex flex-col items-center gap-3 h-[178px] sm:h-[176px] justify-center"
      style={{
        transition: 'box-shadow .45s ease',
        boxShadow: hov
          ? `inset 0 0 0 2px ${f.color}, 0 16px 34px -16px ${f.color}80`
          : 'inset 0 0 0 1px rgba(255,255,255,.10), 0 0 0 rgba(0,0,0,0)',
      }}>
      <span className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 transition-transform duration-500 group-hover:scale-110"
        style={{ background: `${f.color}${hov ? '40' : '26'}`, color: f.color, transition: 'background .45s ease' }}>
        <Icon size={30} strokeWidth={1.7} />
      </span>
      <span className="text-lg sm:text-xl font-semibold px-1 font-display" style={{ lineHeight: 1.6 }}>{f.label}</span>
    </motion.button>
  )
}

// كروت المواقف بهدوء أكبر من كروت المشاعر: خلفية أغمق وأهدى، وأيقونة خطية بلون الموقف من غير توهج
function SituationCard({ s, i, onPick, reduce }) {
  const Icon = SIT_ICONS[s.icon] || Heart
  return (
    <motion.button onClick={() => onPick(s)}
      initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: reduce ? 0 : i * 0.05, duration: 0.6, ease: 'easeOut' }}
      whileTap={{ scale: 0.97 }}
      className="rounded-3xl bg-night-2/80 ring-1 ring-white/8 hover:ring-white/20 px-4 py-6 flex flex-col items-center gap-3 h-[150px] justify-center transition-shadow duration-500">
      <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 ring-1"
        style={{ background: 'rgba(255,255,255,.04)', color: s.color, boxShadow: `inset 0 0 0 1px ${s.color}30` }}>
        <Icon size={26} strokeWidth={1.6} />
      </span>
      <span className="text-base sm:text-lg font-semibold px-1 font-display" style={{ lineHeight: 1.6 }}>{s.label}</span>
    </motion.button>
  )
}

// شاشة المرسل: يختار شعور/موقف + اسم اللي هيبعتله + رسالة اختيارية → لينك هدية جاهز
function GiftSendScreen({ seed, onHome, reduce }) {
  const [kind, setKind] = useState(seed?.kind || 'feeling')
  const [selId, setSelId] = useState(seed?.id || FEELINGS[0].id)
  const [to, setTo] = useState('')
  const [msg, setMsg] = useState('')
  const [from, setFrom] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState(false)
  const list = kind === 'feeling' ? FEELINGS : SITUATIONS
  const seedPack = seed ? (seed.kind === 'situation' ? SITUATIONS.find(s => s.id === seed.id) : FEELINGS.find(f => f.id === seed.id)) : null

  const chooseKind = (k) => { setKind(k); setSelId((k === 'feeling' ? FEELINGS : SITUATIONS)[0].id); setLink('') }
  const make = () => {
    const name = cleanText(to, 30)
    if (!name) { setErr(true); return }
    setErr(false)
    const g = { to: name, k: kind === 'feeling' ? 'f' : 's', id: selId }
    const m = cleanText(msg, 140); if (m) g.msg = m
    const fr = cleanText(from, 30); if (fr) g.from = fr
    setLink(buildGiftLink(g)); setCopied(false)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 3000) } catch {}
  }
  const waText = encodeURIComponent(`يا ${cleanText(to, 30)}، حد بيحبك باعتلك طمأنينة من «قلبك عامل ايه؟» 💛\nافتح اللينك واسمع على مهلك:\n${link}`)
  const inputCls = 'w-full rounded-2xl bg-night px-4 py-4 text-lg outline-none ring-1 ring-white/10 focus:ring-gold/60 placeholder:text-cream/35 min-h-[56px]'

  return (
    <div className="pt-8 max-w-3xl mx-auto">
      <div className="text-center mb-8">
        <span className="mx-auto mb-4 w-14 h-14 rounded-full bg-gold/15 ring-1 ring-gold/40 flex items-center justify-center"><Gift size={28} className="text-gold" /></span>
        <h2 className="text-3xl font-bold font-display mb-2">ابعت طمأنينة لحد بتحبه</h2>
        <p className="text-cream/65 text-lg" style={{ lineHeight: 2 }}>اختار اللي يناسبه، واكتب اسمه — واللينك هيوصله بالهدية جواه، باسمه.</p>
        {seedPack && <p className="mt-3 inline-block rounded-full bg-night-3 ring-1 ring-gold/40 text-gold-soft px-4 py-1.5 text-sm">هنبدأ بنفس اللي سمعته: {seedPack.label} — وتقدر تغيّره من تحت</p>}
      </div>

      <div className="flex justify-center gap-3 mb-6" role="tablist" aria-label="نوع الهدية">
        {[['feeling', 'شعور بيعدّي بيه'], ['situation', 'موقف هو فيه']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => chooseKind(k)}
            className={`rounded-full px-6 py-3.5 font-bold min-h-[52px] transition ${kind === k ? 'bg-gold text-night' : 'bg-night-3 ring-1 ring-white/15'}`}>{label}</button>
        ))}
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mb-8">
        {list.map(p => (
          <button key={p.id} onClick={() => { setSelId(p.id); setLink('') }} aria-pressed={selId === p.id}
            className={`rounded-2xl px-3 py-3.5 min-h-[52px] text-base font-semibold font-display transition ${selId === p.id ? 'bg-gold/20 text-gold-soft ring-2 ring-gold' : 'bg-night-2 ring-1 ring-white/10 hover:ring-white/25'}`}>
            <span className="inline-block w-2.5 h-2.5 rounded-full ms-1.5 align-middle" style={{ background: p.color }} />{p.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="gift-to" className="block mb-2 text-cream/80 font-semibold">اسم اللي هتبعتله <span className="text-gold-soft">*</span></label>
          <input id="gift-to" value={to} onChange={e => { setTo(e.target.value); setErr(false); setLink('') }} maxLength={30}
            placeholder="مثال: أحمد" className={inputCls} />
          {err && <p className="mt-2 text-gold-soft">اكتب اسم اللي هتبعتله الأول — الهدية بتوصل باسمه.</p>}
        </div>
        <div>
          <label htmlFor="gift-msg" className="block mb-2 text-cream/80 font-semibold">رسالة منك <span className="text-cream/50 font-normal">(اختياري)</span></label>
          <input id="gift-msg" value={msg} onChange={e => { setMsg(e.target.value); setLink('') }} maxLength={140}
            placeholder="مثال: سمعتها وافتكرتك… ربنا يطمّن قلبك" className={inputCls} />
        </div>
        <div>
          <label htmlFor="gift-from" className="block mb-2 text-cream/80 font-semibold">اسمك <span className="text-cream/50 font-normal">(اختياري — هيظهر «من: اسمك»)</span></label>
          <input id="gift-from" value={from} onChange={e => { setFrom(e.target.value); setLink('') }} maxLength={30}
            placeholder="اسمك أو لقب يعرفه بيك" className={inputCls} />
        </div>
      </div>

      <div className="text-center mt-8">
        <motion.button whileTap={{ scale: 0.96 }} onClick={make} className="rounded-full px-8 py-4 bg-gold text-night font-bold text-lg min-h-[56px]">
          جهّز لينك الهدية
        </motion.button>
      </div>

      <AnimatePresence>
        {link && (
          <motion.div initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}
            className="mt-8 rounded-3xl glass p-5 sm:p-6">
            <p className="text-center text-gold-soft font-display font-bold text-lg mb-1">هديتك جاهزة</p>
            <p className="text-center text-cream/65 mb-4">اللينك نفسه فيه الهدية — اللي يفتحه هيلاقيها مستنياه باسمه.</p>
            <input readOnly value={link} dir="ltr" onFocus={e => e.target.select()} aria-label="لينك الهدية"
              className="w-full rounded-2xl bg-night px-4 py-3.5 text-sm text-left outline-none ring-1 ring-gold/40 text-cream/85 min-h-[52px]" />
            <div className="flex flex-wrap justify-center gap-3 mt-5">
              <a href={`https://wa.me/?text=${waText}`} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-6 py-3.5 bg-[#1FA855] text-white font-bold min-h-[52px]">
                <MessageCircle size={20} /> ابعتها واتساب
              </a>
              <motion.button whileTap={{ scale: 0.95 }} onClick={copy} aria-live="polite"
                className={`inline-flex items-center gap-2 rounded-full px-6 py-3.5 ring-1 font-bold min-h-[52px] transition ${copied ? 'bg-gold/20 ring-gold/70 text-gold-soft' : 'bg-night-3 ring-white/15'}`}>
                {copied ? <Check size={19} className="text-gold" /> : <Copy size={19} />} {copied ? 'اتنسخ — ابعته في أي مكان' : 'انسخ اللينك'}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="text-center mt-10">
        <button onClick={onHome} className="rounded-full px-7 py-4 bg-night-2 ring-1 ring-white/15 min-h-[56px]">ارجع للبداية</button>
      </div>
    </div>
  )
}

export default function App() {
  const reduce = useReducedMotion()
  const [giftData] = useState(() => parseGift()) // هدية واصلة في اللينك؟ بتتفتح قبل أي حاجة
  // صفحات البحث بتفتح الحزمة على طول: /?f=<id> (لو مفيش هدية في اللينك)
  const [deepFeeling] = useState(() => {
    try {
      const f = new URLSearchParams(window.location.search).get('f')
      return f ? FEELINGS.find(x => x.id === f) || null : null
    } catch { return null }
  })
  const [screen, setScreen] = useState(() => (giftData ? 'gift' : deepFeeling ? 'intensity' : 'home'))
  const [giftSeed, setGiftSeed] = useState(null) // حزمة جاهزة لشاشة الإرسال (من شاشة الحزمة)
  const [librarySeed, setLibrarySeed] = useState(null) // بلاي ليست مختارة من الرئيسية لشاشة المكتبة
  // القارئ المختار — بيتحفظ على الجهاز وبيسري على كل التلاوات (الحزم والهدايا والمكتبة)
  const [reciter, setReciter] = useState(() => {
    const v = load('qalbik.reciter', DEFAULT_RECITER)
    return RECITERS.some(r => r.id === v) ? v : DEFAULT_RECITER
  })
  const [sessionsDone, setSessionsDone] = useState(() => load('qalbik.sessions', 0))
  const [installEvent, setInstallEvent] = useState(null)
  const [installDismissed, setInstallDismissed] = useState(() => load('qalbik.installDismissed', false))
  const [showIosHelp, setShowIosHelp] = useState(false)
  const [standalone] = useState(() => isStandaloneMode())
  const [pack, setPack] = useState(deepFeeling) // حزمة شعور أو موقف — نفس الشاشات للاتنين
  const [intensity, setIntensity] = useState(null) // 'light' | 'heavy' | 'heaviest' للمشاعر بس
  const [sessionKeys, setSessionKeys] = useState([]) // مقاطع جلسة الاستماع الحالية بالترتيب
  const [sessionIdx, setSessionIdx] = useState(0)
  const [chainWait, setChainWait] = useState(false) // فاصل «لسه معاك…» بين مقطعين في جلسة تقيل أوي
  const [poolNote, setPoolNote] = useState(false) // اتعرضت كل مقاطع الشعور وبدأ الحوض من الأول
  const [breatheFast, setBreatheFast] = useState(false)
  const [seen, setSeen] = useState(() => load('qalbik.seen', {}))
  const [sentence, setSentence] = useState('')
  const [noMatch, setNoMatch] = useState(false)
  const [listening, setListening] = useState(false)
  const [checked, setChecked] = useState(null)
  const [showDeep, setShowDeep] = useState(false)
  const [diary, setDiary] = useState(() => load('qalbik.diary', []))
  const [savedVerses, setSavedVerses] = useState(() => load('qalbik.saved', []))
  const [large, setLarge] = useState(() => load('qalbik.large', false))
  const [par, setPar] = useState({ x: 0, y: 0 })
  // صورة الآية بحجم الستوري: { verse, feelingLabel } — بتفتح شيت فيه المعاينة والتنزيل
  const [story, setStory] = useState(null)
  // آية اليوم + عدّاد الأيام المتتالية (qalbik.streak)
  const [daily, setDaily] = useState(() => dailyVerseFor())
  const [syncOn, setSyncOn] = useState(() => Boolean(loadSyncMeta()))
  const [dailyOpen, setDailyOpen] = useState(false)
  const [streak, setStreak] = useState(() => load('qalbik.streak', null))

  // حدث تثبيت الـ PWA: بنحتفظ بيه ونعرض زرارنا احنا في الوقت المناسب
  useEffect(() => {
    const onBIP = (e) => { e.preventDefault(); setInstallEvent(e) }
    window.addEventListener('beforeinstallprompt', onBIP)
    return () => window.removeEventListener('beforeinstallprompt', onBIP)
  }, [])
  useEffect(() => { save('qalbik.sessions', sessionsDone) }, [sessionsDone])
  useEffect(() => { save('qalbik.reciter', reciter) }, [reciter])
  useEffect(() => {
    setStreak((prev) => {
      const next = bumpStreak(prev)
      if (!prev || prev.last !== next.last || prev.count !== next.count) save('qalbik.streak', next)
      return next
    })
  }, [])
  // لو التطبيق فاضل مفتوح لحد ما اليوم يتغيّر: بنحدّث آية اليوم والعدّاد أول ما يرجع للواجهة
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return
      setDaily(dailyVerseFor())
      setStreak((prev) => {
        const next = bumpStreak(prev)
        if (!prev || prev.last !== next.last || prev.count !== next.count) save('qalbik.streak', next)
        return next
      })
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => { document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh) }
  }, [])

  useEffect(() => { save('qalbik.diary', diary) }, [diary])
  useEffect(() => { save('qalbik.saved', savedVerses) }, [savedVerses])
  useEffect(() => { save('qalbik.seen', seen) }, [seen])
  useEffect(() => {
    save('qalbik.large', large)
    document.documentElement.style.fontSize = large ? '20px' : '16px'
    return () => { document.documentElement.style.fontSize = '16px' }
  }, [large])

  // اختيار مقاطع الجلسة من حوض الشعور حسب الشدة — من غير تكرار لحد ما الحوض يخلص
  const chooseSession = (f, level, seenMap) => {
    const sorted = poolSorted(f)
    let heard = Array.isArray(seenMap[f.id]) ? seenMap[f.id] : []
    let reset = false
    let unseen = sorted.filter(p => !heard.includes(p.key))
    if (unseen.length === 0) { heard = []; unseen = sorted; reset = true }
    let keys
    if (level === 'light') keys = [unseen[0].key]
    else if (level === 'heavy') keys = [unseen[Math.floor(unseen.length / 2)].key]
    else {
      const longest = unseen[unseen.length - 1].key
      const rest = unseen.filter(p => p.key !== longest)
      keys = rest.length ? [longest, rest[rest.length - 1].key] : [longest]
    }
    const nextSeen = { ...seenMap, [f.id]: [...heard, ...keys.filter(k => !heard.includes(k))] }
    return { keys, nextSeen, reset }
  }

  const startSession = (f, level, seenMap, fast = false) => {
    const { keys, nextSeen, reset } = chooseSession(f, level, seenMap)
    setSeen(nextSeen)
    setSessionKeys(keys); setSessionIdx(0); setChainWait(false)
    setPoolNote(reset); setIntensity(level); setChecked(null); setShowDeep(false)
    setBreatheFast(fast); setScreen('breathe')
    return nextSeen
  }

  // اختيار شعور → شاشة الشدة الأول (المقاطع بتتحدد من هناك)
  const pick = (f) => { setPack(f); setIntensity(null); setChecked(null); setShowDeep(false); setNoMatch(false); setPoolNote(false); setScreen('intensity') }
  // اختيار موقف → تنفّس على طول من غير شدة
  const pickSituation = (s) => {
    setPack(s); setIntensity(null); setSessionKeys([s.passageKey]); setSessionIdx(0); setChainWait(false)
    setChecked(null); setShowDeep(false); setNoMatch(false); setPoolNote(false); setBreatheFast(false); setScreen('breathe')
  }
  const chooseIntensity = (level) => { if (pack) startSession(pack, level, seen) }
  // «اسمع مقطع تاني»: نفس الشعور ونفس الشدة، والمقطع الجاي اللي لسه ما اتسمعش
  const anotherPassage = () => { if (pack) startSession(pack, intensity || 'heavy', seen, true) }

  useEffect(() => {
    if (screen !== 'breathe') return
    const t = setTimeout(() => setScreen('pack'), reduce ? 600 : breatheFast ? 1800 : 4200)
    return () => clearTimeout(t)
  }, [screen, reduce, breatheFast])

  // تسلسل «تقيل أوي»: فاصل هادي وبعدين المقطع التاني بيبدأ لوحده
  useEffect(() => {
    if (!chainWait) return
    const t = setTimeout(() => { setChainWait(false); setSessionIdx(i => i + 1) }, reduce ? 500 : 2600)
    return () => clearTimeout(t)
  }, [chainWait, reduce])
  const onPassageComplete = () => { if (sessionIdx < sessionKeys.length - 1) setChainWait(true) }

  const submitSentence = () => { const f = matchFeeling(sentence); if (f) pick(f); else setNoMatch(true) }

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { alert('المتصفح ده مش بيدعم الإدخال بالصوت — اكتب جملة أو اختار شعورك من الكروت'); return }
    const rec = new SR()
    rec.lang = 'ar-EG'; rec.interimResults = false
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript
      setSentence(text); setListening(false)
      const f = matchFeeling(text); if (f) pick(f); else setNoMatch(true)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    setListening(true); rec.start()
  }

  const speak = (pk) => {
    try {
      const keys = sessionKeys.length ? sessionKeys : [pk.passageKey]
      const meanings = keys.flatMap(k => (getPassage(k)?.ayat || []).map(a => a.tafsir)).join(' ')
      const hadithPart = pk.hadith ? `. وحديث نبوي: ${pk.hadith.text}` : ''
      const u = new SpeechSynthesisUtterance(`معاني الآيات: ${meanings}${hadithPart}. والدعاء: ${pk.dua.text}`)
      u.lang = 'ar-EG'; u.rate = 0.92
      speechSynthesis.cancel(); speechSynthesis.speak(u)
    } catch {}
  }

  const answerCheck = (ans) => {
    setChecked(ans)
    setSessionsDone(n => (typeof n === 'number' ? n : 0) + 1)
    if (ans === 'worse') setShowDeep(true)
    const isSit = pack.kind === 'situation'
    setDiary(d => [{
      id: Date.now(), date: new Date().toISOString(),
      kind: isSit ? 'situation' : 'feeling',
      feelingId: isSit ? null : pack.id, situationId: isSit ? pack.id : null,
      label: pack.label, intensity: isSit ? null : intensity, helped: ans,
    }, ...d].slice(0, 120))
  }

  const isSaved = (ref) => savedVerses.some(s => (s.kind || 'verse') === 'verse' && s.ref === ref)
  const toggleSave = (v, label) => setSavedVerses(s => isSaved(v.ref) ? s.filter(x => !((x.kind || 'verse') === 'verse' && x.ref === v.ref)) : [{ kind: 'verse', ref: v.ref, label, date: new Date().toISOString() }, ...s])
  const isPassageSaved = (key) => savedVerses.some(s => s.kind === 'passage' && s.key === key)
  const toggleSavePassage = ({ key, label, refLabel }) => setSavedVerses(s => isPassageSaved(key) ? s.filter(x => !(x.kind === 'passage' && x.key === key)) : [{ kind: 'passage', key, label, refLabel, date: new Date().toISOString() }, ...s])
  // دمج نتيجة المزامنة/الاستيراد في نفس مفاتيح التخزين القديمة (qalbik.diary / qalbik.saved)
  const applyMerged = ({ diary: d, saved: sv }) => {
    if (Array.isArray(d)) setDiary(d)
    if (Array.isArray(sv)) setSavedVerses(sv)
  }
  const goHome = () => { try { speechSynthesis.cancel() } catch {}; setScreen('home'); setPack(null); setIntensity(null); setSessionKeys([]); setSentence(''); setNoMatch(false); window.scrollTo({ top: 0 }) }
  // فتح شاشة إرسال الهدية — اختيارياً بنفس حزمة شاشة الطمأنينة الحالية
  const openGiftSend = (seedPack) => {
    setGiftSeed(seedPack ? { kind: seedPack.kind === 'situation' ? 'situation' : 'feeling', id: seedPack.id } : null)
    setScreen('gift-send'); window.scrollTo({ top: 0 })
  }
  // الخروج من شاشة الهدية الواصلة: بنشيل باراميتر الهدية من اللينك وبنرجع للرئيسية
  const leaveGift = () => { try { window.history.replaceState({}, '', window.location.pathname) } catch {}; goHome() }
  // تثبيت التطبيق: حدث المتصفح لو موجود، وتعليمات آيفون لو سفاري iOS
  const installable = !standalone && (!!installEvent || isIOSDevice())
  const doInstall = async () => {
    if (installEvent) {
      try { installEvent.prompt(); const r = await installEvent.userChoice; if (r?.outcome === 'accepted') setInstallEvent(null) } catch {}
    } else if (isIOSDevice()) setShowIosHelp(h => !h)
  }
  const dismissInstall = () => { setInstallDismissed(true); save('qalbik.installDismissed', true); setShowIosHelp(false) }
  const showInstallBanner = installable && !installDismissed && sessionsDone >= 1
  const heroParallax = (e) => {
    if (reduce || e.pointerType !== 'mouse') return
    setPar({ x: (e.clientX / window.innerWidth - 0.5) * 10, y: (e.clientY / window.innerHeight - 0.5) * 8 })
  }
  const feelingOf = (id) => FEELINGS.find(f => f.id === id)
  const situationOf = (id) => SITUATIONS.find(s => s.id === id)
  const packColorOf = (e) => (e.kind === 'situation' ? situationOf(e.situationId)?.color : feelingOf(e.feelingId)?.color) || GOLD
  const openStory = (verse, feelingLabel) => setStory({ verse, feelingLabel, id: Date.now() })
  const openLibrary = (plId) => { setLibrarySeed(plId || null); setScreen('library'); window.scrollTo({ top: 0 }) }
  const navItems = [
    { id: 'home', label: 'الرئيسية', Icon: Home, active: !['diary', 'saved', 'library'].includes(screen), go: goHome },
    { id: 'library', label: 'المكتبة', Icon: Headphones, active: screen === 'library', go: () => openLibrary(null) },
    { id: 'diary', label: 'دفتري', Icon: CalendarHeart, active: screen === 'diary', go: () => setScreen('diary') },
    { id: 'saved', label: 'آيات طمّنتني', short: 'آياتي', Icon: Bookmark, active: screen === 'saved', go: () => setScreen('saved') },
  ]

  return (
    <div className="min-h-screen relative overflow-x-hidden text-cream" style={{ background: 'radial-gradient(1200px 700px at 50% -10%, #16263F 0%, #0B1426 55%)', fontFamily: 'var(--font-ui)' }}>
      <Ornament className="fixed top-24 -right-16 w-64 h-64 opacity-[0.05] pointer-events-none" />
      <Ornament className="fixed bottom-10 -left-20 w-80 h-80 opacity-[0.04] pointer-events-none" />
      <div aria-hidden="true" className="fixed -top-44 left-1/2 -translate-x-1/2 w-[900px] max-w-none h-[480px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(ellipse, rgba(201,162,75,.07) 0%, transparent 65%)' }} />
      <div aria-hidden="true" className="fixed -bottom-24 -right-24 w-[560px] max-w-none h-[380px] rounded-full pointer-events-none" style={{ background: 'radial-gradient(ellipse, rgba(22,38,63,.6) 0%, transparent 70%)' }} />

      <header className="relative z-10 max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-4">
        <button onClick={goHome} className="flex items-center gap-2 text-gold font-bold text-xl min-h-[48px] font-display">
          <Heart size={22} fill={GOLD} className="text-gold" /> قلبك عامل ايه؟
        </button>
        <div className="flex items-center gap-2">
          {installable && (
            <button onClick={doInstall} className="flex items-center gap-1.5 rounded-full px-4 py-2.5 ring-1 ring-gold/50 text-gold-soft bg-night-2 min-h-[48px]" aria-label="ثبّت التطبيق على موبايلك">
              <Download size={18} /> <span className="hidden sm:inline">ثبّت التطبيق</span>
            </button>
          )}
          <button onClick={() => setLarge(l => !l)} className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 ring-1 transition min-h-[48px] ${large ? 'bg-gold text-night font-bold' : 'bg-night-2 ring-white/15'}`} aria-pressed={large} aria-label="خط كبير واستماع">
            <Type size={18} /> <span className="hidden sm:inline">خط كبير واستماع</span>
          </button>
          <button onClick={() => setScreen('saved')} className="rounded-full bg-night-2 ring-1 ring-white/15 min-h-[48px] min-w-[48px] flex items-center justify-center" aria-label="آيات طمّنتني">
            <Bookmark size={19} className={savedVerses.length ? 'text-gold' : ''} />
          </button>
          <button onClick={() => setScreen('diary')} className="rounded-full bg-night-2 ring-1 ring-white/15 min-h-[48px] min-w-[48px] flex items-center justify-center" aria-label="دفتر مشاعري">
            <CalendarHeart size={19} />
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 pb-40">
        {showIosHelp && (
          <div className="max-w-3xl mx-auto mt-2 mb-6 rounded-3xl glass p-5 sm:p-6 relative">
            <button onClick={() => setShowIosHelp(false)} aria-label="اقفل التعليمات" className="absolute top-3 left-3 w-11 h-11 rounded-full bg-night-3 ring-1 ring-white/15 flex items-center justify-center"><X size={18} /></button>
            <p className="font-display font-bold text-lg mb-2">تثبيت التطبيق على آيفون</p>
            <ol className="text-cream/80 space-y-1.5 pe-2" style={{ lineHeight: 2 }}>
              <li>١ — وانت في متصفح سفاري، دوس زرار «مشاركة» اللي تحت.</li>
              <li>٢ — اختار «إضافة إلى الشاشة الرئيسية».</li>
              <li>٣ — دوس «إضافة»… وهتلاقي «قلبك» على شاشتك، بيفتح حتى من غير نت.</li>
            </ol>
          </div>
        )}
        <AnimatePresence mode="wait">

          {screen === 'home' && (
            <motion.div key="home" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12, transition: SCREEN_OUT }} transition={SCREEN_IN}>
              <div className="text-center pt-8 sm:pt-14 pb-10 relative" onPointerMove={heroParallax} onPointerLeave={() => setPar({ x: 0, y: 0 })}>
                <motion.div aria-hidden="true" animate={{ x: par.x * 1.6, y: par.y * 1.6 }} transition={{ duration: 1.4, ease: 'easeOut' }} className="absolute inset-0 pointer-events-none flex items-start justify-center">
                  <motion.div animate={reduce ? {} : { opacity: [0.55, 0.9, 0.55], scale: [1, 1.06, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-[min(78vw,430px)] h-[min(78vw,430px)] rounded-full blur-3xl -mt-6"
                    style={{ background: 'radial-gradient(circle, rgba(201,162,75,.16) 0%, rgba(201,162,75,.05) 45%, transparent 70%)' }} />
                </motion.div>
                <motion.div animate={{ x: par.x, y: par.y }} transition={{ duration: 1.4, ease: 'easeOut' }} className="relative">
                  <p className="text-gold-soft/90 text-lg sm:text-xl mb-4 font-display">{greetingNow()}، وأهلاً بيك</p>
                  <Ornament className="w-20 h-20 mx-auto mb-6 opacity-70" />
                  <h1 className="font-display font-bold" style={{ fontSize: 'clamp(2.4rem, 7vw, 4.2rem)', lineHeight: 1.4 }}>قلبك عامل <span className="shimmer-gold">ايه؟</span></h1>
                  <p className="mt-4 text-xl sm:text-2xl text-cream/75" style={{ lineHeight: 1.9 }}>قُلّنا حاسس بإيه… وخُد اللي يطمّن قلبك من القرآن والسنة</p>
                </motion.div>
              </div>

              {daily && (
                <Reveal>
                  <section className="max-w-3xl mx-auto mb-8 rounded-3xl glass p-5 sm:p-6 relative overflow-hidden">
                    <Ornament className="absolute -top-8 -left-8 w-28 h-28 opacity-[0.06] pointer-events-none" />
                    <div className="relative flex items-center justify-between gap-3 mb-4 flex-wrap">
                      <p className="text-gold font-display font-bold flex items-center gap-2"><Sun size={19} /> آية النهارده</p>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-night-3 ring-1 ring-gold/40 px-3 py-1.5 text-sm text-gold-soft">
                        <Flame size={15} className="text-gold" />
                        {streak && streak.count > 1 ? `${daysWord(streak.count)} ورا بعض` : 'أول يوم في السلسلة'}
                      </span>
                    </div>
                    <p className="relative font-quran text-center text-gold-soft" style={{ fontSize: 'clamp(1.3rem,4.3vw,1.85rem)', lineHeight: 2.1 }} dir="rtl">{daily.text}</p>
                    <p className="relative text-center text-cream/70 mt-3 font-quran">{daily.surahName} · الآية {toAr(daily.ayah)}</p>
                    <div className="relative mt-5 flex flex-wrap justify-center gap-3">
                      <button onClick={() => setDailyOpen(true)} className="rounded-full px-6 py-3.5 bg-gold text-night font-bold min-h-[52px]">
                        اقراها كاملة واسمعها
                      </button>
                      <button onClick={() => openStory(daily, null)} className="inline-flex items-center gap-2 rounded-full px-5 py-3.5 bg-night-3 ring-1 ring-gold/50 text-gold-soft font-semibold min-h-[52px]">
                        <Share2 size={19} /> شاركها صورة
                      </button>
                    </div>
                    {streak && streak.best > 1 && (
                      <p className="relative text-center text-cream/50 text-sm mt-3">أطول سلسلة ليك: {daysWord(streak.best)}</p>
                    )}
                  </section>
                </Reveal>
              )}

              {showInstallBanner && (
                <motion.div initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }}
                  className="max-w-3xl mx-auto mb-10 rounded-3xl glass p-5 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-start relative">
                  <span className="w-12 h-12 shrink-0 rounded-full bg-gold/15 ring-1 ring-gold/40 flex items-center justify-center"><Download size={24} className="text-gold" /></span>
                  <div className="flex-1">
                    <p className="font-display font-bold text-lg">خلّي «قلبك عامل ايه؟» على موبايلك</p>
                    <p className="text-cream/70" style={{ lineHeight: 1.9 }}>ثبّته كتطبيق وافتحه في أي وقت — حتى من غير نت.</p>
                  </div>
                  <button onClick={doInstall} className="rounded-full px-6 py-3.5 bg-gold text-night font-bold min-h-[52px] shrink-0">ثبّت التطبيق</button>
                  <button onClick={dismissInstall} aria-label="مش دلوقتي" className="absolute top-2 left-2 w-11 h-11 rounded-full flex items-center justify-center text-cream/60 hover:text-cream"><X size={18} /></button>
                </motion.div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {FEELINGS.map((f, i) => (
                  <FeelingCard key={f.id} f={f} i={i} onPick={pick} reduce={reduce} />
                ))}
              </div>

              <div className="mt-14">
                <h2 className="text-center font-display font-bold text-2xl sm:text-3xl mb-2">ولا انت في موقف معين؟</h2>
                <p className="text-center text-cream/65 mb-7 text-lg">مواقف بنعدّي بيها كلنا… ولكل موقف كلام من ربنا يطبطب عليك فيه</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  {SITUATIONS.map((s, i) => (
                    <SituationCard key={s.id} s={s} i={i} onPick={pickSituation} reduce={reduce} />
                  ))}
                </div>
              </div>

              <div className="mt-14">
                <h2 className="text-center font-display font-bold text-2xl sm:text-3xl mb-2">ولا عايز تسمع على طول؟</h2>
                <p className="text-center text-cream/65 mb-7 text-lg">مكتبة السكينة — بلاي ليستس جاهزة على وقتك، شغّل وسيب الآيات تمشي ورا بعضها</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                  {PLAYLISTS.map((x, i) => {
                    const Icon = PL_ICONS[x.icon] || Headphones
                    return (
                      <motion.button key={x.id} onClick={() => openLibrary(x.id)}
                        initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: reduce ? 0 : i * 0.05, duration: 0.6, ease: 'easeOut' }}
                        whileTap={{ scale: 0.97 }}
                        className="rounded-3xl glass px-4 py-6 flex flex-col items-center gap-2.5 min-h-[168px] justify-center hover:ring-gold/40 ring-1 ring-white/10 transition">
                        <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: `${x.color}26`, color: x.color }}>
                          <Icon size={26} strokeWidth={1.6} />
                        </span>
                        <span className="text-base sm:text-lg font-semibold font-display" style={{ lineHeight: 1.6 }}>{x.title}</span>
                        <span className="text-sm text-cream/55">{toAr(x.keys.length)} مقاطع · {fmtTime(playlistSeconds(x, reciter))} بصوت {reciterName(reciter)}</span>
                      </motion.button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-10 max-w-3xl mx-auto rounded-3xl glass p-5 sm:p-6">
                <p className="text-center text-cream/80 mb-4 text-lg">أو قُلّنا بجملة واحدة… بصوتك أو بالكتابة</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input value={sentence} onChange={e => setSentence(e.target.value)} onKeyDown={e => e.key === 'Enter' && submitSentence()}
                    placeholder="مثال: أنا خايف من الامتحان ومش عارف أنام" className="flex-1 rounded-2xl bg-night px-4 py-4 text-lg outline-none ring-1 ring-white/10 focus:ring-gold/60 placeholder:text-cream/35 min-h-[56px]" aria-label="اكتب حاسس بإيه" />
                  <div className="flex gap-3">
                    <button onClick={startVoice} className={`flex items-center gap-2 rounded-2xl px-5 py-4 font-semibold min-h-[56px] ${listening ? 'bg-red-900 animate-pulse' : 'bg-night-3 ring-1 ring-white/15'}`}>
                      <Mic size={20} /> {listening ? 'بسمعك…' : 'قول بصوتك'}
                    </button>
                    <button onClick={submitSentence} className="flex items-center gap-2 rounded-2xl px-5 py-4 font-bold min-h-[56px] bg-gold text-night">
                      <Send size={19} className="-scale-x-100" /> طمّني
                    </button>
                  </div>
                </div>
                {noMatch && <p className="mt-4 text-center text-gold-soft">سمعتك، ومش متأكد من شعورك بالظبط — اختار أقرب كارت من فوق وهو هيوصّلك للي يطمّنك.</p>}
              </div>

              <div className="mt-8 max-w-3xl mx-auto rounded-3xl glass p-6 sm:p-7 text-center">
                <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-gold/15 ring-1 ring-gold/40 flex items-center justify-center"><Gift size={24} className="text-gold" /></span>
                <h3 className="font-display font-bold text-xl mb-2">ابعت طمأنينة لحد بتحبه</h3>
                <p className="text-cream/70 mb-5 max-w-md mx-auto" style={{ lineHeight: 2 }}>في حد في بالك دلوقتي؟ ابعتله مقطع يطمّنه باسمه — اللينك بيوصله والهدية جواه.</p>
                <button onClick={() => openGiftSend(null)} className="rounded-full px-7 py-4 bg-gold text-night font-bold min-h-[56px]">ابعتلهم اللي يطمّنهم</button>
              </div>

              <p className="mt-10 text-center text-cream/55 text-sm max-w-xl mx-auto" style={{ lineHeight: 2 }}>
                كل آية هنا من المصحف بالرسم العثماني والتشكيل الكامل، وكل حديث بمصدره ودرجته — والمحتوى معدّ ومراجع، مش متولّد تلقائياً.
                ولو شعورك تقيل ومستمر من فترة، الكلام مع حد بتثق فيه أو مختص خطوة مهمة جنب اللي هنا.
              </p>
            </motion.div>
          )}

          {screen === 'intensity' && pack && (
            <motion.div key="intensity" className="min-h-[70vh] flex flex-col items-center justify-center text-center pt-10"
              initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12, transition: SCREEN_OUT }} transition={SCREEN_IN}>
              <p className="text-xl text-cream/75 mb-2 font-display">سمعتك… انت حاسس إنك <span style={{ color: pack.color }} className="font-bold">{pack.label}</span></p>
              <h2 className="font-display font-bold mb-3" style={{ fontSize: 'clamp(2rem, 6vw, 3.2rem)', lineHeight: 1.5 }}>تقيل عليك قد ايه؟</h2>
              <p className="text-cream/60 mb-10 text-lg">اختار على مهلك — وكل اختيار هيسمّعك مقطع لسه ما سمعتوش</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl">
                {['light', 'heavy', 'heaviest'].map((level, i) => {
                  const sorted = poolSorted(pack)
                  const heard = Array.isArray(seen[pack.id]) ? seen[pack.id] : []
                  const unseen = sorted.filter(p => !heard.includes(p.key))
                  const eff = unseen.length ? unseen : sorted
                  const est = level === 'light' ? eff[0].seconds
                    : level === 'heavy' ? eff[Math.floor(eff.length / 2)].seconds
                    : eff[eff.length - 1].seconds + (eff.length > 1 ? eff[eff.length - 2].seconds : 0)
                  return (
                    <motion.button key={level} onClick={() => chooseIntensity(level)}
                      initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: reduce ? 0 : i * 0.09, duration: 0.6, ease: 'easeOut' }}
                      whileTap={{ scale: 0.97 }}
                      className="rounded-3xl glass px-5 py-8 flex flex-col items-center gap-2 min-h-[168px] justify-center hover:ring-gold/50 ring-1 ring-white/10 transition">
                      <span className="flex gap-1.5 mb-1" aria-hidden="true">
                        {[0, 1, 2].map(n => (
                          <span key={n} className="w-2.5 h-2.5 rounded-full" style={{ background: n <= i ? GOLD : 'rgba(255,255,255,.15)' }} />
                        ))}
                      </span>
                      <span className="font-display font-bold text-2xl">{INTENSITIES[level].label}</span>
                      <span className="text-cream/70" style={{ lineHeight: 1.9 }}>{INTENSITIES[level].desc}</span>
                      <span className="text-sm text-gold-soft">{fmtDur(est)} تلاوة</span>
                    </motion.button>
                  )
                })}
              </div>
              <button onClick={goHome} className="mt-10 rounded-full px-6 py-3 bg-night-2 ring-1 ring-white/15 min-h-[52px]">رجوع</button>
            </motion.div>
          )}

          {screen === 'breathe' && pack && (
            <motion.div key="breathe" className="min-h-[70vh] flex flex-col items-center justify-center text-center relative"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN}>
              <motion.div animate={reduce ? {} : { opacity: [0.25, 0.7, 0.25] }} transition={{ duration: 4, ease: 'easeInOut' }}
                className="absolute inset-0 pointer-events-none rounded-full blur-3xl" style={{ background: `radial-gradient(circle at center, ${pack.color}33 0%, rgba(201,162,75,.12) 45%, transparent 70%)` }} />
              <p className="relative text-2xl text-cream/85 mb-3 font-display">{pack.kind === 'situation'
                ? <>سمعتك… وانت في موقف: <span style={{ color: pack.color }} className="font-bold">{pack.label}</span></>
                : <>سمعتك… انت حاسس إنك <span style={{ color: pack.color }} className="font-bold">{pack.label}</span></>}</p>
              <p className="relative text-cream/60 mb-10">خد نفس على مهلك…</p>
              <motion.div animate={reduce ? {} : { scale: [1, 1.35, 1] }} transition={{ duration: 4, ease: 'easeInOut' }}
                className="relative w-44 h-44 rounded-full flex items-center justify-center ring-2 ring-gold"
                style={{ background: 'radial-gradient(circle, rgba(201,162,75,.28) 0%, rgba(201,162,75,.05) 70%)' }}>
                <Heart size={40} className="text-gold" fill={GOLD} />
              </motion.div>
              <button onClick={() => setScreen('pack')} className="relative mt-12 rounded-full px-6 py-3 bg-night-2 ring-1 ring-white/15 min-h-[52px]">أنا جاهز، ورّيني اللي يطمّني</button>
            </motion.div>
          )}

          {screen === 'pack' && pack && (
            <motion.div key="pack" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN} className="pt-6 space-y-8 max-w-3xl mx-auto">
              <div className="text-center">
                <p className="text-xl text-cream/80 font-display">{pack.kind === 'situation'
                  ? <>وانت في موقف: <span className="font-bold" style={{ color: pack.color }}>{pack.label}</span>… ربنا معاك وبيقولك:</>
                  : <>للي حاسس إنه <span className="font-bold" style={{ color: pack.color }}>{pack.label}</span>… ربنا بيقولك:</>}</p>
                {intensity && (
                  <p className="mt-3 inline-block rounded-full bg-night-3 ring-1 ring-white/10 px-4 py-1.5 text-sm text-cream/70">
                    مستوى اليوم: <span className="text-gold-soft font-semibold">{INTENSITIES[intensity].label}</span>
                    {sessionKeys.length > 1 && <> · جلستك مقطعين ورا بعض ({toAr(sessionIdx + 1)} من {toAr(sessionKeys.length)})</>}
                  </p>
                )}
                {poolNote && (
                  <p className="mt-3 text-gold-soft/90 text-base">سمعت كل مقاطع الشعور ده قبل كده — هنبدأ الحوض من الأول، وربنا يطمّنك في كل مرة.</p>
                )}
                {large && (
                  <div>
                    <button onClick={() => speak(pack)} className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-3 bg-night-3 ring-1 ring-gold/50 text-gold-soft min-h-[52px]">
                      <Volume2 size={20} /> اسمع المعنى والحديث والدعاء بصوت عالي
                    </button>
                  </div>
                )}
              </div>

              <Reveal delay={0.05}>
                <div className="space-y-8">
                  {sessionKeys.slice(0, sessionIdx + 1).map((k, i) => (
                    <PassageBlock key={`${k}-${i}`} passageKey={k} feelingLabel={pack.label}
                      saved={isPassageSaved(k)} onToggleSave={toggleSavePassage} onShare={openStory}
                      autoStart={i > 0} onComplete={i === sessionIdx ? onPassageComplete : undefined}
                      reciter={reciter} onReciterChange={setReciter} />
                  ))}
                  <AnimatePresence>
                    {chainWait && (
                      <motion.div key="chain-sep" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }}
                        className="text-center py-8">
                        <motion.div animate={reduce ? {} : { scale: [1, 1.3, 1] }} transition={{ duration: 2.6, ease: 'easeInOut' }}
                          className="w-16 h-16 mx-auto rounded-full flex items-center justify-center ring-2 ring-gold mb-4"
                          style={{ background: 'radial-gradient(circle, rgba(201,162,75,.25) 0%, rgba(201,162,75,.04) 70%)' }}>
                          <Heart size={24} className="text-gold" fill={GOLD} />
                        </motion.div>
                        <p className="font-display text-2xl text-gold-soft">لسه معاك…</p>
                        <p className="text-cream/60 mt-2">المقطع اللي بعده جاي — خد نفس على مهلك</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>

              {pack.hadith && (
              <Reveal delay={0.18}>
              <section className="rounded-3xl glass px-5 py-8 sm:px-8">
                <h3 className="text-gold font-semibold mb-3 text-lg font-display">وحديث نبوي يطمّنك</h3>
                <p className="font-quran text-xl sm:text-2xl text-cream" style={{ lineHeight: 2.1 }}>{pack.hadith.text}</p>
                <p className="text-sm text-cream/60 mt-3">{pack.hadith.source}</p>
              </section>
              </Reveal>
              )}

              <Reveal delay={0.3}><DhikrCounter dhikr={pack.dhikr} dua={pack.dua} key={`${pack.kind || 'feeling'}-${pack.id}`} /></Reveal>

              <Reveal delay={0.42}>
              <section className="rounded-3xl glass px-5 py-8 sm:px-8 ring-1 ring-gold/40">
                <h3 className="font-semibold mb-2 flex items-center gap-2 text-gold-soft font-display text-lg"><HandHeart size={20} /> خطوة صغيرة دلوقتي</h3>
                <p className="text-lg text-cream/90" style={{ lineHeight: 2 }}>{pack.action}</p>
              </section>
              </Reveal>

              <AnimatePresence>
                {showDeep && (
                  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={SCREEN_IN}>
                    {pack.deepPassageKey
                      ? <PassageBlock passageKey={pack.deepPassageKey} feelingLabel={pack.label} saved={isPassageSaved(pack.deepPassageKey)} onToggleSave={toggleSavePassage} onShare={openStory} showDeep reciter={reciter} onReciterChange={setReciter} />
                      : <VerseBlock verseRef={pack.deepRef} feelingLabel={pack.label} saved={isSaved(pack.deepRef)} onToggleSave={(v) => toggleSave(v, pack.label)} onShare={openStory} showDeep reciter={reciter} onReciterChange={setReciter} />}
                  </motion.div>
                )}
              </AnimatePresence>

              {!checked ? (
                <section className="text-center pt-2 pb-4">
                  <p className="text-2xl font-bold mb-5 font-display">حاسس أحسن؟</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button onClick={() => answerCheck('yes')} className="rounded-full px-7 py-4 font-bold bg-gold text-night min-h-[56px]">أيوه، الحمد لله</button>
                    <button onClick={() => answerCheck('same')} className="rounded-full px-7 py-4 bg-night-3 ring-1 ring-white/15 min-h-[56px]">زي ما أنا</button>
                    <button onClick={() => answerCheck('worse')} className="rounded-full px-7 py-4 bg-night-3 ring-1 ring-white/15 min-h-[56px]">لسه تقيل عليّا</button>
                  </div>
                </section>
              ) : (
                <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, ease: 'easeOut' }} className="text-center pt-2 pb-4 space-y-4">
                  <p className="text-xl text-cream/85 flex items-center justify-center gap-2"><Check className="text-gold" /> اتسجل في دفترك — ربنا يطمّن قلبك دايماً</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    {pack.kind !== 'situation' && (
                      <button onClick={anotherPassage} className="rounded-full px-6 py-3 bg-gold text-night font-bold min-h-[52px]">اسمع مقطع تاني</button>
                    )}
                    <button onClick={() => openGiftSend(pack)} className="inline-flex items-center gap-2 rounded-full px-6 py-3 bg-night-3 ring-1 ring-gold/50 text-gold-soft min-h-[52px]"><Gift size={19} /> ابعت اللي سمعته ده لحد</button>
                    {checked === 'same' && !showDeep && (
                      <button onClick={() => setShowDeep(true)} className="rounded-full px-6 py-3 bg-night-3 ring-1 ring-gold/50 text-gold-soft min-h-[52px]">ورّيني آية تانية أعمق</button>
                    )}
                    <button onClick={goHome} className="inline-flex items-center gap-2 rounded-full px-7 py-4 bg-night-2 ring-1 ring-white/15 min-h-[56px]"><Home size={19} /> ارجع للبداية</button>
                  </div>
                </motion.section>
              )}
            </motion.div>
          )}

          {screen === 'gift' && giftData && (
            <motion.div key="gift" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN} className="pt-8 max-w-3xl mx-auto space-y-8">
              <div className="text-center">
                <Ornament className="w-16 h-16 mx-auto mb-5 opacity-70" />
                <h2 className="font-display font-bold" style={{ fontSize: 'clamp(1.9rem, 5.5vw, 3rem)', lineHeight: 1.5 }}>يا {giftData.to}،</h2>
                <p className="mt-3 text-xl text-cream/85" style={{ lineHeight: 2 }}>حد بيحبك باعتلك دي عشان حاسس بيك</p>
                {giftData.from && <p className="mt-2 text-gold-soft text-lg">من: {giftData.from}</p>}
                {giftData.msg && (
                  <div className="mt-6 max-w-xl mx-auto rounded-3xl glass px-6 py-5">
                    <p className="text-lg text-cream/90" style={{ lineHeight: 2 }}>«{giftData.msg}»</p>
                  </div>
                )}
                <p className="mt-7 text-cream/70 text-lg">وسايبلك الآيات دي تطمّنك — شغّلها واسمعها على مهلك:</p>
              </div>

              <Reveal delay={0.05}>
                <PassageBlock passageKey={giftData.pack.passageKey} feelingLabel={giftData.pack.label}
                  saved={isPassageSaved(giftData.pack.passageKey)} onToggleSave={toggleSavePassage} onShare={openStory}
                  reciter={reciter} onReciterChange={setReciter} />
              </Reveal>

              <Reveal delay={0.18}><DhikrCounter dhikr={giftData.pack.dhikr} dua={giftData.pack.dua} /></Reveal>

              <section className="text-center pt-2 pb-4">
                <div className="flex flex-wrap justify-center gap-3">
                  <button onClick={leaveGift} className="rounded-full px-7 py-4 font-bold bg-gold text-night min-h-[56px]">شكراً، وصلت</button>
                  <button onClick={leaveGift} className="rounded-full px-7 py-4 bg-night-3 ring-1 ring-gold/50 text-gold-soft min-h-[56px]">وانت، قلبك عامل ايه؟</button>
                </div>
                <p className="mt-4 text-cream/55 text-sm">الهدية دي اتبعتتلك بلينك خاص — من غير حساب ومن غير ما حد يشوف حاجة عنك.</p>
              </section>
            </motion.div>
          )}

          {screen === 'gift-send' && (
            <motion.div key="gift-send" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN}>
              <GiftSendScreen seed={giftSeed} onHome={goHome} reduce={reduce} />
            </motion.div>
          )}

          {screen === 'library' && (
            <motion.div key="library" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN}>
              <LibraryScreen seedId={librarySeed} reciter={reciter} onReciterChange={setReciter} onHome={goHome} reduce={reduce} />
            </motion.div>
          )}

          {screen === 'diary' && (
            <motion.div key="diary" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN} className="pt-8 max-w-3xl mx-auto">
              <h2 className="text-3xl font-bold text-center mb-2 font-display">دفتر مشاعري</h2>
              <p className="text-center text-cream/60 mb-8">{syncOn ? 'محفوظ مشفّر على أجهزتك — ومحدش بيشوفه غيرك' : 'محفوظ على جهازك بس — محدش بيشوفه غيرك'}</p>
              {diary.length === 0 ? (
                <p className="text-center text-cream/60 py-16">لسه فاضي… أول ما تعدّي بحزمة طمأنينة وتجاوب «حاسس أحسن؟» هتلاقي يومك متسجل هنا.</p>
              ) : (
                <div className="space-y-3">
                  {diary.map((e, i) => {
                    // إدخالات قديمة من غير kind/intensity بتتعرض عادي (شعور، من غير شارة شدة)
                    const sub = e.kind === 'situation' ? 'موقف حياة' : e.intensity && INTENSITIES[e.intensity] ? `الشدة: ${INTENSITIES[e.intensity].label}` : null
                    return (
                      <Reveal key={e.id} delay={i * 0.07}>
                      <div className="flex items-center gap-4 rounded-2xl glass px-5 py-4">
                        <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: packColorOf(e) }} />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-lg font-display flex flex-wrap items-center gap-2">{e.label}
                            {sub && <span className="text-xs font-normal rounded-full bg-night-3 ring-1 ring-gold/30 text-gold-soft px-2.5 py-1">{sub}</span>}
                          </p>
                          <p className="text-sm text-cream/55">{new Date(e.date).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })} · {new Date(e.date).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}</p>
                        </div>
                        <span className={`text-sm rounded-full px-3 py-1.5 shrink-0 ${e.helped === 'yes' ? 'bg-gold/20 text-gold-soft' : 'bg-night-3 text-cream/70'}`}>
                          {e.helped === 'yes' ? 'ارتحت' : e.helped === 'same' ? 'زي ما أنا' : 'كان تقيل'}
                        </span>
                      </div>
                      </Reveal>
                    )
                  })}
                </div>
              )}
              <SyncPanel diary={diary} saved={savedVerses} onMerge={applyMerged} onLinkedChange={setSyncOn} />
              <div className="text-center mt-10"><button onClick={goHome} className="rounded-full px-7 py-4 bg-night-2 ring-1 ring-white/15 min-h-[56px]">ارجع للبداية</button></div>
            </motion.div>
          )}

          {screen === 'saved' && (
            <motion.div key="saved" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: SCREEN_OUT }} transition={SCREEN_IN} className="pt-8 max-w-3xl mx-auto">
              <h2 className="text-3xl font-bold text-center mb-2 font-display">آيات طمّنتني</h2>
              <p className="text-center text-cream/60 mb-8">آياتك اللي ريّحتك — ارجعلها في أي وقت</p>
              {savedVerses.length === 0 ? (
                <p className="text-center text-cream/60 py-16">لسه مفيش آيات محفوظة… من أي حزمة طمأنينة دوس «احفظها في آيات طمّنتني».</p>
              ) : (
                <div className="space-y-8">
                  {savedVerses.map((s, i) => (<Reveal key={s.kind === 'passage' ? `p-${s.key}` : `v-${s.ref}`} delay={i * 0.08}>{s.kind === 'passage'
                    ? (getPassage(s.key) ? <PassageBlock key={s.key} passageKey={s.key} feelingLabel={s.label} saved onToggleSave={toggleSavePassage} onShare={openStory} reciter={reciter} onReciterChange={setReciter} /> : null)
                    : (getVerse(s.ref) ? <VerseBlock key={s.ref} verseRef={s.ref} feelingLabel={s.label} saved onToggleSave={(vv) => toggleSave(vv, s.label)} onShare={openStory} reciter={reciter} onReciterChange={setReciter} /> : null)}</Reveal>))}
                </div>
              )}
              <SyncPanel diary={diary} saved={savedVerses} onMerge={applyMerged} onLinkedChange={setSyncOn} />
              <div className="text-center mt-10"><button onClick={goHome} className="rounded-full px-7 py-4 bg-night-2 ring-1 ring-white/15 min-h-[56px]">ارجع للبداية</button></div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      <nav aria-label="التنقل الرئيسي" className="fixed bottom-4 inset-x-0 z-50 flex justify-center px-3 pointer-events-none">
        <div className="glass pointer-events-auto rounded-full p-1.5 flex items-center gap-1">
          {navItems.map(({ id, label, short, Icon, active, go }) => (
            <button key={id} onClick={go} aria-current={active ? 'page' : undefined} aria-label={label}
              className={`relative flex items-center gap-1.5 sm:gap-2 rounded-full px-2.5 sm:px-5 min-h-[52px] font-display text-[13px] min-[420px]:text-sm sm:text-base whitespace-nowrap ${active ? 'text-gold-soft' : 'text-cream/70'}`}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-gold/15 ring-1 ring-gold/50" transition={{ duration: 0.5, ease: 'easeOut' }} />}
              <Icon size={19} className="relative z-10 shrink-0" />
              <span className="relative z-10 hidden min-[420px]:inline">{label}</span>
              <span className="relative z-10 min-[420px]:hidden">{short || label}</span>
            </button>
          ))}
        </div>
      </nav>

      <AnimatePresence>
        {story && <StoryShareSheet key={story.id} data={story} onClose={() => setStory(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {dailyOpen && daily && (
          <DailyVerseSheet verse={daily} reciter={reciter} saved={isSaved(daily.ref)}
            onToggleSave={(v) => toggleSave(v, 'آية النهارده')} onShare={openStory} onClose={() => setDailyOpen(false)} />
        )}
      </AnimatePresence>

      <footer className="relative z-10 border-t border-white/5 pt-6 pb-32 text-center text-sm text-cream/50 px-4" style={{ lineHeight: 2 }}>
        قلبك عامل ايه؟ — نصوص القرآن من المصحف الإلكتروني (alquran.cloud · الرسم العثماني)، التفسير: التفسير الميسّر، التلاوات: مشاري راشد العفاسي ومحمود خليل الحصري ومحمد صديق المنشاوي وماهر المعيقلي، والأحاديث بمصادرها المذكورة مع كل حديث.
      </footer>
    </div>
  )
}
