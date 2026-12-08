// الأقسام اللي تحت الرئيسية: «قولّنا» بالصوت، كارت الهدية، والفقرة التوضيحية.
// التنسيق كله في design-v2.css تحت «22. تحت الرئيسية».
import { motion, useReducedMotion } from 'framer-motion'
import { Mic, Send, Gift, Heart } from 'lucide-react'
import { MARK_PETALS, MARK_VIEWBOX } from './mark'

const TITLE = 'مش لاقي شعورك في الكروت؟'
const SUB = 'اكتب جملة واحدة، أو سجّلها بصوتك — وإحنا نوصّلك للي يطمّنك.'
const GIFT_TITLE = 'ابعت طمأنينة لحد بتحبه'
const GIFT_SUB = 'في حد في بالك دلوقتي؟ ابعتله مقطع يطمّنه باسمه — اللينك بيوصله والهدية جواه.'
const GIFT_CTA = 'ابعتلهم اللي يطمّنهم'

// الشمسة بخط أتخن من الأصل عشان تبان واضحة وهي صغيرة جوه المربع
function Mark() {
  return (
    <svg viewBox={MARK_VIEWBOX} aria-hidden="true" fill="none">
      <g className="qk-mark-spin" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="50" cy="50" r="46" strokeWidth="3" />
        {MARK_PETALS.map(({ d, rotate }) => (
          <path key={rotate} d={d} strokeWidth="5" transform={`rotate(${rotate} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="6" strokeWidth="3.6" />
      </g>
    </svg>
  )
}

// ظهور هادي وقت ما القسم يدخل الشاشة (مرة واحدة)
const rise = (reduce, delay = 0) => ({
  initial: { opacity: 0, y: reduce ? 0 : 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { delay: reduce ? 0 : delay, duration: 0.7, ease: 'easeOut' },
})

function Say({ sentence, setSentence, submitSentence, startVoice, listening, noMatch }) {
  const reduce = useReducedMotion()
  return (
    <motion.section {...rise(reduce)} className="qk-say glass" aria-labelledby="qk-say-title">
      <div className="qk-say-head">
        <span className="qk-say-mark"><Mark /></span>
        <div className="qk-say-headtext">
          <h2 id="qk-say-title" className="qk-say-title">{TITLE}</h2>
          <p className="qk-say-sub">{SUB}</p>
        </div>
      </div>

      <div className="qk-say-field">
        <input
          value={sentence}
          onChange={e => setSentence(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && submitSentence()}
          placeholder="مثال: خايف من الامتحان ومش بنام"
          aria-label="اكتب حاسس بإيه"
          autoComplete="off"
          className="qk-say-input"
        />
      </div>

      <div className="qk-say-actions">
        <button type="button" onClick={startVoice} aria-pressed={listening}
          className={`qk-btn qk-btn--mic${listening ? ' is-live' : ''}`}>
          <Mic size={17} /> {listening ? 'بسمعك…' : 'قول بصوتك'}
        </button>
        <button type="button" onClick={submitSentence} className="qk-btn qk-btn--go">
          طمّني <Send size={16} className="qk-btn-ico" />
        </button>
      </div>

      {noMatch && (
        <p className="qk-say-note">سمعتك، ومش متأكد من شعورك بالظبط — اختار أقرب كارت من فوق وهو هيوصّلك للي يطمّنك.</p>
      )}
    </motion.section>
  )
}

function GiftBlock({ onOpen }) {
  const reduce = useReducedMotion()
  return (
    <motion.section {...rise(reduce, 0.06)} className="qk-gift glass" aria-labelledby="qk-gift-title">
      <div className="qk-gift-body">
        <span className="qk-gift-mark"><Gift size={19} /></span>
        <div className="qk-gift-text">
          <h3 id="qk-gift-title" className="qk-gift-title">{GIFT_TITLE}</h3>
          <p className="qk-gift-sub">{GIFT_SUB}</p>
        </div>
      </div>
      <div className="qk-gift-foot">
        <button type="button" onClick={onOpen} className="qk-gift-cta">{GIFT_CTA} <Send size={15} className="qk-btn-ico" /></button>
        <span className="qk-gift-meta">دقيقة واحدة · من غير تحميل</span>
      </div>
    </motion.section>
  )
}

function Note() {
  const reduce = useReducedMotion()
  return (
    <motion.div {...rise(reduce, 0.1)} className="qk-note">
      <p className="qk-note-text">كل آية هنا من المصحف بالرسم العثماني والتشكيل الكامل، وكل حديث بمصدره ودرجته — والمحتوى معدّ ومراجع، مش متولّد تلقائياً.</p>
      <p className="qk-note-care"><Heart size={14} aria-hidden="true" /> <span>ولو شعورك تقيل ومستمر من فترة، الكلام مع حد بتثق فيه أو مختص خطوة مهمة جنب اللي هنا.</span></p>
    </motion.div>
  )
}

// الأقسام التلاتة ورا بعض في الرئيسية
export function HomeTail({ sentence, setSentence, submitSentence, startVoice, listening, noMatch, onGift }) {
  return (
    <div className="qk-tail">
      <Say sentence={sentence} setSentence={setSentence} submitSentence={submitSentence}
        startVoice={startVoice} listening={listening} noMatch={noMatch} />
      <GiftBlock onOpen={onGift} />
      <Note />
    </div>
  )
}

// سطر المصادر في الفوتر — أصغر من كلام المتن، وهادي
export function Sources() {
  return (
    <footer className="qk-src">
      <p className="qk-src-brand">قلبك عامل ايه؟</p>
      <p className="qk-src-line">
        <span className="qk-src-k">المصادر:</span> نصوص القرآن من المصحف الإلكتروني (alquran.cloud · الرسم العثماني) · التفسير: التفسير الميسّر · التلاوات: مشاري راشد العفاسي، أحمد بن علي العجمي، علي بن عبدالرحمن الحذيفي، محمد جبريل، محمد صديق المنشاوي، ماهر المعيقلي — والأحاديث بمصادرها المذكورة مع كل حديث.
      </p>
    </footer>
  )
}
