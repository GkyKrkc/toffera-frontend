// Ortak sayfa başlığı — her iç sayfada aynı blok (bkz. frontend/DESIGN.md).
import { cn } from "@/lib/utils"

export default function PageHeader({ title, description, actions, breadcrumb, className }) {
    return (
        <div className={cn("mb-5", className)}>
            {breadcrumb && <div className="mb-3">{breadcrumb}</div>}
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-page font-bold text-gray-900">{title}</h1>
                    {description && <p className="text-body text-gray-500 mt-1">{description}</p>}
                </div>
                {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
            </div>
        </div>
    )
}
