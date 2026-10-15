import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import {
    Clock, ShieldAlert, ExternalLink, Send, CheckCircle, Award, Package,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"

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
export default function PanelHeader() {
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

    const chip = "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md bg-white text-gray-700 shadow-sm"

    return (
        <>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <p className="text-[12px] font-medium text-gray-500 mb-1">
                        {isAgent ? "Uzman Danışman Paneli" : isBuyer ? "Müşteri Kontrol Paneli" : "Yönetim Merkezi"}
                    </p>
                    <h1 className="text-[20px] font-semibold text-gray-900 leading-tight">Merhaba, {user?.name?.split(" ")[0]}</h1>
                    <p className="text-gray-500 text-[13px] mt-1">
                        {isAgent ? "Teklifleriniz, güncel portföyünüz ve gelen talep akışını yönetin." :
                            isBuyer ? "Oluşturduğunuz talepleri ve gelen akredite teklifleri takip edin." :
                                "TOFFERA sistem kontrol ve operasyon yönetim merkezi."}
                    </p>

                    {isAgent && agentStats && (
                        <div className="flex flex-wrap items-center gap-2 mt-3">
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
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {user?.status === "pending" && (
                        <span className={chip}>
                            <Clock size={12} className="text-amber-500" /> Onay bekleniyor
                        </span>
                    )}
                    {user?.status === "active" && (
                        <span className={chip}>
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full" aria-hidden="true" /> Doğrulanmış hesap
                        </span>
                    )}
                    {canSell && (
                        <Link to="/portfolio"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-[12px] font-semibold transition-colors shadow-sm">
                            <Package size={14} /> Aktif Stok Portföyüm
                        </Link>
                    )}
                </div>
            </div>

            {isAdmin && (
                <div className="mb-6 bg-gray-200 p-5 rounded-lg">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="space-y-1.5 text-left">
                            <span className="inline-flex items-center gap-1.5 bg-white text-red-600 px-2.5 py-1 rounded-md text-[11px] font-semibold shadow-sm">
                                <ShieldAlert size={12} /> Sistem Yöneticisi
                            </span>
                            <h2 className="text-[15px] font-semibold text-gray-900">Yönetim ve Filament Konsolu</h2>
                            <p className="text-gray-600 text-[12px] max-w-lg">
                                Kullanıcı onayları, acente başvuruları ve sistem ayarları için Filament kontrol merkezine geçiş yapın.
                            </p>
                        </div>
                        <a href="/admin" target="_blank" rel="noopener noreferrer"
                           className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-700 hover:bg-purple-800 text-white font-semibold text-[12px] rounded-lg transition-colors shadow-sm w-full md:w-auto justify-center">
                            <ExternalLink size={14} /> Admin Panele Git
                        </a>
                    </div>
                </div>
            )}
        </>
    )
}
