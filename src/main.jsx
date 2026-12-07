import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// خطوط مثبّتة محلياً في البناء (fontsource) — بتشتغل أوفلاين ومن غير أي طلب خارجي وقت التشغيل
import '@fontsource/el-messiri/400.css'
import '@fontsource/el-messiri/500.css'
import '@fontsource/el-messiri/600.css'
import '@fontsource/el-messiri/700.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-300.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import '@fontsource/amiri-quran/arabic-400.css'
import './index.css'
import './design-v2.css'
import App from './App.jsx'

// design v2: art direction for the landing screen (?dir=b)
try {
  if (new URLSearchParams(window.location.search).get('dir') === 'b') document.documentElement.dataset.dir = 'b'
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// تسجيل الـ Service Worker (PWA) — على http(s) بس وفي بناء الإنتاج بس،
// ولو فشل أو المتصفح مش بيدعمه الموقع بيكمل عادي من غير أي خطأ.
// وده بيخلي فتح نسخة الـ zip من file:// شغالة زي ما هي (من غير SW).
try {
  if (import.meta.env.PROD && 'serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {})
    })
  }
} catch {}
