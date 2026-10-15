// ─────────────────────────────────────────────────────────────
// AdSlot.jsx — sponsorlu reklam alanı
//
// 2026-10-07, Gökay: "ana sayfa ve diğer sayfaların bazı yerlerine piksel
// oranlı reklam alanları". Dış reklam ağı yerine satıcılara satılan, admin
// panelden (İçerik Yönetimi › Reklam Alanları) yönetilen alanlar — backend
// AdCampaign, GET /api/ads.
//
// Biçimler (standart IAB ölçüleri):
//   box    → 300×250 (anasayfa sol sütun, talep detayı yan sütun)
//   banner → 728×90, telefonda 320×100 (talep listeleri arası)
//   leaderboard → 1170×80, telefonda 360×80 (il sayfası üst alanı, 2026-10-13)
// Yer, reklam gelmeden ÖNCE oranla ayrılıyor (sayfa kaymasın). Uygun reklam
// yoksa "Bu alana reklam verebilirsiniz" çıkar (→ /reklam-ver, AdvertisePage).
// Gösterim: alanın yarısı ekranda görünür olunca bir kez; tıklama sayılır.
// Medya (2026-10-08): görsel | video dosyası (sessiz, döngülü, otomatik) |
// YouTube (youtube-nocookie, sessiz otomatik; alan ekrana gelince yüklenir).
// YouTube iframe'i tıklamayı kendisi aldığı için reklamın linki köşedeki
// "Siteyi ziyaret et" düğmesinde.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Megaphone, ArrowRight, ExternalLink } from "lucide-react"
import api from "@/lib/axios"
import { locativeKi } from "@/lib/trSuffix"

const BOX = "aspect-[6/5] w-full max-w-[300px] mx-auto"
const BANNER = "w-full aspect-[16/5] sm:aspect-[728/90]"
const LEADER = "w-full h-[80px]" // + 10 px üst/alt boşluk = 100 px (bkz. CityDemandsPage)
const SIZE = { box: BOX, banner: BANNER, leaderboard: LEADER }

// Listelerde reklamın girdiği yer: 6. talepten sonra; liste daha kısaysa sonda.
export const AD_AFTER = 6
export const isAdAfter = (i, total) => total > 0 && i === Math.min(AD_AFTER, total) - 1

// Sayfa görüntülemesi başına tek seçim + tek gösterim: bileşen yeniden
// kurulsa da (StrictMode, üst bileşenin yeniden render'ı) aynı reklam kalır ve
// gösterim iki kez sayılmaz. Anahtar location.key — yeni sayfaya geçince sıfırlanır.
const adRequests = new Map()
const countedImpressions = new Set()
function fetchAd(pageKey, placement, il, category) {
    const key = `${pageKey}|${placement}|${il || ""}|${category || ""}`
    if (!adRequests.has(key)) {
        if (adRequests.size > 50) adRequests.clear()
        const req = api.get("/ads", { params: { placement, il: il || undefined, category: category || undefined } })
            .then(r => r.data?.data || null)
            .catch(() => { adRequests.delete(key); return null })
        adRequests.set(key, req)
    }
    return adRequests.get(key)
}

const isInternal = href => href.startsWith("/") && !href.startsWith("//")

function SponsoredLabel() {
    return (
        <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-[1px] rounded bg-black/45 text-white text-[9px] font-semibold tracking-wide backdrop-blur-sm pointer-events-none">
            Sponsorlu
        </span>
    )
}

