// ─────────────────────────────────────────────────────────────
// FormWidgets.jsx
// Admin panelde (Widget Kütüphanesi + bir kategorinin "Widget Yerleşimi"
// bölümü) tanımlanan sol/orta/sağ panel widget'larını render eder — bkz.
// Category::widgetsFor(), PortfolioController::availableCategories(),
// DemandController::categories(). Aynı liste hem müşteri/talep tarafında
// (GenericDemandPage.jsx) hem de jenerik portföy tarafında
// (PortfolioCategoryFormPage.jsx) render edilir; "middle" zone form
// alanlarının ALTINDA, gönder butonunun ÜSTÜNDE kullanılır.
//
// widget: { title, text, link_url, link_label, style, type, config }
//   type: "content" (varsayılan) = BLOK TABANLI kompozit kart — bkz.
//         BlockWidgetCard. config.blocks içinde heading/text/icon/button/
//         badge/list/divider blokları sırayla render edilir, config.container
//         kartın kendi görünümünü (stil/hizalama) belirler. Blok YOKSA (eski
//         düz {title,text,link_url,link_label,style} şekli) WidgetCard'a
//         (aşağıda) geri düşülür — geriye dönük uyumluluk.
//         "portfolio_stats" = SADECE portföy tarafında (categoryId prop'u
//         verildiğinde) anlamlı — kullanıcının bu kategorideki portföy
//         kayıtlarından Toplam/Satışta/Rezerve/Satıldı sayılarını anlık
//         hesaplar. categoryId verilmezse (müşteri/talep tarafı) sessizce
//         hiç render edilmez — "dürüst veri" ilkesi: sahte/0 sayı
//         göstermek yerine hiç gösterme.
//         "portfolio_media_upload" = Fotoğraf/Belge galerisi + moderasyon
//         rozeti (bkz. PortfolioMediaWidget.jsx) — SADECE portföy (agent)
//         tarafında, çağıran sayfa contextValues.portfolioMedia ile
//         itemId/images/documents/moderasyon verisini beslediğinde
//         render edilir. Herhangi bir kategorinin sol/orta/sağ paneline
//         eklenebilir — Vasıta/Emlak'a özel DEĞİL.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, Suspense } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, ExternalLink, Package, TrendingUp } from "lucide-react"
import api from "@/lib/axios"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"
import CategoryTree from "@/components/category/CategoryTree.jsx"
import RightPanel from "@/pages/demands/_shared/RightPanel.jsx"
import PortfolioMediaWidget from "@/components/portfolio/PortfolioMediaWidget.jsx"

// portfolio_stats kartının üst şeridi + ikon kutusu rengi — kategoriye bağlı
// kullanımda hep mor'du, artık SAYFA bazlı (categoryId'siz, widget.config.
// portfolio_type ile) kullanımlarda vasıta/emlak gibi türler kendi marka
// rengini (mor/kehribar) koruyabilsin diye admin'den seçilebilir.
const STAT_COLOR_ACCENTS = {
    purple: { bar: "bg-purple-600", icon: "bg-purple-50 border-purple-100 text-purple-700" },
    amber:  { bar: "bg-amber-600",  icon: "bg-amber-50 border-amber-100 text-amber-700" },
    green:  { bar: "bg-green-600",  icon: "bg-green-50 border-green-100 text-green-700" },
    blue:   { bar: "bg-blue-600",   icon: "bg-blue-50 border-blue-100 text-blue-700" },
    gray:   { bar: "bg-gray-600",   icon: "bg-gray-50 border-gray-100 text-gray-700" },
}

const STYLES = {
    light:  { wrap: "bg-white border border-gray-200 rounded-sm shadow-sm p-4",       title: "text-gray-800", text: "text-gray-500", link: "text-purple-700 hover:text-purple-800" },
    dark:   { wrap: "bg-gray-900 border border-gray-800 rounded-sm shadow-sm p-4",    title: "text-white",    text: "text-gray-400",  link: "text-purple-400 hover:text-purple-300" },
    purple: { wrap: "bg-purple-50/60 border border-purple-100 rounded-sm p-4",        title: "text-purple-900", text: "text-purple-700", link: "text-purple-700 hover:text-purple-900" },
}

