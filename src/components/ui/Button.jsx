import { forwardRef } from "react"
import { cn } from "@/lib/utils"

// 2026-11-09: tasarım kuralları (frontend/DESIGN.md). Eski adlar
// (default/hero/outline) geriye dönük uyum için duruyor.
const BASE =
    "inline-flex items-center justify-center gap-2 rounded-lg text-emph font-semibold whitespace-nowrap transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none"

const STYLES = {
    variant: {
        primary:   "bg-purple-700 text-white hover:bg-purple-800 shadow-sm",
        default:   "bg-purple-700 text-white hover:bg-purple-800 shadow-sm",
        hero:      "bg-purple-700 text-white hover:bg-purple-800 shadow-sm",
        secondary: "bg-white border border-gray-300 text-gray-700 hover:border-purple-300 hover:text-purple-700",
        outline:   "bg-white border border-gray-300 text-gray-700 hover:border-purple-300 hover:text-purple-700",
        soft:      "bg-purple-50 text-purple-700 hover:bg-purple-100",
        ghost:     "text-gray-600 hover:bg-gray-100",
        seller:    "bg-orange-500 text-white hover:bg-orange-600 shadow-sm",
        danger:    "bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-400",
        link:      "text-purple-700 underline-offset-4 hover:underline p-0 h-auto",
    },
    size: {
        sm:   "h-8 px-3 text-meta",
        md:   "h-10 px-4",
        lg:   "h-12 px-6",
        icon: "h-10 w-10",
    },
}

const buttonVariants = ({ variant = "primary", size = "md" } = {}) =>
    cn(BASE, STYLES.variant[variant] || STYLES.variant.primary, STYLES.size[size] || STYLES.size.md)

const Button = forwardRef(({ className, variant, size, children, loading, ...props }, ref) => {
    return (
        <button
            ref={ref}
            className={cn(buttonVariants({ variant, size }), className)}
            disabled={loading || props.disabled}
            {...props}
        >
            {loading && (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                </svg>
            )}
            {children}
        </button>
    )
})

Button.displayName = "Button"

export { Button, buttonVariants }