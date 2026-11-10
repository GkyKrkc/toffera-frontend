import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import {
    Clock, ShieldAlert, ExternalLink, Send, CheckCircle, Award, Package, ShieldCheck,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"
import TopPanel from "@/components/layout/TopPanel.jsx"

// Paylaşılan panel banner'ı — /dashboard, /account, /settings sayfalarının
// hepsinde AYNI bileşen kullanılır ki hangi sayfada olursan ol banner'ın
// içeriği ve yüksekliği birebir aynı kalsın. Sadece rolüne göre (agent/buyer/
// admin) içerik farklılaşır, sayfaya göre değil.
//
// Kullanım: her üç sayfanın da <Header /> altına, sidebar+içerik grid'inden
// önce tek satırla eklenmesi yeterli: <PanelHeader />
//
// Revizyon (2026-09-29, Gökay: "/dashboard sayfasının style benzerliğini
//   /demands/create/vasita'dan esinlenerek yap, sitede genel bir tasarım
//   bütünlüğü olsun") — talep sayfası/Anasayfa dili: 9px BÜYÜK HARF üst
//   etiket → 12px normal gri; başlık 20px bold → 20px semibold; rozetler
//   (Teklif/Kabul/Kota) çok renkli çerçeveli kutular yerine nötr gri, 11px,
//   rounded-md; hesap durumu rozetinde anlamı taşıyan renk SADECE küçük
//   noktada. Admin kartı siyah yerine Anasayfa/ipuçları gri kartı (bg-gray-200).
// middle: verilirse panelin orta sütununa açıklama yerine bu gelir (ör. portföyde arama kutusu).
// portfolioCount: "Portföyüm" düğmesinde ilan sayısı rozeti. extraActions: sağ sütuna ek düğmeler.
export default function PanelHeader({ middle, portfolioCount, extraActions } = {}) {
    const { user, isAgent, isBuyer, isAdmin, canSell } = useAuth()
    const [agentStats, setAgentStats] = useState(null)

    // Rozet satırı (Teklif/Kabul/Kontör) — hangi sayfada açılırsa açılsın
    // sayfa yüklenir yüklenmez çekilir, böylece banner yüksekliği hiçbir
    // sayfada kısalıp uzamaz.
    useEffect(() => {
        if (!isAgent) return
        // 2026-09-29: sayılar backend `summary`'sinden (TÜM teklifler); tek
        // kayıtlık sayfa yeterli, liste verisine ihtiyaç yok.
        api.get("/agent/offers", { params: { per_page: 1 } })
            .then(res => {
                const offers = res.data.data || res.data || []
                const s = res.data.summary
                setAgentStats({
                    total: s ? s.total : offers.length,
                    accepted: s ? (s.by_status?.accepted || 0) : offers.filter(o => o.status === "accepted").length,
                    activeSubscription: user?.active_subscription,
                    creditBalance: user?.credit_balance,
                })
            })
            .catch(() => {})
    }, [isAgent, user?.id])

    // "Portföyüm" düğmesindeki ilan sayısı — portföy sayfası kendi listesinden
    // verir (portfolioCount), diğer sayfalarda tek kayıtlık istekle toplam alınır.
    const [ownCount, setOwnCount] = useState(null)
    useEffect(() => {
        if (!canSell || portfolioCount != null) return
        api.get("/my-portfolio", { params: { page: 1, per_page: 1 } })
            .then(r => setOwnCount(r.data.total ?? (r.data.data || []).length))
            .catch(() => {})
    }, [canSell, portfolioCount != null, user?.id])
    const shownCount = portfolioCount ?? ownCount

    const chip = "inline-flex items-center gap-1.5 text-label font-medium px-2.5 py-1 rounded-md bg-white text-gray-700 shadow-sm"

    return (
        <>
            {/* 2026-11-10: il sayfası üst paneliyle aynı şablon (TopPanel). */}
            <TopPanel
                title={`Merhaba, ${user?.name?.split(" ")[0] || ""}`}
                badge={user?.status === "pending" ? (
                    <span className={chip}><Clock size={12} className="text-amber-500" /> Onay bekleniyor</span>
                ) : user?.status === "active" ? (
                    <span role="img" aria-label="Doğrulanmış hesap" title="Doğrulanmış hesap" className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center"><ShieldCheck size={16} className="text-green-600" aria-hidden="true" /></span>
                ) : null}
                description={middle ? middle : isAgent && agentStats ? (
                    <span className="flex flex-wrap items-center gap-2">
                        <span className={chip}><Send size={12} className="text-gray-400" /> {agentStats.total} Teklif</span>
                        <span className={chip}><CheckCircle size={12} className="text-gray-400" /> {agentStats.accepted} Kabul</span>
                        <span className={chip}>
                            <Award size={12} className="text-gray-400" />
                            {agentStats.activeSubscription
                                ? (agentStats.activeSubscription.offer_quota == null
                                    ? "Sınırsız Kota"
                                    : `${agentStats.activeSubscription.offers_remaining}/${agentStats.activeSubscription.offer_quota} Kota`)
                                : `${agentStats.creditBalance ?? 0} Kontör`}
                        </span>
                    </span>
                ) : null}
                actions={<>
                    {extraActions}
                    {canSell && (
                        <Link to="/portfolio"
                              className="h-9 inline-flex items-center gap-1.5 px-3 bg-purple-700 hover:bg-purple-800 !text-white rounded-md text-meta font-semibold transition-colors shadow-sm">
                            <Package size={14} /> Portföyüm
                            {shownCount != null && (
                                <span className="min-w-[20px] h-[20px] px-1.5 flex items-center justify-center bg-white/20 rounded-full text-label font-semibold tabular-nums">{shownCount}</span>
                            )}
                        </Link>
                    )}
                </>}
            />

            {isAdmin && (
                <div className="mb-4 bg-white shadow-sm p-5 rounded-lg">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="space-y-1.5 text-left">
                            <span className="inline-flex items-center gap-1.5 bg-white text-red-600 px-2.5 py-1 rounded-md text-label font-semibold shadow-sm">
                                <ShieldAlert size={12} /> Sistem Yöneticisi
                            </span>
                            <h2 className="text-emph font-semibold text-gray-900">Yönetim ve Filament Konsolu</h2>
                            <p className="text-gray-600 text-meta max-w-lg">
                                Kullanıcı onayları, acente başvuruları ve sistem ayarları için Filament kontrol merkezine geçiş yapın.
                            </p>
                        </div>
                        <a href="/admin" target="_blank" rel="noopener noreferrer"
                           className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-semibold text-meta rounded-lg transition-colors shadow-sm w-full md:w-auto justify-center">
                            <ExternalLink size={14} /> Admin Panele Git
                        </a>
                    </div>
                </div>
            )}
        </>
    )
}
