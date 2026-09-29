// ─────────────────────────────────────────────────────────────
// ErrorBoundary.jsx
// 2026-08-24, Gökay: "Türkiye geneline aç" öncesi denetim — sitede hiç
// React Error Boundary yoktu. Herhangi bir component render sırasında
// hata fırlatırsa (ör. beklenmeyen bir API response şekli, null bir
// alana erişim) React tüm ağacı unmount ediyor ve kullanıcı BEYAZ EKRANLA
// kalıyor — hiçbir açıklama, geri dönüş yolu yok. Bu component (class
// component olmak ZORUNDA — Error Boundary'ler React'te sadece class
// component'lerle yazılabilir, hook karşılığı yok) App.jsx'in en dışına
// sarılıyor (bkz. main.jsx), tüm uygulamayı kapsıyor.
//
// BİLEREK basit tutuldu: hatayı konsola loglar (ileride bir hata izleme
// servisi — Sentry vb. — eklenirse tek değişiklik noktası burası olur) ve
// kullanıcıya "bir şeyler ters gitti" + "sayfayı yenile" seçeneği sunar.
// ─────────────────────────────────────────────────────────────
import { Component } from "react"
import { RefreshCw, Home } from "lucide-react"

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error("[ErrorBoundary] Beklenmeyen hata:", error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <p className="text-6xl mb-4">😕</p>
          <h1 className="text-lg font-bold text-gray-800 mb-2">Bir şeyler ters gitti</h1>
          <p className="text-sm text-gray-500 mb-8">
            Beklenmeyen bir hata oluştu. Sayfayı yenilemeyi deneyebilir ya da anasayfaya dönebilirsiniz.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-700 to-indigo-600 hover:opacity-90 text-white px-5 py-2.5 rounded-lg font-bold text-sm transition-opacity"
            >
              <RefreshCw size={16} /> Sayfayı Yenile
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-2 bg-white border border-gray-200 hover:border-purple-300 text-gray-700 px-5 py-2.5 rounded-lg font-bold text-sm transition-colors"
            >
              <Home size={16} /> Anasayfaya Dön
            </a>
          </div>
        </div>
      </div>
    )
  }
}
