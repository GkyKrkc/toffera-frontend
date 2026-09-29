// ─────────────────────────────────────────────────────────────
// RequireAuth.jsx
// Özel (login gerektiren) sayfalar için merkezi route koruması.
// App.jsx'te tek bir üst Route olarak sarılır:
//   <Route element={<RequireAuth />}>
//       <Route path="/dashboard" element={<DashboardPage />} />
//       ...
//   </Route>
// react-router-dom v6 <Outlet/> ile çocuk route'u render eder.
//
// AuthContext henüz "loading" aşamasındayken (localStorage'daki
// token doğrulanırken /me isteği dönene kadar) hiçbir redirect
// yapılmaz — aksi halde sayfa yenilendiğinde login olmuş bir
// kullanıcı bile bir anlığına login'e atılabilirdi. loading bitip
// isAuthenticated hâlâ false ise, geldiği sayfayı hatırlayarak
// /login'e yönlendirilir (login sonrası oraya dönebilsin diye).
//
// 2026-08-18 (Gökay'ın kararı): "hesap türü seçilmeden bişey
// yapılamasın" — auth'lu ama profili tamamlanmamış (account_type_group
// seçilmemiş, bkz. User::hasCompletedProfile()) kullanıcılar /profil-
// tamamla DIŞINDA hiçbir korumalı rotaya giremez, oraya yönlendirilir.
//
// 2026-08-19 (Gökay'ın kararı): hesap türü seçilmiş ama ticari başvurusu
// henüz onaylanmamış (agent rolü var, status !== 'active' — bkz.
// AuthContext.needsAgentApproval) kullanıcılar Panelim/Portföyüm/Abonelik&
// Kontör/Profilim/Ayarlar gibi hesap alanlarına giremez, /hesap-onay-
// bekliyor'a yönlendirilir. Sitenin geri kalanını (market, ilan detayı vb.)
// serbestçe gezebilirler — bu yüzden bu kontrol SADECE aşağıdaki
// GATED_PREFIXES ile eşleşen rotalarda uygulanır, tüm RequireAuth
// alanında değil.
// ─────────────────────────────────────────────────────────────
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "@/store/AuthContext"
import Header from "@/components/layout/Header"

const PROFILE_SETUP_PATH  = "/profil-tamamla"
const ACCOUNT_STATUS_PATH = "/hesap-onay-bekliyor"

// Ticari başvurusu onaylanana kadar kapalı kalan hesap alanları — bkz.
// Header.jsx'teki hesap dropdown'ının linkleriyle birebir aynı liste.
const GATED_PREFIXES = ["/dashboard", "/portfolio", "/account", "/settings", "/abonelik", "/odeme/checkout"]

export default function RequireAuth() {
    const { user, isAuthenticated, loading, needsAgentApproval } = useAuth()
    const location = useLocation()

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace state={{ from: location }} />
    }

    if (!user?.profile_complete && location.pathname !== PROFILE_SETUP_PATH) {
        return <Navigate to={PROFILE_SETUP_PATH} replace />
    }

    const isGatedPath = GATED_PREFIXES.some(p => location.pathname.startsWith(p))
    if (needsAgentApproval && isGatedPath && location.pathname !== ACCOUNT_STATUS_PATH) {
        return <Navigate to={ACCOUNT_STATUS_PATH} replace />
    }

    return <Outlet />
}
