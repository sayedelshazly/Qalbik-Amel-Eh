// كارت تثبيت التطبيق — نسخة واحدة: أيقونة والكلام جنبها، السطر الأهدى تحت العنوان،
// زرار ذهبي هادي بالسهم، والقفل في ركن الكارت العلوي. التنسيق في design-v2.css تحت «9. كارت التثبيت».
import { motion } from 'framer-motion'

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
// المسافات جوه علامات التنصيص مش بتتكسر (nbsp) عشان «ايه؟» متقفش لوحدها في أول سطر على ٣٢٠
const TITLE = 'خلّي «قلبك\u00a0عامل\u00a0ايه؟» على موبايلك'
const SUB = 'ثبّته كتطبيق وافتحه من غير نت.'

function IconDownload({ size = 17 }) {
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
    <svg viewBox="0 0 24 24" width={15} height={15} {...STROKE} aria-hidden="true">
      <path d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6" />
    </svg>
  )
}

function IconArrow() {
  return (
    <svg viewBox="0 0 24 24" width={15} height={15} {...STROKE} aria-hidden="true">
      <path d="M19 12H5.6" />
      <path d="m11.2 5.8-5.6 6.2 5.6 6.2" />
    </svg>
  )
}

export function InstallCard({ onInstall, onDismiss, reduce }) {
  return (
    <motion.div
      className="qk-install glass"
      initial={{ opacity: 0, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    >
      <button onClick={onDismiss} aria-label="مش دلوقتي" className="qk-install-x"><IconClose /></button>
      <span className="qk-install-icon" aria-hidden="true"><IconDownload /></span>
      <div className="qk-install-body">
        <p className="qk-install-title">{TITLE}</p>
        <p className="qk-install-sub">{SUB}</p>
        <button onClick={onInstall} className="qk-install-cta">ثبّت التطبيق<IconArrow /></button>
      </div>
    </motion.div>
  )
}
