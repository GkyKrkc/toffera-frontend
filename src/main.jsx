import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import "./index.css"
// 2026-09-03, Gökay: "<i class="fa-solid fa-car"></i> bu ikon paketi neden
// gözükmüyor bağımlılık yüklemek gerekiyor sanırım" — eskiden (bkz.
// index.html'deki KALDIRILAN <link> notu) Font Awesome sadece bir CDN
// <link>'i (cdnjs.cloudflare.com) ile yükleniyordu; kod/klasör yapısında
// GERÇEK bir bağımlılık YOKTU. CDN'in neden görünmediği canlıda
// doğrulanamadı (erişim kodu arkasında) ama harici bir CDN'e bağımlı
// kalmak (ad-blocker/bölgesel engel/ağ sorunu ihtimaline karşı) KIRILGAN —
// bu yüzden Font Awesome artık GERÇEK bir npm bağımlılığı
// (`@fortawesome/fontawesome-free`) olarak eklendi, CSS'i burada import
// edilip Vite tarafından projenin KENDİ build çıktısına gömülüyor (aynı
// origin'den servis ediliyor, harici bir istek YOK). index.html'deki eski
// CDN <link>'i bu yüzden kaldırıldı.
import "@fortawesome/fontawesome-free/css/all.min.css"
import App from "./App.jsx"
import { ErrorBoundary } from "./components/ErrorBoundary.jsx"

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
