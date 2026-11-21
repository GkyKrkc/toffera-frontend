// Ortak widget kabuğu (2026-11-16: HomeWidgets.jsx'ten ayrıldı — talep/teklif detay
// gibi sayfalar anasayfa widget'larının tamamını yüklemeden aynı başlığı kullansın).
// Beyaz kart + başlık satırı: ikon kutusu (sarı ya da arduvaz, GÖLGESİZ), başlık,
// sağda isteğe bağlı bağlantı ya da `aside` (rozet, sayaç…).
import { Link } from "react-router-dom"

export function WidgetShell({ icon: Icon, tone = "brand", title, link, aside, children, className = "", bodyClass = "px-3.5 pb-3.5", as: Tag = "section", headingLevel = "h3" }) {
    const H = headingLevel
    return (
        <Tag className={`bg-white rounded-lg shadow-sm overflow-hidden flex flex-col ${className}`} aria-label={typeof title === "string" ? title : undefined}>
            <header className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
                <H className="flex items-center gap-2 text-emph font-semibold text-gray-900 min-w-0">
                    <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                        tone === "slate" ? "bg-header text-white" : "bg-brand text-ink"}`}>
                        <Icon size={14} strokeWidth={2.25} aria-hidden="true" />
                    </span>
                    <span className="truncate">{title}</span>
                </H>
                {aside}
                {link && (
                    <Link to={link.to} className="shrink-0 text-label font-semibold !text-header hover:!text-ink">{link.label}</Link>
                )}
            </header>
            <div className={`flex-1 ${bodyClass}`}>{children}</div>
        </Tag>
    )
}

export default WidgetShell
