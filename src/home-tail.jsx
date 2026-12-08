// الأقسام اللي تحت الرئيسية: «قولّنا» بالصوت، كارت الهدية، وسطر المصادر.
// نسختين للمعاينة بالرقم — ?v=1 كروت هادية، ?v=2 أسطر خفيفة. التوجيه المؤقت بيتشال بعد ما يختار.
// كل التنسيق في design-v2.css تحت «22. تحت الرئيسية».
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
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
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

function SentenceField({ sentence, setSentence, submitSentence, children }) {
  return (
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
      {children}
    </div>
  )
}

function Say({ v, sentence, setSentence, submitSentence, startVoice, listening, noMatch }) {
  const reduce = useReducedMotion()
  const micLabel = listening ? 'بسمعك…' : 'قول بصوتك'
  return (
    <motion.section {...rise(reduce)} className={`qk-say qk-say--${v}${v === 1 ? ' glass' : ''}`} aria-labelledby="qk-say-title">
      <div className="qk-say-head">
        <span className="qk-say-mark"><Mark /></span>
        <div className="qk-say-headtext">
          <h2 id="qk-say-title" className="qk-say-title">{TITLE}</h2>
          <p className="qk-say-sub">{SUB}</p>
        </div>
      </div>

      {v === 1 ? (
        <>
        <SentenceField sentence={sentence} setSentence={setSentence} submitSentence={submitSentence} />
        <div className="qk-say-actions">
          <button type="button" onClick={startVoice} aria-pressed={listening}
            className={`qk-btn qk-btn--mic${listening ? ' is-live' : ''}`}>
            <Mic size={17} /> {micLabel}
          </button>
          <button type="button" onClick={submitSentence} className="qk-btn qk-btn--go">
            طمّني <Send size={16} className="qk-btn-ico" />
          </button>
        </div>
        </>
      ) : (
        <>
          <SentenceField sentence={sentence} setSentence={setSentence} submitSentence={submitSentence}>
            <button type="button" onClick={startVoice} aria-pressed={listening}
              aria-label={listening ? 'بسمعك…' : 'سجّل بصوتك'} className={`qk-mic${listening ? ' is-live' : ''}`}>
              <Mic size={18} />
            </button>
          </SentenceField>
          <div className="qk-say-foot">
            <button type="button" onClick={submitSentence} className="qk-btn qk-btn--go">
              طمّني <Send size={16} className="qk-btn-ico" />
            </button>
            <p className="qk-say-hint">{listening ? 'بسمعك… اتكلم على راحتك' : 'أو دوس المايك واتكلم'}</p>
          </div>
        </>
      )}

      {noMatch && (
        <p className="qk-say-note">سمعتك، ومش متأكد من شعورك بالظبط — اختار أقرب كارت من فوق وهو هيوصّلك للي يطمّنك.</p>
      )}
    </motion.section>
  )
}

function GiftBlock({ v, onOpen }) {
  const reduce = useReducedMotion()
  return (
    <motion.section {...rise(reduce, 0.06)} className={`qk-gift qk-gift--${v}${v === 1 ? ' glass' : ''}`} aria-labelledby="qk-gift-title">
      {v === 1 ? (
        <>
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
        </>
      ) : (
        <>
          <span className="qk-gift-mark"><Gift size={18} /></span>
          <div className="qk-gift-text">
            <h3 id="qk-gift-title" className="qk-gift-title">{GIFT_TITLE}</h3>
            <p className="qk-gift-sub">{GIFT_SUB}</p>
          </div>
          <button type="button" onClick={onOpen} className="qk-gift-go" aria-label={GIFT_CTA}><Send size={17} className="qk-btn-ico" /></button>
        </>
      )}
    </motion.section>
  )
}

function Note({ v }) {
  const reduce = useReducedMotion()
  return (
    <motion.div {...rise(reduce, 0.1)} className={`qk-note qk-note--${v}`}>
      <p className="qk-note-text">كل آية هنا من المصحف بالرسم العثماني والتشكيل الكامل، وكل حديث بمصدره ودرجته — والمحتوى معدّ ومراجع، مش متولّد تلقائياً.</p>
      <p className="qk-note-care"><Heart size={14} aria-hidden="true" /> <span>ولو شعورك تقيل ومستمر من فترة، الكلام مع حد بتثق فيه أو مختص خطوة مهمة جنب اللي هنا.</span></p>
    </motion.div>
  )
}

// الأقسام التلاتة ورا بعض في الرئيسية
export function HomeTail({ v = 1, sentence, setSentence, submitSentence, startVoice, listening, noMatch, onGift }) {
  return (
    <div className={`qk-tail qk-v${v}`}>
      <Say v={v} sentence={sentence} setSentence={setSentence} submitSentence={submitSentence}
        startVoice={startVoice} listening={listening} noMatch={noMatch} />
      <GiftBlock v={v} onOpen={onGift} />
      <Note v={v} />
    </div>
  )
}

// سطر المصادر في الفوتر — أصغر من كلام المتن، وهادي
export function Sources({ v = 1 }) {
  return (
    <footer className={`qk-src qk-src--${v}`}>
      <p className="qk-src-brand">قلبك عامل ايه؟</p>
      <p className="qk-src-line">
        <span className="qk-src-k">المصادر:</span> نصوص القرآن من المصحف الإلكتروني (alquran.cloud · الرسم العثماني) · التفسير: التفسير الميسّر · التلاوات: مشاري راشد العفاسي، محمود خليل الحصري، محمد صديق المنشاوي، ماهر المعيقلي — والأحاديث بمصادرها المذكورة مع كل حديث.
      </p>
    </footer>
  )
}
