// Sayfa üst paneli — il sayfası (CityDemandsPage) üst satırıyla aynı şablon:
// desenli gri zemin (bg-gray-200 + tm-stripes), masaüstünde 60px yükseklik,
// alttaki 3/6/3 sütunlarla hizalı: sol = başlık, orta = açıklama, sağ = rozet/düğmeler.
// 2026-11-10, Gökay: "hesabım menüsündeki tüm sayfalara bu mantığı uygulayalım".
// Telefonda alt alta dizilir.
export default function TopPanel({ title, badge, label, icon: Icon, description, actions, className = "" }) {
    return (
        <section className={`mb-4 p-3 rounded-lg bg-gray-200 tm-stripes space-y-2 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center lg:min-h-[60px] lg:py-2 lg:px-3 ${className}`}>
            <div className="lg:col-span-3 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                    {badge && <span className="shrink-0">{badge}</span>}
                    <h1 className="text-title font-semibold text-gray-900 leading-tight flex items-center gap-1.5 min-w-0">
                        {Icon && <Icon size={16} className="text-purple-700 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{title}</span>
                    </h1>
                </div>
                {label && <p className="text-meta text-gray-600 mt-0.5 truncate">{label}</p>}
            </div>
            <div className="lg:col-span-6 min-w-0">
                {typeof description === "string" ? <p className="text-meta text-gray-600 leading-snug lg:line-clamp-2">{description}</p> : description}
            </div>
            <div className="lg:col-span-3 min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-2 lg:justify-end">
                {actions}
            </div>
        </section>
    )
}
