// Yerleştirilmiş widget'lar (2026-11-17, Gökay: "oluşturduğumuz widget'ları sistemin içine uygun
// yerlere çalışır halde yerleştir; bazıları için fake veri kullanabilirsin, bunu belirt").
// Her bileşen kütüphane widget'ını GERÇEK veriye bağlar; verisi olmayanlar örnek veriyle çizilir
// ve üzerinde "Örnek veri" etiketi taşır (SampleBadge). Veri yoksa / boşsa widget yer kaplamaz.
//
//   Panelim (sol sütun)  : PanelSideWidgets  → W40 Başlarken, W20 Bildirimler, W43 Radarlarım
//                                              (uzman: W38 Tekliflerim, W39 Kazanma oranı, W49 Hızlı mesajlar)
//   Hesabım              : AccountWidgets    → W22 Profil tamamlama, W24 Uzman ol (bireysel),
//                                              W23 Güven puanı (uzman — ÖRNEK VERİ)
//   Ayarlar              : SettingsWidgets   → W25 Bildirim kanalları, W26 Hesap güvenliği
//   Portföy              : PortfolioWidgets  → W18 İlan hakkı, W19 Eşleşme fırsatları
//   Teklif detayı        : OfferWidgets      → W17 Opsiyon süresi, W36 Ekspertiz (vasıta), W47 Güvenli alışveriş
//   Talep detayı         : DemandOwnerWidgets→ W32 Paylaş, W47 Güvenli alışveriş
//   İl sayfası           : CityDistrictsWidget → W29 İlçeler
//   Galeri/Emlakçı bul   : DealersCitiesWidget → W44 İllere göre uzmanlar
//   Reklam ver / İletişim / Vitrin : W45, W46, W30 (sabit içerik)
import { useEffect, useState } from "react"
import api from "@/lib/axios"
import { useAuth } from "@/store/AuthContext"
import { getCompanyInfo } from "@/lib/apiCache"
import {
    NotificationDigestWidget, ProfileCompletionWidget, TrustScoreWidget, UpgradeAgentWidget,
    NotificationChannelsWidget, AccountSecurityWidget, ListingQuotaWidget, PortfolioMatchesWidget,
    OptionCountdownWidget, DistrictBreakdownWidget, VitrinPromoWidget,
} from "@/components/widgets/PageWidgets.jsx"
import {
    ShareDemandWidget, ExpertiseCtaWidget, MyOffersFunnelWidget, WinRateWidget, OnboardingChecklistWidget,
    RadarSummaryWidget, DealersByCityWidget, AdPlacementsWidget, SupportWidget, SafetyTipsWidget, QuickMessagesWidget,
} from "@/components/widgets/PageWidgets2.jsx"

/** Örnek veri gösteren widget'ın sağ üstüne etiket. */
export function SampleBadge({ children, note = "Bu kart şimdilik örnek veriyle gösteriliyor; gerçek veri bağlandığında değişecek." }) {
    return (
        <div className="relative">
            <span title={note} className="absolute right-2 -top-2 z-10 rounded-full bg-ink text-brand text-[10px] font-extrabold px-2 py-0.5 shadow">Örnek veri</span>
            {children}
        </div>
    )
}

function useGet(url, params, enabled = true) {
    const [data, setData] = useState(null)
    const key = JSON.stringify([url, params])
    useEffect(() => {
        if (!enabled || !url) return
        let alive = true
        api.get(url, { params }).then(r => alive && setData(r.data)).catch(() => alive && setData(false))
        return () => { alive = false }
    }, [key, enabled]) // eslint-disable-line react-hooks/exhaustive-deps
    return data
}

/* ═════════════ Panelim ═════════════ */

const NOTIF_GROUP = t => /^offer_(received|updated|price)/.test(t) ? "offer" : /radar/.test(t) ? "radar" : /on_hold|available_again|accepted|option/.test(t) ? "option" : "system"
const NOTIF_LABEL = { offer: "Yeni teklif", radar: "Radar eşleşmesi", option: "Opsiyon / kabul", system: "Sistem" }

function NotificationsConnected() {
    const r = useGet("/notifications", { per_page: 50, unread: 1 })
    const list = r && (r.data || [])
    if (!list || list.length === 0) return null
    const counts = {}
    list.forEach(n => { const g = NOTIF_GROUP(n.data?.type || ""); counts[g] = (counts[g] || 0) + 1 })
    const groups = Object.entries(counts).map(([key, count]) => ({ key, label: NOTIF_LABEL[key], count })).sort((a, b) => b.count - a.count)
    return <NotificationDigestWidget data={{ unread: r.total ?? list.length, groups }} />
}

