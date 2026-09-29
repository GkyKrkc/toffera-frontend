// ─────────────────────────────────────────────────────────────
// useReveal.js
// 2026-08-25, Gökay: "anasayfa arka planı çok sade, kurumsal yapıya uygun
// animasyonlu efektler" isteği — kaydırınca (scroll) yumuşakça beliren
// bölümler için minimal bir IntersectionObserver kancası. Yeni bir
// bağımlılık EKLENMEDİ (framer-motion vb.) — tek ihtiyaç "eleman ekrana
// bir kez girdiğinde küçük bir fade+translate-up geçişi tetiklensin",
// bunun için tarayıcının kendi API'si yeterli.
//
// - Eleman bir kez görünür olunca `visible` true'ya sabitlenir, bir daha
//   false'a dönmez (kullanıcı yukarı kaydırınca içerik tekrar solmasın).
// - prefers-reduced-motion tercih eden kullanıcılarda gözlemci hiç
//   kurulmaz, eleman baştan görünür kabul edilir (bkz. proje genelindeki
//   a11y ilkesi — bu oturumdaki Modal/Toast/skip-link çalışmasıyla aynı
//   hassasiyet).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useState } from "react"

// 2026-08-25 DÜZELTME, Gökay: "Nasıl Çalışır bölümü iyice bozulmuş" —
// düz useRef + [threshold] bağımlılıklı effect kombinasyonu HATALIYDI:
// HomePage.jsx ilk render'da (page-widgets henüz yüklenmemişken) kısa
// süreliğine bambaşka bir "yükleniyor" JSX'i döndürüyor — bu ara render'da
// ref bağlı hiçbir eleman DOM'a hiç girmiyor, effect ilk (ve threshold
// hiç değişmediği için TEK) çalışmasında ref.current'ı null bulup hemen
// çıkıyor. Gerçek kartlar sonradan (widget'lar yüklenince) DOM'a girse
// bile, effect'in bağımlılığı değişmediği için BİR DAHA HİÇ çalışmıyor —
// gözlemci asla kurulmuyor, kartlar kalıcı opacity:0'da kalıyordu.
// Çözüm: düz obje ref yerine CALLBACK ref — React elemanı gerçekten DOM'a
// bağladığı her an (ilk render'da geç kalsa bile) bu fonksiyon çağrılır,
// state'i günceller, bu da effect'i doğru elemanla YENİDEN tetikler.
export function useReveal(threshold = 0.15) {
    const [node, setNode] = useState(null)
    const [visible, setVisible] = useState(false)
    const ref = useCallback((el) => setNode(el), [])

    useEffect(() => {
        if (!node) return

        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            setVisible(true)
            return
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true)
                    observer.disconnect()
                }
            },
            { threshold }
        )
        observer.observe(node)
        return () => observer.disconnect()
    }, [node, threshold])

    return [ref, visible]
}