// Satılmamış alan: "Bu alana reklam verebilirsiniz" → /reklam-ver formu.
// 2026-10-07, Gökay: "boş reklam alanlarında buraya reklam verebilirsiniz
// diyerek, tıklandığında reklam formuna yönlendirebiliriz". Hangi alana/ile
// tıklandığı forma ön-doldurma için taşınır.
function HousePromo({ variant, placement, il }) {
    const to = `/reklam-ver?alan=${placement}${il ? `&il=${encodeURIComponent(il)}` : ""}`
    if (variant === "box") {
        return (
            <Link to={to} className={`${BOX} group relative flex flex-col justify-between overflow-hidden rounded-lg p-5 bg-gradient-to-br from-indigo-950 via-purple-900 to-purple-700 text-white shadow-sm`}>
                <span aria-hidden="true" className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-yellow-300/15" />
                <span className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center"><Megaphone size={18} /></span>
                    <span className="text-[10px] font-semibold tracking-wider text-purple-200 border border-white/20 rounded px-1.5 py-0.5">300×250</span>
                </span>
                <span>
                    <span className="block text-[17px] font-extrabold leading-snug">Bu alana reklam verebilirsiniz</span>
                    <span className="block text-[12.5px] text-purple-100 mt-1.5 leading-relaxed">{il ? locativeKi(il) : "Türkiye genelindeki"} alıcılara, tam aradıkları anda görünün.</span>
                </span>
                <span className="inline-flex items-center gap-1.5 self-start bg-yellow-300 text-indigo-950 text-[12.5px] font-bold px-3.5 py-2 rounded-lg group-hover:bg-yellow-200 transition-colors">
                    Reklam ver <ArrowRight size={14} />
                </span>
            </Link>
        )
    }
    // İl sayfası üst alanı: beyaz kutu, tanıtım cümleleri (2026-10-13, Gökay).
    if (variant === "leaderboard") {
        return (
            <Link to={to} className={`${LEADER} group relative flex items-center gap-4 sm:gap-6 overflow-hidden rounded-lg px-4 sm:px-6 bg-white shadow-sm hover:shadow-md transition-shadow`}>
                <span className="hidden sm:flex w-11 h-11 rounded-lg bg-purple-50 text-purple-700 items-center justify-center shrink-0"><Megaphone size={22} /></span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[14px] sm:text-[17px] font-bold text-gray-900 leading-tight line-clamp-2">Markanız tam burada, alıcının karşısında olsun</span>
                    <span className="hidden sm:block text-[13px] text-gray-600 mt-1 leading-snug truncate">{il ? locativeKi(il) : "Türkiye genelindeki"} alıcılar aradıklarını yazıyor; reklamınızı tam o anda, doğru kişiye gösterin.</span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0 bg-purple-700 group-hover:bg-purple-800 text-white text-[12px] sm:text-[13px] font-semibold px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg transition-colors">
                    Reklam ver <ArrowRight size={14} />
                </span>
            </Link>
        )
    }
    return (
        <Link to={to} className={`${SIZE[variant] || BANNER} group relative flex items-center gap-3 sm:gap-5 overflow-hidden rounded-lg px-4 sm:px-6 bg-gradient-to-r from-indigo-950 via-purple-900 to-purple-700 text-white shadow-sm`}>
            <span aria-hidden="true" className="absolute right-24 -bottom-12 w-36 h-36 rounded-full bg-yellow-300/10" />
            <span className="hidden sm:flex w-10 h-10 rounded-lg bg-white/15 items-center justify-center shrink-0"><Megaphone size={18} /></span>
            <span className="flex-1 min-w-0">
                <span className="block text-[14px] sm:text-[16px] font-extrabold leading-tight">Bu alana reklam verebilirsiniz</span>
                <span className="block text-[11.5px] sm:text-[12.5px] text-purple-100 mt-0.5 leading-snug">{il ? locativeKi(il) : "Türkiye genelindeki"} alıcılara, tam aradıkları anda görünün.</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 bg-yellow-300 text-indigo-950 text-[11.5px] sm:text-[12.5px] font-bold px-3 py-1.5 sm:py-2 rounded-lg group-hover:bg-yellow-200 transition-colors">
                Reklam ver <ArrowRight size={13} />
            </span>
        </Link>
    )
}

function VideoMedia({ ad }) {
    return (
        <video src={ad.video_url} poster={ad.image_url || undefined} autoPlay muted loop playsInline preload="metadata"
               aria-label={ad.alt} className="w-full h-full object-cover" />
    )
}

