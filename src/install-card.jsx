// كارت تثبيت التطبيق — نسختين للمعاينة المحلية (?card=a / ?card=b)
// الشكل النهائي هيفضل نسخة واحدة بعد ما يتختار، وأشيل التانية والتوجيه بالباراميتر.
// التنسيق في design-v2.css تحت «9. كارت التثبيت».
import { motion } from 'framer-motion'

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
// المسافات جوه علامات التنصيص مش بتتكسر (nbsp) عشان «ايه؟» متقفش لوحدها في أول سطر على ٣٢٠
const TITLE = 'خلّي «قلبك\u00a0عامل\u00a0ايه؟» على موبايلك'
const SUB = 'ثبّته كتطبيق وافتحه من غير نت.'

function IconDownload({ size = 18 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} {...STROKE} aria-hidden="true">
      <path d="M12 3.6v10.1" />
      <path d="M8.4 10.2 12 13.8l3.6-3.6" />
      <path d="M4.6 15.3v2.9a2.2 2.2 0 0 0 2.2 2.2h10.4a2.2 2.2 0 0 0 2.2-2.2v-2.9" />
    </svg>
  )
}

function IconClose() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" {...STROKE} aria-hidden="true">
      <path d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6" />
    </svg>
  )
}

function IconArrow() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" {...STROKE} aria-hidden="true">
      <path d="M19 12H5.6" />
      <path d="m11.2 5.8-5.6 6.2 5.6 6.2" />
    </svg>
  )
}

const fade = (reduce) => ({
  initial: { opacity: 0, y: reduce ? 0 : 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: 'easeOut' },
})

// نسخة أ — بطاقة بترويسة: أيقونة وعنوان، خط فاصل، السطر الأهدى، وبعدهم زرار ذهبي مرتّب. القفل في ركن الكارت.
function CardA({ onInstall, onDismiss, reduce }) {
  return (
    <motion.div className="qk-install qk-install--a glass" {...fade(reduce)}>
      <button onClick={onDismiss} aria-label="مش دلوقتي" className="qk-install-x"><IconClose /></button>
      <div className="qk-install-head">
        <span className="qk-install-icon" aria-hidden="true"><IconDownload /></span>
        <p className="qk-install-title">{TITLE}</p>
      </div>
      <p className="qk-install-sub">{SUB}</p>
      <div className="qk-install-foot">
        <button onClick={onInstall} className="qk-install-btn">ثبّت التطبيق</button>
      </div>
    </motion.div>
  )
}

// نسخة ب — بطاقة مضغوطة: أيقونة وسطرين جنبها، والإجراء رابط ذهبي هادي تحتيها. القفل في نفس ركن الكارت.
function CardB({ onInstall, onDismiss, reduce }) {
  return (
    <motion.div className="qk-install qk-install--b glass" {...fade(reduce)}>
      <button onClick={onDismiss} aria-label="مش دلوقتي" className="qk-install-x"><IconClose /></button>
      <span className="qk-install-icon" aria-hidden="true"><IconDownload size={17} /></span>
      <div className="qk-install-body">
        <p className="qk-install-title">{TITLE}</p>
        <p className="qk-install-sub">{SUB}</p>
        <button onClick={onInstall} className="qk-install-link">ثبّت التطبيق<IconArrow /></button>
      </div>
    </motion.div>
  )
}

export function InstallCard({ onInstall, onDismiss, reduce }) {
  const variant = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('card') === 'b' ? 'b' : 'a'
  const Card = variant === 'b' ? CardB : CardA
  return <Card onInstall={onInstall} onDismiss={onDismiss} reduce={reduce} />
}
