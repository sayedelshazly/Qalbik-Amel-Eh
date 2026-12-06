import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// خطوط مثبّتة محلياً في البناء (fontsource) — بتشتغل أوفلاين ومن غير أي طلب خارجي وقت التشغيل
import '@fontsource/el-messiri/arabic-400.css'
import '@fontsource/el-messiri/arabic-500.css'
import '@fontsource/el-messiri/arabic-600.css'
import '@fontsource/el-messiri/arabic-700.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-300.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import '@fontsource/amiri-quran/arabic-400.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
