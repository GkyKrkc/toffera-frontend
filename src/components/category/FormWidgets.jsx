// ─────────────────────────────────────────────────────────────
// FormWidgets.jsx
// Admin panelde (Kategori Yönetimi > Formlar > bir form) tanımlanan
// sol/sağ panel widget'larını render eder — bkz. DynamicForm.left_widgets/
// right_widgets, DemandController::categories() (withCustomerFormSchema).
// SADECE müşteri/talep tarafında (GenericDemandPage.jsx) kullanılır —
// portföy (agent) tarafına bilerek eklenmedi.
//
// widget: { title, text, link_url, link_label, style }
//   style: "light" (beyaz kart) | "dark" (koyu "İpucu" kartı) |
//          "purple" (mor dikkat kutusu) — üçü de sitede zaten var olan
//          görsel dilin aynısı, yeni bir stil icat edilmedi.
//   link_url: "/" ile başlıyorsa dahili (react-router Link), aksi halde
//             harici (yeni sekmede açılan <a>) kabul edilir.
// ─────────────────────────────────────────────────────────────
import { Link } from "react-router-dom"
import { ArrowRight, ExternalLink } from "lucide-react"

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

export default function FormWidgets({ widgets = [] }) {
    if (!widgets?.length) return null
    return (
        <>
            {widgets.map((w, i) => <WidgetCard key={i} widget={w} />)}
        </>
    )
}
