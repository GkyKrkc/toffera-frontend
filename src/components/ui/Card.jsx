// Ortak kart — beyaz, rounded-lg, shadow-sm (bkz. frontend/DESIGN.md).
import { cn } from "@/lib/utils"

export default function Card({ as: Tag = "div", padded = true, className, children, ...rest }) {
    return (
        <Tag className={cn("bg-white rounded-lg shadow-sm", padded && "p-4", className)} {...rest}>
            {children}
        </Tag>
    )
}

// Kart başlığı: sol başlık + isteğe bağlı sağ işlem.
export function CardTitle({ children, action, className }) {
    return (
        <div className={cn("flex items-center justify-between gap-3 mb-3", className)}>
            <h2 className="text-title font-semibold text-gray-900">{children}</h2>
            {action}
        </div>
    )
}
