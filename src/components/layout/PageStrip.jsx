import { ArrowLeft } from "lucide-react"

/**
 * 2026-11-27, Gökay: "Sayfa şeridi" — sayfanın en üstündeki gri çizgili panel (zemin: .tm-stripes,
 * bkz. index.css). Solda geri dön (+ isteğe bağlı başlık/alt satır), sağda sayfaya özel eylemler.
 * Talep (market/:id), teklif detayı, vitrin, il sayfası aynı şeridi kullanır — tek yerden değişir.
 *
 *   <PageStrip onBack={() => navigate(-1)} title="Vitrin" subtitle="Tüm Türkiye · 12 ilan">
 *       ...sağdaki düğmeler
 *   </PageStrip>
 */
export const stripButtonClass = "h-9 px-3 inline-flex items-center gap-1.5 rounded-md bg-white border border-gray-300 hover:border-gray-400 text-meta font-semibold text-gray-700 hover:text-gray-900 transition-colors"

export default function PageStrip({ onBack, backLabel: backLabelProp, title, subtitle, children, className = "" }) {
    const backLabel = backLabelProp || "Geri dön"
    return (
        <div className={`mb-4 min-h-[60px] px-3 py-2.5 rounded-lg bg-gray-200 tm-stripes flex flex-wrap items-center justify-between gap-3 ${className}`}>
            <div className="flex items-center gap-3 min-w-0">
                {onBack && (
                    <button type="button" onClick={onBack} className={`${stripButtonClass} shrink-0`}>
                        <ArrowLeft size={14} aria-hidden="true" /> {backLabel}
                    </button>
                )}
                {(title || subtitle) && (
                    <div className="min-w-0">
                        {title && <h1 className="text-title font-semibold text-gray-900 leading-tight truncate">{title}</h1>}
                        {subtitle && <div className="text-meta text-gray-600 flex items-center gap-1 truncate">{subtitle}</div>}
                    </div>
                )}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2 min-w-0">{children}</div>}
        </div>
    )
}
