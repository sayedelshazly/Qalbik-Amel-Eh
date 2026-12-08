// الشريط العلوي — نسختين للمعاينة المحلية (?bar=a / ?bar=b)
// الشكل النهائي هيفضل نسخة واحدة بعد ما يتختار، وأشيل التانية والتوجيه بالباراميتر.
// التنسيق كله في design-v2.css تحت «4b. الشريط العلوي (v8)» عشان يفضل في نفس طبقة التصميم.
const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }

// القلب الذهبي: علامة الاسم — متدرّج ذهبي بحافة رقيقة، ومقاسه بـ em فبيكبر مع الخط
function HeartMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="qk-heart">
      <defs>
        <linearGradient id="qkHeart" x1="0.15" y1="0.1" x2="0.7" y2="0.95">
          <stop offset="0" stopColor="#F6E7BB" />
          <stop offset="0.42" stopColor="#D9B45F" />
          <stop offset="1" stopColor="#B08A3E" />
        </linearGradient>
      </defs>
      <path
        d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
        fill="url(#qkHeart)" stroke="#E3C98A" strokeOpacity="0.35" strokeWidth="0.6"
      />
    </svg>
  )
}

// تثبيت/تنزيل: صينية بسهم جوّاها
function IconInstall() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...STROKE} aria-hidden="true">
      <path d="M12 3.6v10.1" />
      <path d="M8.4 10.2 12 13.8l3.6-3.6" />
      <path d="M4.6 15.3v2.9a2.2 2.2 0 0 0 2.2 2.2h10.4a2.2 2.2 0 0 0 2.2-2.2v-2.9" />
    </svg>
  )
}

// مقاس الخط: «أ» صغيرة وجنبها «أ» كبيرة
function GlyphTextSize() {
  return (
    <span className="qk-glyph" aria-hidden="true">
      <span style={{ fontSize: 10, opacity: 0.78 }}>أ</span>
      <span style={{ fontSize: 17 }}>أ</span>
    </span>
  )
}

// آيات محفوظة: علامة مرجعية
function IconBookmark({ filled }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...STROKE} aria-hidden="true">
      <path d="M6.6 4.9h10.8a1 1 0 0 1 1 1v14.2l-6.4-4-6.4 4V5.9a1 1 0 0 1 1-1z"
        fill={filled ? 'currentColor' : 'none'} />
    </svg>
  )
}

// دفتري: تقويم جواه قلب
function IconDiary() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...STROKE} aria-hidden="true">
      <rect x="3.7" y="5.4" width="16.6" height="15" rx="3.2" />
      <path d="M8.2 3.6v3.3M15.8 3.6v3.3" />
      <path d="M12 17.3c-2-1.4-3-2.5-3-3.6a1.65 1.65 0 0 1 3-.95 1.65 1.65 0 0 1 3 .95c0 1.1-1 2.2-3 3.6z" />
    </svg>
  )
}

function buildItems({ large, setLarge, installable, doInstall, savedCount, onSaved, onDiary }) {
  return [
    installable && {
      key: 'install', label: 'ثبّت التطبيق على موبايلك', caption: 'ثبّت التطبيق',
      icon: <IconInstall />, onClick: doInstall,
    },
    {
      key: 'size', label: 'خط كبير واستماع', caption: 'خط كبير', pressed: large,
      icon: <GlyphTextSize />, onClick: () => setLarge((l) => !l),
    },
    {
      key: 'saved', label: 'آيات طمّنتني', caption: 'آياتي',
      icon: <IconBookmark filled={savedCount > 0} />, onClick: onSaved,
    },
    {
      key: 'diary', label: 'دفتر مشاعري', caption: 'دفتري',
      icon: <IconDiary />, onClick: onDiary,
    },
  ].filter(Boolean)
}

// نسخة أ — شريط واحد بسطح واحد: القلب والاسم في الأول، والأزرار دواير في الآخر
function BarA({ items, onHome }) {
  return (
    <header className="qk-bar">
      <div className="qk-barA">
        <button onClick={onHome} className="qk-brand" aria-label="قلبك عامل ايه؟ — الرئيسية">
          <HeartMark />
          <span className="qk-brand-name">قلبك عامل ايه؟</span>
        </button>
        <div className="qk-actions">
          {items.map((it) => (
            <button key={it.key} onClick={it.onClick} aria-label={it.label} aria-pressed={it.pressed} className="qk-ico">
              {it.icon}
              <span className="qk-ico-label">{it.caption}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}

// نسخة ب — القلب في ميدالية، والأزرار مجموعة واحدة مقسّمة (segmented) بدل دواير منفصلة
function BarB({ items, onHome }) {
  return (
    <header className="qk-bar">
      <div className="qk-barB">
        <button onClick={onHome} className="qk-brand" aria-label="قلبك عامل ايه؟ — الرئيسية">
          <span className="qk-medallion"><HeartMark /></span>
          <span className="qk-brand-name">قلبك عامل ايه؟</span>
        </button>
        <div className="qk-seg" role="group" aria-label="أدوات">
          {items.map((it) => (
            <button key={it.key} onClick={it.onClick} aria-label={it.label} aria-pressed={it.pressed} className="qk-seg-btn">
              {it.icon}
              <span className="qk-seg-label">{it.caption}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}

export function TopBar(props) {
  const items = buildItems(props)
  const variant = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('bar') === 'b' ? 'b' : 'a'
  const Bar = variant === 'b' ? BarB : BarA
  return <Bar items={items} onHome={props.onHome} />
}
