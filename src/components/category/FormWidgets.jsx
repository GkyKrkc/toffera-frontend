// ─────────────────────────────────────────────────────────────
// FormWidgets.jsx
// Admin panelde (Kategori Yönetimi > Formlar > bir form) tanımlanan
// sol/sağ panel widget'larını render eder — bkz. DynamicForm.left_widgets/
// right_widgets, DemandController::categories() (withCustomerFormSchema),
// PortfolioController::availableCategories(). Aynı liste hem müşteri/talep
// tarafında (GenericDemandPage.jsx) hem de jenerik portföy tarafında
// (PortfolioCategoryFormPage.jsx) render edilir.
//
// widget: { title, text, link_url, link_label, style, type }
//   type: "content" (varsayılan, boşsa da aynı) = sabit metin kartı.
//         "portfolio_stats" = SADECE portföy tarafında (categoryId prop'u
//         verildiğinde) anlamlı — kullanıcının bu kategorideki portföy
//         kayıtlarından Toplam/Satışta/Rezerve/Satıldı sayılarını anlık
//         hesaplar (bkz. Vasıta portföy formundaki "Vasıta Portföyü"
//         kartının admin panelden yönetilebilir karşılığı). categoryId
//         verilmezse (müşteri/talep tarafı) sessizce hiç render edilmez —
//         "dürüst veri" ilkesi: sahte/0 sayı göstermek yerine hiç gösterme.
//   style: "light" (beyaz kart) | "dark" (koyu "İpucu" kartı) |
//          "purple" (mor dikkat kutusu) — üçü de sitede zaten var olan
//          görsel dilin aynısı, yeni bir stil icat edilmedi.
//   link_url: "/" ile başlıyorsa dahili (react-router Link), aksi halde
//             harici (yeni sekmede açılan <a>) kabul edilir.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, ExternalLink, Package } from "lucide-react"
import api from "@/lib/axios"

const STYLES = {
    light:  { wrap: "bg-white border border-gray-200 rounded-sm shadow-sm p-4",       title: "text-gray-800", text: "text-gray-500", link: "text-purple-700 hover:text-purple-800" },
    dark:   { wrap: "bg-gray-900 border border-gray-800 rounded-sm shadow-sm p-4",    title: "text-white",    text: "text-gray-400",  link: "text-purple-400 hover:text-purple-300" },
    purple: { wrap: "bg-purple-50/60 border border-purple-100 rounded-sm p-4",        title: "text-purple-900", text: "text-purple-700", link: "text-purple-700 hover:text-purple-900" },
}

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

// Vasıta portföy formundaki (VehicleFormPage.jsx) hardcoded "Vasıta
// Portföyü" kartıyla AYNI görsel — sadece kaynak artık herhangi bir
// kategori için, o kategoriye ait GERÇEK kayıt sayıları (bkz.
// /my-portfolio?category_id=...).
function PortfolioStatsWidgetCard({ widget, categoryId }) {
    const [counts, setCounts] = useState(null)

    useEffect(() => {
        let cancelled = false
        api.get("/my-portfolio", { params: { category_id: categoryId, per_page: 1000 } })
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
    }, [categoryId])

    if (!counts) {
        return <div className="bg-white border border-gray-200 rounded-sm shadow-sm h-[132px] animate-pulse" />
    }

    return (
        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
            <div className="h-[3px] bg-purple-600" />
            <div className="p-4">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700 shadow-sm flex-shrink-0">
                        <Package size={20} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-gray-800">{widget.title || "Portföy Özeti"}</p>
                        <p className="text-[11px] text-gray-500 font-medium mt-0.5">{widget.text || "Stok özetiniz"}</p>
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

export default function FormWidgets({ widgets = [], categoryId }) {
    if (!widgets?.length) return null
    return (
        <>
            {widgets.map((w, i) => {
                if (w.type === "portfolio_stats") {
                    // Müşteri/talep tarafında categoryId verilmez — burada
                    // sahte/sıfır sayı göstermek yerine hiç render etmiyoruz.
                    if (!categoryId) return null
                    return <PortfolioStatsWidgetCard key={i} widget={w} categoryId={categoryId} />
                }
                return <WidgetCard key={i} widget={w} />
            })}
        </>
    )
}