// 16:9 video kutuya sığdırılır (kırpılmadan, üst/alt siyah). İframe ancak alan
// görünür olunca yüklenir — o zamana kadar YouTube'un kapak görseli.
function YoutubeMedia({ ad, visible }) {
    const thumb = ad.image_url || `https://i.ytimg.com/vi/${ad.youtube_id}/hqdefault.jpg`
    const src = `https://www.youtube-nocookie.com/embed/${ad.youtube_id}?autoplay=1&mute=1&loop=1&playlist=${ad.youtube_id}&controls=0&modestbranding=1&playsinline=1&rel=0`
    return (
        <div className="absolute inset-0 bg-black flex items-center justify-center">
            {visible
                ? <iframe src={src} title={ad.alt} allow="autoplay; encrypted-media; picture-in-picture" loading="lazy"
                          className="w-full aspect-video border-0" />
                : <img src={thumb} alt={ad.alt} loading="lazy" className="w-full h-full object-cover" />}
        </div>
    )
}

export default function AdSlot({ placement, variant = "box", il, category, className = "" }) {
    const [ad, setAd] = useState(undefined) // undefined = yükleniyor, null = reklam yok
    const ref = useRef(null)
    const pageKey = useLocation().key
    const [visible, setVisible] = useState(false) // YouTube iframe'i için

    useEffect(() => {
        let alive = true
        setAd(undefined)
        fetchAd(pageKey, placement, il, category).then(a => alive && setAd(a))
        return () => { alive = false }
    }, [pageKey, placement, il, category])

    // Gösterim: alanın en az yarısı görünür olunca, reklam başına bir kez.
    useEffect(() => {
        if (!ad?.id || !ref.current || !("IntersectionObserver" in window)) return
        const io = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) {
                io.disconnect()
                setVisible(true)
                const k = `${pageKey}|${placement}|${ad.id}`
                if (countedImpressions.has(k)) return
                if (countedImpressions.size > 200) countedImpressions.clear()
                countedImpressions.add(k)
                api.post(`/ads/${ad.id}/impression`).catch(() => {})
            }
        }, { threshold: 0.5 })
        io.observe(ref.current)
        return () => io.disconnect()
    }, [ad?.id, pageKey, placement])

    const sizeCls = SIZE[variant] || BANNER
    let content
    if (ad === undefined) {
        content = <div className={`${sizeCls} rounded-lg bg-gray-100 animate-pulse`} />
    } else if (!ad) {
        content = <HousePromo variant={variant} placement={placement} il={il} />
    } else {
        const onClick = () => { api.post(`/ads/${ad.id}/click`).catch(() => {}) }
        const cls = `${sizeCls} relative block overflow-hidden rounded-lg bg-gray-100 shadow-sm hover:shadow-md transition-shadow`
        const LinkTag = ({ className, children }) => isInternal(ad.link_url)
            ? <Link to={ad.link_url} onClick={onClick} className={className}>{children}</Link>
            : <a href={ad.link_url} target="_blank" rel="noopener noreferrer sponsored" onClick={onClick} className={className}>{children}</a>

        if (ad.media_type === "youtube" && ad.youtube_id) {
            content = (
                <div className={`${sizeCls} relative overflow-hidden rounded-lg bg-black shadow-sm`}>
                    <SponsoredLabel />
                    <YoutubeMedia ad={ad} visible={visible} />
                    <LinkTag className="absolute left-2 bottom-2 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/95 hover:bg-white text-indigo-950 text-[11.5px] font-bold shadow">
                        {ad.advertiser || "Siteyi ziyaret et"} <ExternalLink size={12} />
                    </LinkTag>
                </div>
            )
        } else {
            const media = ad.media_type === "video" && ad.video_url
                ? <VideoMedia ad={ad} />
                : (
                    <picture>
                        {ad.mobile_image_url && <source media="(max-width: 639px)" srcSet={ad.mobile_image_url} />}
                        <img src={ad.image_url} alt={ad.alt} loading="lazy" className="w-full h-full object-cover" />
                    </picture>
                )
            content = <LinkTag className={cls}><SponsoredLabel />{media}</LinkTag>
        }
    }

    return <aside ref={ref} aria-label="Sponsorlu alan" className={className}>{content}</aside>
}
