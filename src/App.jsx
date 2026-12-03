import { lazy, Suspense, useEffect } from "react"
import { bootRouteReady } from "./lib/bootSplash.js"
import { Routes, Route, Navigate, useParams } from "react-router-dom"
import { AuthProvider } from "./store/AuthContext.jsx"
import { ToastProvider } from "./components/ui/Toast.jsx"
import RequireAuth from "./components/auth/RequireAuth.jsx"
import NoAgentDemand from "./components/auth/NoAgentDemand.jsx"
import LegalReconsentGate from "./components/legal/LegalReconsentGate.jsx"

// Performans: sayfa bileşenleri artık STATİK değil, React.lazy() ile
// TEMBEL import ediliyor — Vite her birini AYRI bir JS chunk'ına derliyor,
// tarayıcı SADECE o an ziyaret edilen rotanın kodunu indiriyor. Öncesinde
// hepsi tek bir dev bundle'da toplanıyordu (build çıktısında "chunk 500KB'den
// büyük" uyarısı buradan geliyordu) — ör. sadece /login açan biri Faturalandırma/
// Portföy/Talep formlarının TAMAMININ kodunu da indirmek zorunda kalıyordu.
// RequireAuth/LegalReconsentGate/Provider'lar KÜÇÜK, HER sayfada kullanılan
// çekirdek bileşenler olduğu için statik (eager) kalıyor.
const HomePage = lazy(() => import("./pages/HomePage.jsx"))
const VitrinPage = lazy(() => import("./pages/VitrinPage.jsx"))
const MapPage = lazy(() => import("./pages/MapPage.jsx"))
const AuthPage = lazy(() => import("./pages/AuthPage.jsx"))
const ProfileSetupPage = lazy(() => import("./pages/ProfileSetupPage.jsx"))
const AccountStatusPage = lazy(() => import("./pages/AccountStatusPage.jsx"))
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"))
const MessagesPage = lazy(() => import("./pages/MessagesPage.jsx"))
const TrustPage = lazy(() => import("./pages/TrustPage.jsx")) // 2026-12-03 güven karnem
const ListingBidsPage = lazy(() => import("./pages/ListingBidsPage.jsx")) // 2026-12-03 fiyat teklifleri
const AccountPage = lazy(() => import("./pages/AccountPage.jsx"))
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"))
const RadarPage = lazy(() => import("./pages/RadarPage.jsx"))
const WidgetLibraryPage = lazy(() => import("./pages/WidgetLibraryPage.jsx"))
const UpgradeToAgentPage = lazy(() => import("./pages/UpgradeToAgentPage.jsx"))
// 2026-10-14: Portföyüm il sayfası tasarımında tek sayfa (PortfolioPage) — eski
// PortfolioRedirect / PortfolioCategoryPage dosyaları artık bağlı değil.
const PortfolioPage = lazy(() => import("./pages/PortfolioPage.jsx"))
const PortfolioCategoryFormPage = lazy(() => import("./pages/portfolio/PortfolioCategoryFormPage.jsx"))
const GenericDemandPage = lazy(() => import("./pages/demands/GenericDemandPage.jsx"))
const DealSelectPage = lazy(() => import("./pages/DealSelectPage.jsx"))
const DemandDetailPage = lazy(() => import("./pages/DemandDetailPage.jsx"))
const OfferDetailPage = lazy(() => import("./pages/OfferDetailPage.jsx"))
const DepositPaymentPage = lazy(() => import("./pages/DepositPaymentPage.jsx")) // 2026-11-27 kapora ödeme
const StorePage = lazy(() => import("./pages/StorePage.jsx")) // 2026-11-28 satıcı mağaza sayfası
const PricingPage = lazy(() => import("./pages/billing/PricingPage.jsx"))
const CheckoutPage = lazy(() => import("./pages/billing/CheckoutPage.jsx"))
const PaymentResultPage = lazy(() => import("./pages/billing/PaymentResultPage.jsx"))
const BayilikLoginPage = lazy(() => import("./pages/BayilikLoginPage.jsx"))
const DealersMapPage = lazy(() => import("./pages/DealersMapPage.jsx"))
const CityDemandsPage = lazy(() => import("./pages/CityDemandsPage.jsx"))
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"))
const ContactPage = lazy(() => import("./pages/ContactPage.jsx"))
const AdvertisePage = lazy(() => import("./pages/AdvertisePage.jsx"))
const CategorySelectPage = lazy(() => import("./pages/CategorySelectPage.jsx"))
const LegalPage = lazy(() => import("./pages/LegalPage.jsx"))
const ComingSoonPage = lazy(() => import("./components/misc/ComingSoonPage.jsx"))
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"))