// Eski, düz (blok içermeyen) widget şekli — geriye dönük uyumluluk.
function WidgetCard({ widget }) {
    const { title, text, link_url, link_label, style } = widget
    const s = STYLES[style] || STYLES.light
    const isInternal = (link_url || "").startsWith("/")

    return (
        <div className={s.wrap}>
            {title && <h3 className={`font-bold text-sm leading-snug mb-1 ${s.title}`}>{title}</h3>}
            {text && <p className={`text-[11px] font-medium leading-relaxed ${s.text}`}>{text}</p>}
            {link_url && link_label && (
                isInternal ? (
                    <Link to={link_url} className={`inline-flex items-center gap-1 mt-2.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${s.link}`}>
                        {link_label} <ArrowRight size={11} />
                    </Link>
                ) : (
                    <a href={link_url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 mt-2.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${s.link}`}>
                        {link_label} <ExternalLink size={11} />
                    </a>
                )
            )}
        </div>
    )
}

const HEADING_SIZE = { sm: "text-xs", md: "text-sm", lg: "text-base" }
const TEXT_SIZE = { xs: "text-[10px]", sm: "text-[11px]" }
const ICON_SIZE = { sm: 16, md: 22, lg: 32 }
const BADGE_COLORS = {
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    green:  "bg-green-50 text-green-700 border-green-200",
    amber:  "bg-amber-50 text-amber-700 border-amber-200",
    red:    "bg-red-50 text-red-700 border-red-200",
    gray:   "bg-gray-100 text-gray-600 border-gray-200",
}

// YouTube/Vimeo linklerini gömülü oynatıcı URL'ine çevirir; tanınmayan
// host'lar (ör. doğrudan .gif/.mp4 dosyası ya da başka bir video sitesi)
// için null döner — o durumda güvenli bir "İzle" linkine düşülür.
function videoEmbedUrl(url) {
    if (!url) return null
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/)
    if (yt) return `https://www.youtube.com/embed/${yt[1]}`
    const vimeo = url.match(/vimeo\.com\/(\d+)/)
    if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
    return null
}

// "adsense" bloğu — SADECE admin'de girilen ad_client/ad_slot ile Google'ın
// kendi standart <ins class="adsbygoogle"> snippet'ini render eder, serbest
// script YOK (bkz. backend WidgetController::rules() doküman notu, bilinçli
// güvenlik tercihi). Loader script'i sayfada bir kez eklenir.
function AdSenseBlock({ block }) {
    useEffect(() => {
        if (!block.ad_client || !block.ad_slot) return
        if (!window.__toffera_adsbygoogle_loaded__) {
            const script = document.createElement("script")
            script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${block.ad_client}`
            script.async = true
            script.crossOrigin = "anonymous"
            document.head.appendChild(script)
            window.__toffera_adsbygoogle_loaded__ = true
        }
        try {
            (window.adsbygoogle = window.adsbygoogle || []).push({})
        } catch { /* reklam engelleyici vs. — sessizce yut */ }
    }, [block.ad_client, block.ad_slot])

    if (!block.ad_client || !block.ad_slot) return null
    return (
        <ins
            className="adsbygoogle"
            style={{ display: "block" }}
            data-ad-client={block.ad_client}
            data-ad-slot={block.ad_slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
        />
    )
}

function BlockIcon({ name, size, style }) {
    const Icon = name ? fieldIconComponent(name) : null
    if (!Icon) return null
    return (
        <Suspense fallback={null}>
            <Icon size={size} style={style} />
        </Suspense>
    )
}

// Tek bir bloğu render eder — bkz. admin WidgetBuilderPage.jsx'teki AYNI
// blok tipi listesi (heading/text/icon/button/badge/list/divider).
function Block({ block, containerIsDark }) {
    const colorStyle = block.color ? { color: block.color } : undefined
    const mutedText = containerIsDark ? "text-gray-400" : "text-gray-500"
    const align = block.align === "center" ? "text-center justify-center" : block.align === "right" ? "text-right justify-end" : "text-left justify-start"

    switch (block.type) {
        case "heading":
            return (
                <h3 className={`font-bold leading-snug flex items-center gap-1.5 ${HEADING_SIZE[block.size] || HEADING_SIZE.md} ${align}`} style={colorStyle}>
                    {block.icon && <BlockIcon name={block.icon} size={14} />}
                    {block.text}
                </h3>
            )
        case "text":
            return (
                <p className={`font-medium leading-relaxed ${TEXT_SIZE[block.size] || TEXT_SIZE.sm} ${mutedText}`} style={colorStyle}>
                    {block.text}
                </p>
            )
        case "icon":
            return (
                <div className={`flex ${align}`}>
                    <BlockIcon name={block.icon} size={ICON_SIZE[block.size] || ICON_SIZE.md} style={colorStyle} />
                </div>
            )
        case "button": {
            const isInternal = (block.link_url || "").startsWith("/")
            const cls = block.style === "outline"
                ? "border border-purple-400 text-purple-700 hover:bg-purple-50"
                : "bg-purple-600 hover:bg-purple-700 text-white"
            const btnBody = <span className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded text-[11px] font-bold uppercase tracking-wider transition-colors ${cls}`}>{block.label || "Detaylı Bilgi"}</span>
            if (!block.link_url) return btnBody
            return isInternal
                ? <Link to={block.link_url}>{btnBody}</Link>
                : <a href={block.link_url} target="_blank" rel="noopener noreferrer">{btnBody}</a>
        }
        case "badge":
            return (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${BADGE_COLORS[block.color] || BADGE_COLORS.purple}`}>
                    {block.label}
                </span>
            )
        case "list":
            return (
                <ul className="flex flex-col gap-1.5">
                    {(block.items || []).map((item, i) => (
                        <li key={i} className={`flex items-start gap-2 text-[11px] font-medium ${mutedText}`}>
                            {item.icon && <span className="mt-0.5 flex-shrink-0"><BlockIcon name={item.icon} size={13} /></span>}
                            <span>{item.text}</span>
                        </li>
                    ))}
                </ul>
            )
        case "divider":
            return <hr className={containerIsDark ? "border-gray-800" : "border-gray-100"} />
        case "image":
            if (!block.image_url) return null
            // Genişlik esas, yükseklik görselin kendi oranına göre otomatik
            // (bkz. admin WidgetPreview.jsx'teki AYNI düzeltme, 2026-08-14) —
            // object-cover burada zaten sabit bir yükseklik yoksa etkisizdi,
            // yine de admin/frontend BİREBİR aynı class kalsın diye kaldırıldı.
            return <img src={block.image_url} alt={block.alt || ""} loading="lazy" className="w-full h-auto rounded-sm" />
        case "video": {
            if (!block.video_url) return null
            const embed = videoEmbedUrl(block.video_url)
            if (embed) {
                return (
                    <div className="relative w-full rounded-sm overflow-hidden" style={{ paddingTop: "56.25%" }}>
                        <iframe
                            src={embed}
                            title="video"
                            className="absolute inset-0 w-full h-full"
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />
                    </div>
                )
            }
            // Tanınmayan host (ör. doğrudan .gif/.mp4 linki) — gömme yerine
            // güvenli, tıklanabilir bir link gösterilir.
            return (
                <a href={block.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-700 hover:text-purple-900 underline">
                    İzle <ExternalLink size={11} />
                </a>
            )
        }
        case "adsense":
            return <AdSenseBlock block={block} />
        default:
            return null
    }
}

// Yeni, blok tabanlı widget kartı — config.container kartın dış görünümünü,
// config.blocks sırayla iç içeriğini belirler.
function BlockWidgetCard({ widget }) {
    const container = widget.config?.container || {}
    const blocks = widget.config?.blocks || []
    const style = container.style || widget.style || "light"
    const isDark = style === "dark"
    const isCustom = style === "custom"

    const wrapClass = isCustom
        ? "rounded-sm shadow-sm p-4 border"
        : (STYLES[style] || STYLES.light).wrap
    const wrapStyle = isCustom
        ? { backgroundColor: container.bg_color || "#ffffff", color: container.text_color || undefined, borderColor: "rgba(0,0,0,0.08)" }
        : undefined
    const alignClass = container.align === "center" ? "items-center text-center" : "items-start text-left"

    return (
        <div className={wrapClass} style={wrapStyle}>
            <div className={`flex flex-col gap-2.5 ${alignClass}`}>
                {blocks.map((b, i) => <Block key={b.id || i} block={b} containerIsDark={isDark} />)}
            </div>
        </div>
    )
}

// Vasıta/Emlak portföy form ve liste sayfalarındaki hardcoded "Stok Özeti"
// kartlarıyla AYNI görsel — artık İKİ kaynaktan biri kullanılabiliyor:
//  - categoryId verilmişse (kategoriye bağlı yerleşim): o kategoriye ait
//    GERÇEK kayıt sayıları (/my-portfolio?category_id=...).
//  - categoryId YOKSA ve widget.config.portfolio_type ("vasita"/
//    "gayrimenkul") verilmişse (SAYFA bazlı yerleşim, ör. Vasıta/Emlak
//    Portföy Listesi/Formu): o TÜRÜN TAMAMINA ait sayılar
//    (/agent/portfolio?type=...) — bkz. VehicleListPage/VehicleFormPage'in
//    eski hardcoded "counts" mantığıyla birebir aynı hesap.
// İkisi de yoksa (müşteri/talep tarafı gibi) sessizce render edilmez.
function PortfolioStatsWidgetCard({ widget, categoryId }) {
    const portfolioType = !categoryId ? widget.config?.portfolio_type : null
    const [counts, setCounts] = useState(null)

    useEffect(() => {
        if (!categoryId && !portfolioType) return
        let cancelled = false
        setCounts(null)
        const request = categoryId
            ? api.get("/my-portfolio", { params: { category_id: categoryId, per_page: 1000 } })
            : api.get("/agent/portfolio", { params: { type: portfolioType, per_page: 1000 } })
        request
            .then(res => {
                if (cancelled) return
                const all = res.data.data || res.data
                setCounts({
                    total: all.length,
                    available: all.filter(i => i.status === "available").length,
                    reserved: all.filter(i => i.status === "reserved").length,
                    sold: all.filter(i => i.status === "sold").length,
                })
            })
            .catch(() => { if (!cancelled) setCounts({ total: 0, available: 0, reserved: 0, sold: 0 }) })
        return () => { cancelled = true }
    }, [categoryId, portfolioType])

    if (!categoryId && !portfolioType) return null

    if (!counts) {
        return <div className="bg-white border border-gray-200 rounded-sm shadow-sm h-[132px] animate-pulse" />
    }

    const accent = STAT_COLOR_ACCENTS[widget.config?.color] || STAT_COLOR_ACCENTS.purple
    const IconComp = widget.config?.icon ? fieldIconComponent(widget.config.icon) : null

    return (
        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
            <div className={`h-[3px] ${accent.bar}`} />
            <div className="p-4">
                <div className="flex items-center gap-3 mb-4">
                    <div className={`w-11 h-11 rounded border flex items-center justify-center shadow-sm flex-shrink-0 ${accent.icon}`}>
                        {IconComp ? <Suspense fallback={null}><IconComp size={20} /></Suspense> : <Package size={20} />}
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-800">{widget.config?.title || widget.title || "Portföy Özeti"}</p>
                        <p className="text-[11px] text-gray-500 font-medium mt-0.5">{widget.config?.text || widget.text || "Stok özetiniz"}</p>
                    </div>
                </div>
                <div className="flex flex-col gap-1.5">
                    {[
                        { label: "Toplam Stok", value: counts.total },
                        { label: "Satışta",     value: counts.available },
                        { label: "Rezerve",     value: counts.reserved },
                        { label: "Satıldı",     value: counts.sold },
                    ].map((s, i) => (
                        <div key={i} className="flex items-center justify-between text-[11px] py-1 border-b border-gray-50 last:border-0">
                            <span className="text-gray-500 font-bold">{s.label}</span>
                            <span className="font-bold text-gray-800">{s.value}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

// demand_category_tree — Anasayfa'daki "Almak İstiyorum" kategori ağacını
// (bkz. CategoryTree.jsx) saran hazır widget — kendi kendine veri çeker,
// context/categoryId gerektirmez.
function DemandCategoryTreeWidgetCard({ widget }) {
    return <CategoryTree title={widget.config?.title || widget.title || "Almak İstiyorum"} />
}

// form_progress_summary — GenericDemandPage.jsx/PortfolioCategoryFormPage.jsx
// gibi sihirbaz/form sayfalarındaki "Talep/Kayıt Özeti" + "Form Tamamlanma
// Oranı" panelini (bkz. RightPanel.jsx) saran hazır widget. Bu widget
// KENDİ BAŞINA veri üretmez — panelin içeriği (canlı önizleme JSX'i,
// doluluk kontrol listesi) inherently sayfaya özgü olduğu için, çağıran
// sayfa bunları contextValues.summary/checks/tips ile besler (tıpkı fiyat
// kıyaslama widget'larının contextValues.marka/model beklemesi gibi).
// contextValues.checks yoksa (yanlışlıkla context'siz bir sayfaya
// eklenirse) "dürüst veri" ilkesiyle sessizce render edilmez.
//
// Başlık: sayfa "Talep Özeti" (müşteri) ya da "Kayıt Özeti" (uzman/galeri
// portföy) gibi FARKLI metinler kullanabiliyor ama widget TANIMI (config.
// title) her iki tarafta da AYNI paylaşılan kayıt — bu yüzden sayfanın
// verdiği contextValues.summaryTitle, admin'in widget.config.title'ından
// ÖNCELİKLİDİR.
// portfolio_media_upload — Fotoğraf/Belge galerisi + moderasyon rozeti
// (bkz. PortfolioMediaWidget.jsx) artık Vasıta/Emlak'a ÖZEL değil, herhangi
// bir kategorinin portföy formuna admin panelden (Widget Kütüphanesi) sağ/
// sol/orta panele eklenebilen bir widget — kullanıcının açık isteği: "resim
// ve belge yükleme işlemleri widget gibi sağa sola eklenebilecek şekilde
// tasarlansın, tamamiyle dinamik bir yapı istiyorum". contextValues.
// portfolioMedia YOKSA (sayfa henüz item/moderasyon state'i beslemiyorsa)
// sessizce render edilmez — "dürüst veri" ilkesi, diğer widget'larla aynı.
function PortfolioMediaUploadWidgetCard({ widget, contextValues }) {
    const m = contextValues?.portfolioMedia
    if (!m) return null
    return (
        <PortfolioMediaWidget
            itemId={m.itemId}
            itemTitle={m.itemTitle}
            isEdit={m.isEdit !== false}
            images={m.images}
            documents={m.documents}
            onImagesChange={m.onImagesChange}
            onDocumentsChange={m.onDocumentsChange}
            moderationStatus={m.moderationStatus}
            moderationNote={m.moderationNote}
            ownershipVerifiedAt={m.ownershipVerifiedAt}
            showImages={widget.config?.show_images !== false}
            showDocuments={widget.config?.show_documents !== false}
            imagesLabel={widget.config?.images_label || undefined}
            documentsLabel={widget.config?.documents_label || undefined}
            ownershipDocLabel={widget.config?.ownership_doc_label || ""}
            accent={widget.config?.accent || "purple"}
            basePath={m.basePath || "/agent/portfolio"}
        />
    )
}

function FormProgressSummaryWidgetCard({ widget, contextValues }) {
    if (!contextValues?.checks?.length) return null
    return (
        <RightPanel
            summaryTitle={contextValues.summaryTitle || widget.config?.title || widget.title || "Talep Özeti"}
            summary={contextValues.summary}
            checks={contextValues.checks}
            tips={contextValues.tips || []}
        />
    )
}

// Ortak "az emsal → dürüst uyarı" kartı — hem vasıta hem emlak fiyat
// kıyaslama widget'larında AYNI görünüm kullanılıyor.
function BenchmarkShell({ icon: Icon, title, text, children }) {
    return (
        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
            <div className="h-[3px] bg-purple-600" />
            <div className="p-4">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700 shadow-sm flex-shrink-0">
                        <Icon size={20} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-800">{title}</p>
                        <p className="text-[11px] text-gray-500 font-medium mt-0.5">{text}</p>
                    </div>
                </div>
                {children}
            </div>
        </div>
    )
}

function formatTL(v) {
    return Number(v).toLocaleString("tr-TR") + " ₺"
}

// vehicle_price_benchmark — seçili marka/model'e göre son 5 "satıldı"
// aracın ortalama fiyatı. "DÜRÜST VERİ": marka seçilmeden HİÇ render
// edilmez, yeterli emsal (bkz. backend MIN_COMPS) yoksa sahte bir ortalama
// göstermek yerine açıkça "yeterli veri yok" gösterir.
function VehiclePriceBenchmarkWidgetCard({ widget, contextValues }) {
    const marka = contextValues?.marka
    const model = contextValues?.model
    const [data, setData] = useState(null)

    useEffect(() => {
        if (!marka) { setData(null); return }
        let cancelled = false
        setData(null)
        api.get("/vehicle-price-benchmark", { params: { marka, model: model || undefined } })
            .then(res => { if (!cancelled) setData(res.data) })
            .catch(() => { if (!cancelled) setData({ has_data: false, count: 0 }) })
        return () => { cancelled = true }
    }, [marka, model])

    if (!marka) return null

    const title = widget.config?.title || widget.title || "Fiyat Kıyaslama"
    const text = widget.config?.text || widget.text || `${marka}${model ? " " + model : ""} — son satışlara göre`

    if (!data) {
        return <div className="bg-white border border-gray-200 rounded-sm shadow-sm h-[132px] animate-pulse" />
    }

    return (
        <BenchmarkShell icon={TrendingUp} title={title} text={text}>
            {data.has_data ? (
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] py-1 border-b border-gray-50">
                        <span className="text-gray-500 font-bold">Ortalama Fiyat</span>
                        <span className="font-bold text-gray-800">{formatTL(data.average_price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] py-1 border-b border-gray-50">
                        <span className="text-gray-500 font-bold">Fiyat Aralığı</span>
                        <span className="font-bold text-gray-800">{formatTL(data.min_price)} – {formatTL(data.max_price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] py-1">
                        <span className="text-gray-500 font-bold">Emsal Sayısı</span>
                        <span className="font-bold text-gray-800">{data.count}</span>
                    </div>
                </div>
            ) : (
                <p className="text-[11px] text-gray-400 font-medium italic">Bu marka/model için henüz yeterli sayıda tamamlanmış satış kaydı yok.</p>
            )}
        </BenchmarkShell>
    )
}

// realestate_price_benchmark — seçili emlak türü + il/ilçe'ye göre son 5
// "satıldı" ilanın ortalama fiyatı. Aynı "dürüst veri" kuralı geçerli.
function RealEstatePriceBenchmarkWidgetCard({ widget, categoryId, contextValues }) {
    const emlakTipi = contextValues?.emlakTipi
    const il = contextValues?.il
    const ilce = contextValues?.ilce
    const [data, setData] = useState(null)

    useEffect(() => {
        if (!il) { setData(null); return }
        let cancelled = false
        setData(null)
        api.get("/realestate-price-benchmark", { params: { category_id: categoryId, emlak_tipi: emlakTipi || undefined, il, ilce: ilce || undefined } })
            .then(res => { if (!cancelled) setData(res.data) })
            .catch(() => { if (!cancelled) setData({ has_data: false, count: 0 }) })
        return () => { cancelled = true }
    }, [categoryId, emlakTipi, il, ilce])

    if (!il) return null

    const title = widget.config?.title || widget.title || "Fiyat Kıyaslama"
    const text = widget.config?.text || widget.text || [emlakTipi, ilce, il].filter(Boolean).join(" — ")

    if (!data) {
        return <div className="bg-white border border-gray-200 rounded-sm shadow-sm h-[132px] animate-pulse" />
    }

    return (
        <BenchmarkShell icon={TrendingUp} title={title} text={text}>
            {data.has_data ? (
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] py-1 border-b border-gray-50">
                        <span className="text-gray-500 font-bold">Ortalama Fiyat</span>
                        <span className="font-bold text-gray-800">{formatTL(data.average_price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] py-1 border-b border-gray-50">
                        <span className="text-gray-500 font-bold">Fiyat Aralığı</span>
                        <span className="font-bold text-gray-800">{formatTL(data.min_price)} – {formatTL(data.max_price)}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] py-1">
                        <span className="text-gray-500 font-bold">Emsal Sayısı</span>
                        <span className="font-bold text-gray-800">{data.count}</span>
                    </div>
                </div>
            ) : (
                <p className="text-[11px] text-gray-400 font-medium italic">Bu bölge/emlak türü için henüz yeterli sayıda tamamlanmış satış kaydı yok.</p>
            )}
        </BenchmarkShell>
    )
}

export default function FormWidgets({ widgets = [], categoryId, contextValues }) {
    if (!widgets?.length) return null
    return (
        <>
            {widgets.map((w, i) => {
                if (w.type === "portfolio_stats") {
                    // Ne kategoriye bağlı (categoryId) ne de sayfa bazlı bir
                    // portföy türü (widget.config.portfolio_type) varsa —
                    // ör. müşteri/talep tarafı — sahte/sıfır sayı göstermek
                    // yerine hiç render etmiyoruz.
                    if (!categoryId && !w.config?.portfolio_type) return null
                    return <PortfolioStatsWidgetCard key={i} widget={w} categoryId={categoryId} />
                }
                if (w.type === "demand_category_tree") {
                    return <DemandCategoryTreeWidgetCard key={i} widget={w} />
                }
                if (w.type === "form_progress_summary") {
                    return <FormProgressSummaryWidgetCard key={i} widget={w} contextValues={contextValues} />
                }
                if (w.type === "vehicle_price_benchmark") {
                    // marka seçilmeden (contextValues.marka yok) HİÇ render
                    // edilmez — bkz. VehiclePriceBenchmarkWidgetCard doküman notu.
                    if (!contextValues?.marka) return null
                    return <VehiclePriceBenchmarkWidgetCard key={i} widget={w} contextValues={contextValues} />
                }
                if (w.type === "realestate_price_benchmark") {
                    if (!categoryId || !contextValues?.il) return null
                    return <RealEstatePriceBenchmarkWidgetCard key={i} widget={w} categoryId={categoryId} contextValues={contextValues} />
                }
                if (w.type === "portfolio_media_upload") {
                    return <PortfolioMediaUploadWidgetCard key={i} widget={w} contextValues={contextValues} />
                }
                if (w.config?.blocks?.length) {
                    return <BlockWidgetCard key={i} widget={w} />
                }
                return <WidgetCard key={i} widget={w} />
            })}
        </>
    )
}
