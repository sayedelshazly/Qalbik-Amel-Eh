// علامة الموقع: شمسة ثمانية البتلات — بتترسم في كل مكان في الموقع (اللوجو، الزخارف، الكروت)
// نفس الرسم ده متكرر في Canvas صورة الستوري (src/share-story.js) وفي أيقونات التطبيق (public/icons).
const GOLD = '#C9A24B'

export const MARK_VIEWBOX = '0 0 100 100'
// بتلة واحدة طالعة من فوق، وبتتكرر كل ٤٥ درجة — قاعدة البتلة عند ٤٢ والسنّة عند ١٥
const PETAL = 'M50 42 C58 36 58 24 50 15 C42 24 42 36 50 42'
export const MARK_PETALS = Array.from({ length: 8 }, (_, i) => ({ d: PETAL, rotate: i * 45 }))

// كل شمسة في الموقع بتلف بنفس اللفة الهادية (٢٤ ثانية للفة، linear، CSS transform بس،
// وبتقف مع prefers-reduced-motion). المركز ٥٠/٥٠ في الـ viewBox = نص الرسمة نفسها،
// فكل شمسة بتلف حول نفسها مهما كان مقاسها. spin={false} لو احتجنا نسيب واحدة ساكنة.
export function SiteMark({ spin = true }) {
  return (
    <g className={spin ? 'qk-mark-spin' : undefined} stroke={GOLD} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* pathLength=100 عشان أي أنيميشن رسم بالـ stroke يقدر يستخدم نفس الأرقام لكل شكل */}
      <circle cx="50" cy="50" r="46" strokeWidth="0.7" pathLength="100" />
      {MARK_PETALS.map(({ d, rotate }) => (
        <path key={rotate} d={d} strokeWidth="1.2" transform={`rotate(${rotate} 50 50)`} pathLength="100" />
      ))}
      <circle cx="50" cy="50" r="5.5" strokeWidth="1.1" pathLength="100" />
    </g>
  )
}