// Suspense fallback — sayfa chunk'ı indirilirken (genelde <200ms, sonraki
// ziyaretlerde tarayıcı cache'inden anında) gösterilen minimal yükleniyor
// göstergesi. Header'ı BİLEREK içermiyor (Header'ın kendisi de birçok API
// çağrısı yapıyor — bkz. AuthContext/bildirimler — bu ekstra ağırlığı ilk
// boyamaya katmadan en sade haliyle gösteriyoruz).
function RouteFallback() {
    return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
        </div>
    )
}

// Aşama 1: HomePage + Login/Register + Dashboard (Panelim) + Account
// (Profilim) + Settings (Ayarlar) + Portföy sistemi + Araç Talep Sihirbazı
// + Gayrimenkul Talep Sihirbazı + Talep Pazaryeri + Talep Detay Sayfası
// tam kurulu. OfferDetailPage (/market/:id/offers/:offerId) sırada.
function LegacyMapRedirect() {
    const q = new URLSearchParams(window.location.search)
    q.set("mod", "ilan")
    if (!q.get("kategori")) q.set("kategori", "emlak")
    return <Navigate to={`/harita?${q.toString()}`} replace />
}

export default function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <LegalReconsentGate />
                <Suspense fallback={<RouteFallback />}>
                    <BootDone />
                <Routes>
                    {/* ── Herkese açık sayfalar ── */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/vitrin" element={<VitrinPage />} />
                    <Route path="/harita" element={<MapPage />} />
                    {/* Eski adres — sorgu parametreleri (demo, il, ilce, lat/lng) korunarak yeni sayfanın ilan moduna. */}
                    <Route path="/emlak-haritasi" element={<LegacyMapRedirect />} />
                    <Route path="/login" element={<AuthPage />} />
                    <Route path="/register" element={<AuthPage />} />
                    {/* 2026-10-13: Pazaryeri artık il sayfasıyla aynı tasarım (CityDemandsPage, Türkiye geneli modu). */}
                    <Route path="/market" element={<CityDemandsPage />} />
                    <Route path="/market/:id" element={<DemandDetailPage />} />
                    {/* 2026-11-13: Widget Kütüphanesi — giriş gerekmez, erişim kodu sorar (bkz. WidgetLibraryPage.jsx) */}
                    <Route path="/widget" element={<WidgetLibraryPage />} />
                    <Route path="/odeme/basarili" element={<PaymentResultPage status="success" />} />
                    <Route path="/odeme/basarisiz" element={<PaymentResultPage status="fail" />} />
                    <Route path="/bayilik" element={<BayilikLoginPage />} />
                    <Route path="/galeri-emlakci-bul" element={<DealersMapPage />} />
                    <Route path="/talepler/il/:il" element={<CityDemandsPage />} />

                    {/* ── Kurumsal / statik sayfalar — 2026-08-21, Gökay: UX
                        incelemesi (rapor 1.1) — Footer'daki href="#" linkler
                        gerçek sayfalara bağlandı. Hakkımızda/İletişim/Yasal
                        Metinler gerçek içerikli; Güvenli e-Ticaret (GeT) ve
                        Ekspertiz Hizmetleri için henüz yazılı içerik yok, bu
                        yüzden ortak ComingSoonPage "yakında" placeholder'ıyla
                        açılıyor (bkz. components/misc/ComingSoonPage.jsx). ── */}
                    <Route path="/hakkimizda" element={<AboutPage />} />
                    <Route path="/iletisim" element={<ContactPage />} />
                    <Route path="/reklam-ver" element={<AdvertisePage />} />
                    {/* 2026-10-09: adım adım kategori seçimi — talep (alıcı) ve ilan (satıcı) için ortak sayfa */}
                    <Route path="/talep-olustur" element={<NoAgentDemand><CategorySelectPage mode="demand" /></NoAgentDemand>} />
                    <Route path="/ilan-ver" element={<CategorySelectPage key="portfolio" mode="portfolio" />} />
                    {/* 2026-11-25: menüde tür (Daire, Otomobil), burada işlem (Satılık/Kiralık · Sıfır/2. El) — bkz. DealSelectPage.jsx */}
                    {/* 2026-11-25, Gökay: talep için ara işlem sayfası kaldırıldı — işlem seçimi (Satılık/Kiralık) formun ilk adımında. Eski bağlantılar forma yönlenir. */}
                    <Route path="/talep-olustur/islem/:slug" element={<DemandCreateRedirect />} />
                    <Route path="/ilan-ver/islem/:slug" element={<DealSelectPage key="sell" mode="sell" />} />
                    <Route path="/yasal-metinler" element={<LegalPage />} />
                    <Route path="/satici/:slug" element={<StorePage />} />
                    <Route path="/guvenli-eticaret" element={
                        <ComingSoonPage
                            title="Güvenli e-Ticaret (GeT)"
                            description="Alıcı ve satıcıyı koruyan güvenli ödeme/teslimat hizmetimiz üzerinde çalışıyoruz."
                        />
                    } />
                    <Route path="/ekspertiz-hizmetleri" element={
                        <ComingSoonPage
                            title="Ekspertiz Hizmetleri"
                            description="Araç ve gayrimenkul ekspertiz hizmetimiz üzerinde çalışıyoruz."
                        />
                    } />

                    {/* ── Talep oluşturma sayfaları — 2026-08-21, Gökay: UX incelemesi
                        (rapor 1.3) — "misafir kullanıcı formu hiç görmeden /login'e
                        atılıyordu" bulgusu üzerine RequireAuth SARMALAYICISININ
                        DIŞINA alındı. Artık misafirler de formu doldurabiliyor;
                        giriş şartı sadece "Gönder" anında isteniyor (bkz.
                        _shared/useDemandForm.js submit() içindeki savePendingDemand
                        + AuthPage.jsx'in mevcut location.state.from mekanizması). */}
                    {/* 2026-09-29, Gökay: eski özel (sabit kodlu) Vasıta/Emlak talep
                        sayfaları KALDIRILDI — alanları admin form şemasından farklı
                        anahtarlarla gönderdikleri için sunucu tarafı zorunlu alan
                        kontrolüyle (DynamicFieldValidator) uyumsuzdular; ayrıca
                        Emlak'ı "gayrimenkul" slug'ıyla arıyorlardı. Eski adresler
                        (paylaşılmış linkler) admin şemasıyla çalışan genel forma
                        yönlendiriliyor. */}
                    <Route path="/demands/create" element={<Navigate to="/talep-olustur" replace />} />
                    <Route path="/demands/create/vehicle" element={<Navigate to="/demands/create/vasita" replace />} />
                    <Route path="/demands/create/new-vehicle" element={<Navigate to="/demands/create/vasita" replace />} />
                    <Route path="/demands/create/used-vehicle" element={<Navigate to="/demands/create/vasita" replace />} />
                    <Route path="/demands/create/realestate" element={<Navigate to="/demands/create/gayrimenkul" replace />} />
                    <Route path="/demands/create/new-property" element={<Navigate to="/demands/create/gayrimenkul" replace />} />
                    <Route path="/demands/create/used-property" element={<Navigate to="/demands/create/gayrimenkul" replace />} />
                    {/* Genel, kategori parametreli talep sayfası — vehicle/realestate gibi
                        özel-form'lu sayfalardan SONRA tanımlı olmalı ki onlar önceliği
                        korusun; form_component'i boş (jenerik) olan tüm yaprak kategoriler
                        (ör. Elektronik > Cep Telefonu) buraya düşer, form_schema'ya göre
                        dinamik alanlar render edilir. */}
                    <Route path="/demands/create/:categorySlug" element={<NoAgentDemand><GenericDemandPage /></NoAgentDemand>} />

                    {/* ── Özel sayfalar — giriş yapılmadan açılmaz ──
                        RequireAuth, AuthContext'in "loading" durumu bitene kadar
                        bekler, sonra isAuthenticated değilse /login'e (dönüş
                        adresini state.from'da taşıyarak) yönlendirir. */}
                    <Route element={<RequireAuth />}>
                        {/* Profil tamamlama — hesap türü seçilmeden RequireAuth
                            zaten tüm diğer korumalı rotaları buraya yönlendiriyor
                            (bkz. RequireAuth.jsx), bu route'un kendisi o kontrole
                            TABİ DEĞİL (sonsuz döngü olmasın diye). */}
                        <Route path="/profil-tamamla" element={<ProfileSetupPage />} />
                        {/* Ticari başvurusu onaylanmamış (needsAgentApproval) kullanıcıların
                            GATED_PREFIXES'e girmeye çalışınca yönlendirildiği sayfa — bkz.
                            RequireAuth.jsx. */}
                        <Route path="/hesap-onay-bekliyor" element={<AccountStatusPage />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        {/* 2026-12-02: Mesajlar (web W1) */}
                        <Route path="/mesajlar" element={<MessagesPage />} />
                        <Route path="/guven-karnem" element={<TrustPage />} />
                        <Route path="/fiyat-teklifleri" element={<ListingBidsPage />} />
                        <Route path="/mesajlar/:id" element={<MessagesPage />} />
                        <Route path="/account" element={<AccountPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        {/* 2026-10-13: Radar — kayıtlı takipler (bkz. RadarPage.jsx) */}
                        <Route path="/radarim" element={<RadarPage />} />
                        {/* 2026-10-17: bireyselden uzman hesabına geçiş */}
                        <Route path="/uzman-ol" element={<UpgradeToAgentPage />} />
                        <Route path="/notifications" element={<Navigate to="/dashboard?tab=notifications" replace />} />
                        <Route path="/portfolio" element={<PortfolioPage />} />
                        {/* 2026-11-09: eski araç/gayrimenkul portföy sayfaları silindi —
                            yer imleri genel portföy sayfasına yönlenir. */}
                        <Route path="/portfolio/vehicle" element={<Navigate to="/portfolio/vasita" replace />} />
                        <Route path="/portfolio/vehicle/add" element={<Navigate to="/ilan-ver" replace />} />
                        <Route path="/portfolio/vehicle/:id/edit" element={<Navigate to="/portfolio" replace />} />
                        <Route path="/portfolio/realestate" element={<Navigate to="/portfolio/gayrimenkul" replace />} />
                        <Route path="/portfolio/realestate/add" element={<Navigate to="/ilan-ver" replace />} />
                        <Route path="/portfolio/realestate/:id/edit" element={<Navigate to="/portfolio" replace />} />
                        {/* Jenerik (dinamik şemalı) kategorilerde "Yeni Ekle"/"Düzenle" —
                            eskiden PortfolioCategoryPage içinde bir modaldı, artık talep
                            formuyla (demands/create/:slug) aynı tam-sayfa yapı (bkz.
                            PortfolioCategoryFormPage.jsx dosya başı doküman notu). Bu iki
                            route, aşağıdaki :categorySlug catch-all'dan ÖNCE (React Router
                            v6 zaten statik segmentleri otomatik önceliklendirir ama okunurluk
                            için burada da sıralı tutuluyor). */}
                        <Route path="/portfolio/:categorySlug/add" element={<PortfolioCategoryFormPage />} />
                        <Route path="/portfolio/:categorySlug/:id/edit" element={<PortfolioCategoryFormPage />} />
                        {/* Genel, kategori parametreli portföy sayfası — /vehicle ve /realestate
                            gibi özel-form'lu sayfalardan SONRA tanımlı olmalı ki onlar önceliği
                            korusun; eşleşmeyen tüm diğer kategori slug'ları buraya düşer. */}
                        <Route path="/portfolio/:categorySlug" element={<PortfolioPage />} />
                        <Route path="/market/:demandId/offers/:offerId" element={<OfferDetailPage />} />
                        <Route path="/kapora/:offerId" element={<DepositPaymentPage />} />
                        <Route path="/abonelik" element={<PricingPage />} />
                        <Route path="/odeme/checkout" element={<CheckoutPage />} />
                    </Route>

                    {/* 2026-08-24, Gökay: "Türkiye geneline aç" öncesi denetim —
                        tanımsız TÜM URL'ler buraya düşer (en altta olmalı, React
                        Router en spesifik eşleşmeyi zaten önceliklendirir ama
                        okunurluk için de son sırada tutuluyor). */}
                    <Route path="*" element={<NotFoundPage />} />
                </Routes>
                </Suspense>
            </ToastProvider>
        </AuthProvider>
    )
}

// /talep-olustur/islem/:slug → /demands/create/:slug (ara sayfa yerine doğrudan form)
function DemandCreateRedirect() {
    const { slug } = useParams()
    return <Navigate to={`/demands/create/${slug}`} replace />
}

// 2026-11-25: açılış logosunu (index.html #tm-boot) ilk sayfa gerçekten çizilince kaldırır.
// Suspense içinde durduğu için sayfa kodu inene kadar çalışmaz; yani logo yükleme bitince solar.
// 2026-11-25: artık ilk verileri de bekler (açık istekler bitince ya da en geç 2,5 sn) — bkz. lib/bootSplash.js
function BootDone() {
    useEffect(() => { bootRouteReady() }, [])
    return null
}