function RadarsConnected() {
    const r = useGet("/radars")
    const items = r && (r.data || [])
    if (!items || items.length === 0) return null
    return <RadarSummaryWidget data={{ max: r.max, items: items.slice(0, 4).map(x => ({ label: x.label, active: !!x.is_active, new: 0 })) }} />
}

function OnboardingConnected({ user }) {
    const demands = useGet("/buyer/demands", { per_page: 1 })
    const radars = useGet("/radars")
    if (demands === null || radars === null) return null
    const hasAddress = (user?.addresses || []).some(a => a.is_default) || (user?.addresses || []).length > 0
    const steps = [
        { label: "Hesabınızı oluşturun", done: true },
        { label: "İlk talebinizi bırakın", done: (demands?.summary?.total || 0) > 0, to: "/talep-olustur" },
        { label: "Radar kurun", done: (radars?.data || []).length > 0, to: "/market" },
        { label: "Profilinizi tamamlayın", done: !!user?.email && hasAddress && !!user?.phone_verified_at, to: "/account" },
    ]
    if (steps.every(s => s.done)) return null
    return <OnboardingChecklistWidget data={{ steps }} />
}

function AgentOffersConnected() {
    const r = useGet("/agent/offers", { per_page: 100 })
    const list = r && (r.data || r || [])
    if (!Array.isArray(list) || list.length === 0) return null
    const count = f => list.filter(f).length
    const stages = [
        { label: "Bekliyor", count: count(o => o.status === "pending") },
        { label: "Değerlendiriliyor", count: count(o => o.status === "reviewing") },
        { label: "Opsiyonda", count: count(o => o.status === "accepted" && !o.sale_confirmed_at) },
        { label: "Satış tamamlandı", count: count(o => o.status === "accepted" && o.sale_confirmed_at) },
    ]
    // Kazanma oranı: son 90 günde SONUÇLANMIŞ tekliflerde satış payı (en az 3 sonuçta).
    const since = Date.now() - 90 * 86400000
    const recent = list.filter(o => new Date(o.created_at).getTime() >= since && !["pending", "reviewing"].includes(o.status))
    const won = recent.filter(o => o.status === "accepted" && o.sale_confirmed_at)
    const byCat = {}
    recent.forEach(o => { const k = o.demand?.category?.name || "Diğer"; byCat[k] ??= [0, 0]; byCat[k][1]++; if (o.status === "accepted" && o.sale_confirmed_at) byCat[k][0]++ })
    return (
        <>
            <MyOffersFunnelWidget data={{ stages }} />
            {recent.length >= 3 && (
                <WinRateWidget data={{
                    rate: Math.round((won.length / recent.length) * 100), won: won.length, total: recent.length,
                    by: Object.entries(byCat).sort((a, b) => b[1][1] - a[1][1]).slice(0, 3).map(([k, [w, t]]) => [k, Math.round((w / t) * 100)]),
                }} />
            )}
        </>
    )
}

function QuickMessagesConnected() {
    const r = useGet("/quick-messages")
    const items = r && (r.data || []).map(m => m.body).filter(Boolean)
    if (!items || items.length === 0) return null
    return <QuickMessagesWidget data={{ items: items.slice(0, 4) }} />
}

export function PanelSideWidgets() {
    const { user, isAgent, isAdmin } = useAuth()
    if (isAdmin) return null
    return (
        <div className="space-y-3 pt-1">
            {isAgent ? <><AgentOffersConnected /><QuickMessagesConnected /></> : <OnboardingConnected user={user} />}
            <NotificationsConnected />
            <RadarsConnected />
        </div>
    )
}

/* ═════════════ Hesabım / Ayarlar ═════════════ */

export function AccountWidgets() {
    const { user, isAgent } = useAuth()
    if (!user) return null
    const hasAddress = (user.addresses || []).length > 0
    const items = [
        { label: "Telefon doğrulandı", done: !!user.phone_verified_at },
        { label: "E-posta eklendi", done: !!user.email },
        { label: "Adres eklendi", done: hasAddress },
        { label: isAgent ? "Firma adı girildi" : "Ad soyad girildi", done: isAgent ? !!user.company_name : !!user.name },
    ]
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {items.some(i => !i.done) && <ProfileCompletionWidget data={{ items }} />}
            {isAgent
                ? <SampleBadge note="Güven puanı hesaplaması henüz yok; bu kart örnek veriyle gösteriliyor."><TrustScoreWidget /></SampleBadge>
                : <UpgradeAgentWidget />}
        </div>
    )
}

