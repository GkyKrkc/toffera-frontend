// Ortak boş durum — kart içinde ortalı (bkz. frontend/DESIGN.md).
import { cn } from "@/lib/utils"

export default function EmptyState({ icon: Icon, title, description, action, className }) {
    return (
        <div className={cn("flex flex-col items-center text-center px-6 py-10", className)}>
            {Icon && (
                <div className="w-12 h-12 rounded-lg bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6" />
                </div>
            )}
            <h3 className="text-emph font-semibold text-gray-900">{title}</h3>
            {description && <p className="text-body text-gray-500 mt-1 max-w-md">{description}</p>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}
