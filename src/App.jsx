import { lazy, Suspense } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import { AuthProvider } from "./store/AuthContext.jsx"
import { ToastProvider } from "./components/ui/Toast.jsx"
import RequireAuth from "./components/auth/RequireAuth.jsx"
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
const AuthPage = lazy(() => import("./pages/AuthPage.jsx"))
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"))
const AccountPage = lazy(() => import("./pages/AccountPage.jsx"))
const SettingsPage = lazy(() => import("./pages/SettingsPage.jsx"))
const PortfolioRedirect = lazy(() => import("./pages/PortfolioRedirect.jsx"))
const PortfolioCategoryPage = lazy(() => import("./pages/PortfolioCategoryPage.jsx"))
const PortfolioCategoryFormPage = lazy(() => import("./pages/portfolio/PortfolioCategoryFormPage.jsx"))
const VehicleListPage = lazy(() => import("./pages/portfolio/vehicle/VehicleListPage.jsx"))
const VehicleFormPage = lazy(() => import("./pages/portfolio/vehicle/VehicleFormPage.jsx"))
const RealEstateListPage = lazy(() => import("./pages/portfolio/realestate/RealEstateListPage.jsx"))
const RealEstateFormPage = lazy(() => import("./pages/portfolio/realestate/RealEstateFormPage.jsx"))
const VehicleDemandPage = lazy(() => import("./pages/demands/vehicle/index.jsx"))
const RealEstateDemandPage = lazy(() => import("./pages/demands/realestate/index.jsx"))
const GenericDemandPage = lazy(() => import("./pages/demands/GenericDemandPage.jsx"))
const MarketPage = lazy(() => import("./pages/MarketPage.jsx"))
const DemandDetailPage = lazy(() => import("./pages/DemandDetailPage.jsx"))
const OfferDetailPage = lazy(() => import("./pages/OfferDetailPage.jsx"))
const PricingPage = lazy(() => import("./pages/billing/PricingPage.jsx"))
const CheckoutPage = lazy(() => import("./pages/billing/CheckoutPage.jsx"))
const PaymentResultPage = lazy(() => import("./pages/billing/PaymentResultPage.jsx"))
const BayilikLoginPage = lazy(() => import("./pages/BayilikLoginPage.jsx"))

// Suspense fallback — sayfa chunk'ı indirilirken (genelde <200ms, sonraki
// ziyaretlerde tarayıcı cache'inden anında) gösterilen minimal yükleniyor
// göstergesi. Header'ı BİLEREK içermiyor (Header'ın kendisi de birçok API
// çağrısı yapıyor — bkz. AuthContext/bildirimler — bu ekstra ağırlığı ilk
// boyamaya katmadan en sade haliyle gösteriyoruz).
function RouteFallback() {
    return (
        <div className="min-h-screen bg-gray-200 flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
        </div>
    )
}

// Aşama 1: HomePage + Login/Register + Dashboard (Panelim) + Account
// (Profilim) + Settings (Ayarlar) + Portföy sistemi + Araç Talep Sihirbazı
// + Gayrimenkul Talep Sihirbazı + Talep Pazaryeri + Talep Detay Sayfası
// tam kurulu. OfferDetailPage (/market/:id/offers/:offerId) sırada.
export default function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <LegalReconsentGate />
                <Suspense fallback={<RouteFallback />}>
                <Routes>
                    {/* ── Herkese açık sayfalar ── */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/vitrin" element={<VitrinPage />} />
                    <Route path="/login" element={<AuthPage />} />
                    <Route path="/register" element={<AuthPage />} />
                    <Route path="/market" element={<MarketPage />} />
                    <Route path="/market/:id" element={<DemandDetailPage />} />
                    <Route path="/odeme/basarili" element={<PaymentResultPage status="success" />} />
                    <Route path="/odeme/basarisiz" element={<PaymentResultPage status="fail" />} />
                    <Route path="/bayilik" element={<BayilikLoginPage />} />

                    {/* ── Özel sayfalar — giriş yapılmadan açılmaz ──
                        RequireAuth, AuthContext'in "loading" durumu bitene kadar
                        bekler, sonra isAuthenticated değilse /login'e (dönüş
                        adresini state.from'da taşıyarak) yönlendirir. */}
                    <Route element={<RequireAuth />}>
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/account" element={<AccountPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                        <Route path="/notifications" element={<Navigate to="/dashboard?tab=notifications" replace />} />
                        <Route path="/portfolio" element={<PortfolioRedirect />} />
                        <Route path="/portfolio/vehicle" element={<VehicleListPage />} />
                        <Route path="/portfolio/vehicle/add" element={<VehicleFormPage />} />
                        <Route path="/portfolio/vehicle/:id/edit" element={<VehicleFormPage />} />
                        <Route path="/portfolio/realestate" element={<RealEstateListPage />} />
                        <Route path="/portfolio/realestate/add" element={<RealEstateFormPage />} />
                        <Route path="/portfolio/realestate/:id/edit" element={<RealEstateFormPage />} />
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
                        <Route path="/portfolio/:categorySlug" element={<PortfolioCategoryPage />} />
                        <Route path="/demands/create/vehicle" element={<VehicleDemandPage />} />
                        <Route path="/demands/create/new-vehicle" element={<VehicleDemandPage />} />
                        <Route path="/demands/create/used-vehicle" element={<VehicleDemandPage />} />
                        <Route path="/demands/create/realestate" element={<RealEstateDemandPage />} />
                        <Route path="/demands/create/new-property" element={<RealEstateDemandPage />} />
                        <Route path="/demands/create/used-property" element={<RealEstateDemandPage />} />
                        {/* Genel, kategori parametreli talep sayfası — vehicle/realestate gibi
                            özel-form'lu sayfalardan SONRA tanımlı olmalı ki onlar önceliği
                            korusun; form_component'i boş (jenerik) olan tüm yaprak kategoriler
                            (ör. Elektronik > Cep Telefonu) buraya düşer, form_schema'ya göre
                            dinamik alanlar render edilir. */}
                        <Route path="/demands/create/:categorySlug" element={<GenericDemandPage />} />
                        <Route path="/market/:demandId/offers/:offerId" element={<OfferDetailPage />} />
                        <Route path="/abonelik" element={<PricingPage />} />
                        <Route path="/odeme/checkout" element={<CheckoutPage />} />
                    </Route>
                </Routes>
                </Suspense>
            </ToastProvider>
        </AuthProvider>
    )
}