export function SettingsWidgets() {
    const { user } = useAuth()
    const prefs = useGet("/user/notification-preferences")
    if (!user || prefs === null) return null
    const vals = prefs ? Object.values(prefs) : []
    const anyOn = k => vals.some(v => v?.[k])
    const pending = user.pending_consents?.length || 0
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            <NotificationChannelsWidget data={{ channels: [
                { key: "app", label: "Uygulama içi", on: true },
                { key: "mail", label: "E-posta", on: prefs ? anyOn("email") : true },
                { key: "sms", label: "SMS (önemli işlemler)", on: prefs ? anyOn("sms") : true },
            ] }} />
            <AccountSecurityWidget data={{ items: [
                { label: "Telefon doğrulaması", ok: !!user.phone_verified_at, hint: user.phone ? `${String(user.phone).slice(0, 4)} ••• •• ${String(user.phone).slice(-2)}` : "Telefon yok" },
                { label: "E-posta", ok: !!user.email, hint: user.email || "E-posta eklenmedi" },
                { label: "Yasal metin onayları", ok: pending === 0, hint: pending ? `${pending} güncel metin onay bekliyor` : "Tüm metinler onaylı" },
            ] }} />
        </div>
    )
}

/* ═════════════ Portföy ═════════════ */

export function PortfolioWidgets({ summary }) {
    const { isAgent } = useAuth()
    const matching = useGet("/agent/demands/matching", undefined, isAgent)
    const quota = summary && summary.total_used != null ? {
        used: summary.total_used, limit: summary.total_limit ?? null,
        roots: (summary.roots || []).map(r => ({ name: r.name, used: r.used || 0, limit: r.limit ?? null })),
    } : null
    let matches = null
    if (matching && Array.isArray(matching.data) && matching.data.length) {
        const g = {}
        matching.data.forEach(d => { const k = d.match_item_title || "İlan"; g[k] = (g[k] || 0) + 1 })
        matches = { total: matching.data.length, items: Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([title, n]) => ({ title, matches: n })) }
    }
    if (!quota && !matches) return null
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            {quota && <ListingQuotaWidget data={quota} />}
            {matches && <PortfolioMatchesWidget data={matches} />}
        </div>
    )
}

/* ═════════════ Teklif / talep detayı ═════════════ */

/** Alıcı, kabul ettiği teklifte: opsiyon sayacı (+ vasıtada ekspertiz), her zaman güvenli alışveriş. */
export function OfferWidgets({ offer, isOwner, isVehicle, onConfirm, onEnd, busy }) {
    const optionOpen = isOwner && offer?.status === "accepted" && !offer?.sale_confirmed_at && offer?.option_expires_at && new Date(offer.option_expires_at) > new Date()
    const hoursLeft = optionOpen ? Math.max(0, Math.floor((new Date(offer.option_expires_at) - Date.now()) / 3600000)) : 0
    const seller = offer?.user?.company_name || offer?.user?.name || "Satıcı"
    return (
        <>
            {optionOpen && <OptionCountdownWidget data={{ hours_left: hoursLeft, total_hours: (Number(offer.option_days) || 7) * 24, seller }} onConfirm={onConfirm} onEnd={onEnd} busy={busy} />}
            {optionOpen && isVehicle && <ExpertiseCtaWidget />}
            {isOwner && <SafetyTipsWidget />}
        </>
    )
}

export function DemandOwnerWidgets({ demand }) {
    if (!demand) return null
    const url = `${window.location.origin}/market/${demand.id}`
    return (
        <>
            {demand.status === "active" && demand.moderation_status === "approved" && (demand.offers_count || 0) < 3 && <ShareDemandWidget data={{ url }} />}
            <SafetyTipsWidget />
        </>
    )
}

/* ═════════════ İl sayfası / Galeri bul ═════════════ */

export function CityDistrictsWidget({ il }) {
    const r = useGet("/demands/stats/city", { il }, !!il)
    const rows = r && Object.entries(r.district_counts || {}).sort((a, b) => b[1] - a[1]).slice(0, 6)
    if (!il || !rows || rows.length < 2) return null
    return <DistrictBreakdownWidget data={{ il, rows, linkFor: n => `/talepler/il/${encodeURIComponent(il)}?ilce=${encodeURIComponent(n)}` }} />
}

export function DealersCitiesWidget() {
    const r = useGet("/public/dealers-map/summary")
    const rows = r && (r.data || []).slice(0, 6).map(x => [x.label, x.total])
    if (!rows || rows.length === 0) return null
    return <DealersByCityWidget data={{ rows }} />
}

/* ═════════════ Sabit içerikler ═════════════ */

export function SupportConnected() {
    const [email, setEmail] = useState(null)
    useEffect(() => { getCompanyInfo().then(c => setEmail(c?.email || "")).catch(() => setEmail("")) }, [])
    if (email === null) return null
    // E-posta site ayarlarından; boşsa kopyalanacak adres yerine yer tutucu (ör.) gösterilmez.
    return email ? <SupportWidget data={{ email }} /> : null
}
export { AdPlacementsWidget, VitrinPromoWidget }
