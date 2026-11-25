// ─────────────────────────────────────────────────────────────
// HomepageTour.jsx
// Anasayfa ilk açılışında çalışan, önemli bölümleri sırayla vurgulayıp
// açıklayan "tanıtım/onboarding turu" — 2026-08-20, Gökay: "sayfa ilk
// açıldığında ... sayfayı tanıtan bilgilendirici bir şey ... hepsini
// yapalım gerektiğinde bunu adminden kapatabilelim".
//
// driver.js (https://driverjs.com) kullanıyor — hafif, bağımlılığı yok,
// React'e özel bir sarmalayıcıya ihtiyaç duymuyor.
//
// İKİ AYRI kontrol katmanı var:
//  1) Admin anahtarı (GET /site-settings → homepage_tour_enabled) — bkz.
//     backend SiteSetting modeli, admin panel "Sistem > Genel Ayarlar"
//     (SiteSettingsPage.jsx). Kapalıysa tur HİÇBİR ziyaretçiye gösterilmez.
//  2) Tarayıcı bazlı "gördüm" bayrağı (localStorage) — açık olsa bile her
//     ziyaretçi turu sadece BİR KEZ görür, sonraki ziyaretlerde tekrar
//     çıkmaz. Admin panelden kapatıp tekrar açmak, daha önce görmüş
//     kullanıcılara turu YENİDEN göstermez (bilinçli tercih — rahatsız
//     edici olmasın diye); geliştirme/test sırasında yeniden görmek için
//     tarayıcı konsolunda `localStorage.removeItem('tm_homepage_tour_seen')`
//     yeterli.
//
// Adımlar aşağıdaki data-tour attribute'larını hedefliyor — bkz.
// Header.jsx (header-account), HomePage.jsx (city-map / category-tabs /
// demand-list). Bu elemanların bir kısmı async veri (kategoriler, sayfa
// widget'ları) ile geldiği için turu başlatmadan önce kısa bir polling ile
// DOM'da gerçekten var olduklarından emin oluyoruz — aksi halde driver.js
// olmayan bir elemana konumlanmaya çalışıp sessizce başarısız olabilir.
//
// 2026-09-05, Gökay: "butonu tamamiyle kaldıralım" (talep butonu,
// QuickCreateButtons.jsx) — o bileşen SİLİNDİĞİ için buradaki
// `[data-tour="quick-create"]` adımı da KALDIRILDI. ÖNEMLİ: bu adım
// kaldırılmasaydı, aşağıdaki `tryStart` fonksiyonundaki `STEPS.every(...)`
// kontrolü asla `true` olamayacağı için (element sonsuza dek DOM'da
// bulunamayacağı için) TÜM TUR sessizce hiç başlamazdı — sadece o adımı
// değil, turun tamamını etkileyen bir bug'du, bu yüzden bilerek ayrıca not
// düşülüyor.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef } from "react"
// 2026-11-25: driver.js yalnızca tur gerçekten başlarken yüklenir (ilk açılışı ağırlaştırmasın)
import api from "@/lib/axios"

const TOUR_SEEN_KEY = "tm_homepage_tour_seen_v2"

// 2026-11-17 (Gökay onayı — yeni gelen sistemi anlasın): tur sitenin FİKRİYLE başlar,
// Almak/Satmak kartını ve "nasıl çalışır" şeridini gösterir. `optional` adımlar sayfada
// yoksa (şerit kapatılmış, kart telefonda vb.) atlanır; tur yalnızca zorunlular varsa başlar.
// Anahtar v2: eski turu görmüş tarayıcılar yeni turu bir kez görür.
const STEPS = [
    {
        popover: {
            title: "Teklif Meydanı'na hoş geldiniz",
            description: "Burada ilan aramazsınız: ne istediğinizi yazarsınız, bireysel satıcılar ile onaylı galeri ve emlak ofisleri size teklif verir. Ücretsizdir, bütçeniz gizli kalır. Kısaca gösterelim.",
        },
    },
    {
        element: '[data-tour="intent-card"]',
        popover: {
            title: "Buradan başlayın",
            description: "Almak istediğiniz şeyin kategorisini seçin, ne aradığınızı yazın; talebiniz ücretsiz yayınlansın.",
            side: "right",
        },
    },
    {
        element: '[data-tour="how-strip"]',
        optional: true,
        popover: {
            title: "Üç adımda",
            description: "Talebinizi yazarsınız, bireysel ve uzman satıcılar teklif verir, en iyisini seçip satıcının belirttiği süre boyunca opsiyonla ayırırsınız.",
            side: "bottom",
        },
    },
    {
        element: '[data-tour="city-map"]',
        popover: {
            title: "Canlı talep haritası",
            description: "Hangi ilde ne arandığını anlık görün; bir ile tıklayınca o ilin taleplerine gidersiniz.",
            side: "top",
        },
    },
    {
        element: '[data-tour="demand-list"]',
        popover: {
            title: "Alıcıların talepleri",
            description: "Kullanıcıların açtığı talepler burada listelenir. Satıcıysanız uygun olanlara teklif verebilirsiniz.",
            side: "top",
        },
    },
    {
        element: '[data-tour="header-account"]',
        popover: {
            title: "Giriş / üyelik",
            description: "Talep bırakmak ya da teklif vermek için ücretsiz üye olun.",
            side: "bottom",
            align: "end",
        },
    },
]

export default function HomepageTour() {
    const startedRef = useRef(false)

    useEffect(() => {
        if (startedRef.current) return
        if (localStorage.getItem(TOUR_SEEN_KEY) === "1") return

        let cancelled = false

        api.get("/site-settings")
            .then(r => {
                if (cancelled || !r.data?.homepage_tour_enabled) return

                let attempts = 0
                const tryStart = () => {
                    if (cancelled || startedRef.current) return
                    attempts += 1
                    const allPresent = STEPS.every(s => !s.element || s.optional || document.querySelector(s.element))
                    // 2026-10-07: anasayfa sloganları (IntroSlogans.jsx) oynarken
                    // tur ekranı karartıp onları kapatıyordu — ilk gelen kişi
                    // önce sloganları görsün, tur bitişlerini beklesin.
                    // Sloganlar admin'den gelir ve bir an sonra yüklenebilir —
                    // ayarlarda anasayfa sloganları açıksa öğe henüz DOM'da
                    // olmasa da beklenir.
                    const slogansOn = r.data?.slogans_home_enabled !== false && (r.data?.slogans || []).length > 0
                    if (allPresent && (slogansOn || document.querySelector("[data-intro-slogans]"))) {
                        window.addEventListener("toffera:intro-done", () => setTimeout(tryStart, 400), { once: true })
                        return
                    }
                    if (allPresent) {
                        startedRef.current = true
                        localStorage.setItem(TOUR_SEEN_KEY, "1")
                        Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]).then(([{ driver }]) => {
                            if (cancelled) return
                            driver({
                                showProgress: true,
                                nextBtnText: "İleri",
                                prevBtnText: "Geri",
                                doneBtnText: "Bitir",
                                steps: STEPS.filter(s => !s.element || document.querySelector(s.element)).map(({ optional, ...st }) => st),
                            }).drive()
                        }).catch(() => {})
                    } else if (attempts < 20) {
                        setTimeout(tryStart, 250)
                    }
                }
                tryStart()
            })
            .catch(() => {})

        return () => { cancelled = true }
    }, [])

    return null
}
