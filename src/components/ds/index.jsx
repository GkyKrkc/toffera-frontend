// ─────────────────────────────────────────────────────────────
// Tasarım sistemi (ds) bileşenleri — 2026-10-17. Tüm renkler/ölçüler
// --tm-* CSS değişkenlerinden (bkz. ./theme.js). Ölçüler:
//   kontrol yüksekliği  sm 36 · md 40 · lg 44 (telefonda dokunmatik için lg)
//   köşe  --tm-radius-sm 8 (kontrol) · --tm-radius 10 (kart) · --tm-radius-lg 14
// Şimdilik /tasarim önizlemesinde; onaylanınca sayfalar buna taşınacak.
// ─────────────────────────────────────────────────────────────
import { forwardRef, useId, useState } from "react"
import { ChevronDown, Loader2, Check, X, Info, AlertTriangle, CheckCircle2, XCircle } from "lucide-react"

const cx = (...a) => a.filter(Boolean).join(" ")

const SIZE = { sm: "h-9 px-3 text-[13px] gap-1.5", md: "h-10 px-4 text-[14px] gap-2", lg: "h-11 px-5 text-[15px] gap-2" }
const VARIANT = {
    primary: "bg-(--tm-primary) text-white hover:bg-(--tm-primary-hover) shadow-(--tm-shadow)",
    accent: "bg-(--tm-accent) text-(--tm-accent-ink) hover:brightness-95 shadow-(--tm-shadow)",
    secondary: "bg-(--tm-primary-soft) text-(--tm-primary-ink) hover:brightness-[.97]",
    outline: "bg-(--tm-surface) text-(--tm-ink) border border-(--tm-border-strong) hover:bg-(--tm-subtle)",
    ghost: "text-(--tm-ink-2) hover:bg-(--tm-subtle) hover:text-(--tm-ink)",
    danger: "bg-(--tm-danger) text-white hover:brightness-95",
    link: "text-(--tm-primary) hover:underline px-0 h-auto",
}

export const Button = forwardRef(function Button({ variant = "primary", size = "md", loading = false, icon: Icon, iconRight: IconRight, full, className, children, disabled, ...rest }, ref) {
    return (
        <button ref={ref} type="button" disabled={disabled || loading} {...rest}
                className={cx("inline-flex items-center justify-center rounded-(--tm-radius-sm) font-semibold whitespace-nowrap transition-colors outline-none",
                    "focus-visible:ring-4 focus-visible:ring-(--tm-primary-ring)/60 disabled:opacity-50 disabled:pointer-events-none",
                    variant !== "link" && SIZE[size], VARIANT[variant], full && "w-full", className)}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : Icon && <Icon size={size === "sm" ? 15 : 17} />}
            {children}
            {IconRight && !loading && <IconRight size={size === "sm" ? 15 : 17} />}
        </button>
    )
})

// Etiket + kontrol + yardım/hata — tüm form elemanları bunu kullanır.
export function Field({ label, required, help, error, htmlFor, children, className }) {
    return (
        <div className={cx("flex flex-col gap-1.5", className)}>
            {label && (
                <label htmlFor={htmlFor} className="text-[13px] font-medium text-(--tm-ink)">
                    {label}{required && <span className="text-(--tm-danger) ml-0.5">*</span>}
                </label>
            )}
            {children}
            {error ? <p className="text-[12.5px] text-(--tm-danger) flex items-center gap-1"><XCircle size={13} />{error}</p>
                : help && <p className="text-[12.5px] text-(--tm-muted)">{help}</p>}
        </div>
    )
}

const controlCls = (error, size = "md") => cx(
    "w-full bg-(--tm-surface) border rounded-(--tm-radius-sm) text-(--tm-ink) placeholder:text-(--tm-muted) outline-none transition-[border,box-shadow]",
    "disabled:bg-(--tm-subtle) disabled:text-(--tm-muted) disabled:cursor-not-allowed",
    error ? "border-(--tm-danger) focus:ring-4 focus:ring-(--tm-danger)/15"
        : "border-(--tm-border-strong) hover:border-(--tm-muted) focus:border-(--tm-primary) focus:ring-4 focus:ring-(--tm-primary-ring)/40",
    size === "lg" ? "h-11 text-[15px]" : size === "sm" ? "h-9 text-[13px]" : "h-10 text-[14px]",
)

export const Input = forwardRef(function Input({ label, required, help, error, icon: Icon, suffix, size, className, id, ...rest }, ref) {
    const auto = useId(); const fid = id || auto
    return (
        <Field label={label} required={required} help={help} error={error} htmlFor={fid} className={className}>
            <div className="relative">
                {Icon && <Icon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-(--tm-muted) pointer-events-none" />}
                <input ref={ref} id={fid} aria-invalid={!!error} {...rest} className={cx(controlCls(error, size), Icon ? "pl-9" : "pl-3", suffix ? "pr-10" : "pr-3")} />
                {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-(--tm-muted)">{suffix}</span>}
            </div>
        </Field>
    )
})

export function Select({ label, required, help, error, options = [], placeholder = "Seçin…", size, className, id, ...rest }) {
    const auto = useId(); const fid = id || auto
    return (
        <Field label={label} required={required} help={help} error={error} htmlFor={fid} className={className}>
            <div className="relative">
                <select id={fid} aria-invalid={!!error} {...rest} className={cx(controlCls(error, size), "appearance-none pl-3 pr-9 cursor-pointer")}>
                    {placeholder && <option value="">{placeholder}</option>}
                    {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-(--tm-muted) pointer-events-none" />
            </div>
        </Field>
    )
}

export function Textarea({ label, required, help, error, className, id, rows = 4, ...rest }) {
    const auto = useId(); const fid = id || auto
    return (
        <Field label={label} required={required} help={help} error={error} htmlFor={fid} className={className}>
            <textarea id={fid} rows={rows} aria-invalid={!!error} {...rest} className={cx(controlCls(error), "h-auto py-2.5 px-3 resize-y leading-[22px]")} />
        </Field>
    )
}

export function Checkbox({ label, description, checked, onChange, disabled }) {
    return (
        <label className={cx("flex items-start gap-3 cursor-pointer select-none", disabled && "opacity-50 cursor-not-allowed")}>
            <span className={cx("mt-0.5 w-5 h-5 shrink-0 rounded-[6px] border flex items-center justify-center transition-colors",
                checked ? "bg-(--tm-primary) border-(--tm-primary) text-white" : "bg-(--tm-surface) border-(--tm-border-strong)")}>
                {checked && <Check size={13} strokeWidth={3} />}
            </span>
            <input type="checkbox" className="sr-only" checked={!!checked} disabled={disabled} onChange={e => onChange?.(e.target.checked)} />
            <span>
                <span className="block text-[14px] text-(--tm-ink)">{label}</span>
                {description && <span className="block text-[13px] text-(--tm-muted)">{description}</span>}
            </span>
        </label>
    )
}

export function RadioCards({ options, value, onChange, columns = 2 }) {
    return (
        <div className={cx("grid gap-2.5", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")} role="radiogroup">
            {options.map(o => {
                const on = value === o.value
                return (
                    <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onChange?.(o.value)}
                            className={cx("text-left p-4 rounded-(--tm-radius) border transition-colors flex items-start gap-3",
                                on ? "border-(--tm-primary) bg-(--tm-primary-soft) ring-1 ring-(--tm-primary)" : "border-(--tm-border) bg-(--tm-surface) hover:border-(--tm-border-strong)")}>
                        <span className={cx("mt-0.5 w-[18px] h-[18px] shrink-0 rounded-full border-2 flex items-center justify-center", on ? "border-(--tm-primary)" : "border-(--tm-border-strong)")}>
                            {on && <span className="w-2 h-2 rounded-full bg-(--tm-primary)" />}
                        </span>
                        <span>
                            <span className="block text-[14px] font-semibold text-(--tm-ink)">{o.label}</span>
                            {o.description && <span className="block text-[13px] text-(--tm-muted) mt-0.5">{o.description}</span>}
                        </span>
                    </button>
                )
            })}
        </div>
    )
}

export function Switch({ checked, onChange, label, description }) {
    return (
        <label className="flex items-center justify-between gap-4 cursor-pointer select-none">
            <span>
                <span className="block text-[14px] text-(--tm-ink)">{label}</span>
                {description && <span className="block text-[13px] text-(--tm-muted)">{description}</span>}
            </span>
            <button type="button" role="switch" aria-checked={!!checked} onClick={() => onChange?.(!checked)}
                    className={cx("relative w-11 h-6 rounded-full shrink-0 transition-colors", checked ? "bg-(--tm-primary)" : "bg-(--tm-border-strong)")}>
                <span className={cx("absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
            </button>
        </label>
    )
}

export function Segmented({ options, value, onChange, full }) {
    return (
        <div className={cx("inline-flex p-1 rounded-(--tm-radius-sm) bg-(--tm-subtle) border border-(--tm-border)", full && "w-full")} role="tablist">
            {options.map(o => {
                const on = value === o.value
                return (
                    <button key={o.value} type="button" role="tab" aria-selected={on} onClick={() => onChange?.(o.value)}
                            className={cx("h-8 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors", full && "flex-1",
                                on ? "bg-(--tm-surface) text-(--tm-ink) shadow-(--tm-shadow)" : "text-(--tm-muted) hover:text-(--tm-ink)")}>
                        {o.icon && <o.icon size={14} />}{o.label}
                        {o.count != null && <span className={cx("text-[11.5px] tabular-nums", on ? "text-(--tm-primary)" : "")}>{o.count}</span>}
                    </button>
                )
            })}
        </div>
    )
}

const TONE = {
    neutral: "bg-(--tm-subtle) text-(--tm-ink-2)", primary: "bg-(--tm-primary-soft) text-(--tm-primary-ink)", accent: "bg-(--tm-accent-soft) text-(--tm-ink)",
    success: "bg-(--tm-success-soft) text-(--tm-success)", warning: "bg-(--tm-warning-soft) text-(--tm-warning)", danger: "bg-(--tm-danger-soft) text-(--tm-danger)", info: "bg-(--tm-info-soft) text-(--tm-info)",
}
export function Badge({ tone = "neutral", icon: Icon, children, className }) {
    return <span className={cx("inline-flex items-center gap-1 h-6 px-2 rounded-full text-[12px] font-medium whitespace-nowrap", TONE[tone], className)}>{Icon && <Icon size={12} />}{children}</span>
}

export function Card({ className, padded = true, children, ...rest }) {
    // Kendi zemini verilmişse (ör. bg-(--tm-primary)) varsayılan beyaz zemin eklenmez — CSS sırası çakışmasın.
    const ownBg = /(^|\s)bg-/.test(className || "")
    return <div {...rest} className={cx(!ownBg && "bg-(--tm-surface)", "border border-(--tm-border) rounded-(--tm-radius) shadow-(--tm-shadow)", padded && "p-5", className)}>{children}</div>
}

const ALERT = {
    info: { icon: Info, cls: "bg-(--tm-info-soft) text-(--tm-info)" }, success: { icon: CheckCircle2, cls: "bg-(--tm-success-soft) text-(--tm-success)" },
    warning: { icon: AlertTriangle, cls: "bg-(--tm-warning-soft) text-(--tm-warning)" }, danger: { icon: XCircle, cls: "bg-(--tm-danger-soft) text-(--tm-danger)" },
}
export function Alert({ tone = "info", title, children, onClose }) {
    const a = ALERT[tone]
    return (
        <div role="status" className={cx("flex gap-3 p-4 rounded-(--tm-radius)", a.cls)}>
            <a.icon size={18} className="shrink-0 mt-0.5" />
            <div className="flex-1 text-[14px] leading-[22px]">
                {title && <p className="font-semibold">{title}</p>}
                <div className="text-(--tm-ink-2)">{children}</div>
            </div>
            {onClose && <button type="button" onClick={onClose} aria-label="Kapat" className="shrink-0 opacity-60 hover:opacity-100"><X size={16} /></button>}
        </div>
    )
}

export function EmptyState({ icon: Icon, title, children, action }) {
    return (
        <div className="text-center px-6 py-10">
            {Icon && <span className="mx-auto w-12 h-12 rounded-(--tm-radius) bg-(--tm-primary-soft) text-(--tm-primary) flex items-center justify-center"><Icon size={22} /></span>}
            <p className="mt-4 text-[16px] font-semibold text-(--tm-ink)">{title}</p>
            {children && <p className="mt-1 text-[14px] text-(--tm-muted) max-w-md mx-auto">{children}</p>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}

export function Skeleton({ className }) {
    return <div className={cx("animate-pulse rounded-(--tm-radius-sm) bg-(--tm-subtle)", className)} />
}

// Telefonda alttan açılan panel (masaüstünde ortada modal).
export function Sheet({ open, onClose, title, children, footer }) {
    if (!open) return null
    return (
        <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
            <div className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="relative w-full sm:max-w-md bg-(--tm-surface) rounded-t-(--tm-radius-lg) sm:rounded-(--tm-radius-lg) shadow-(--tm-shadow-lg) max-h-[85vh] flex flex-col">
                <div className="sm:hidden mx-auto mt-2 w-10 h-1 rounded-full bg-(--tm-border-strong)" />
                <div className="flex items-center justify-between px-5 h-14 border-b border-(--tm-border)">
                    <p className="text-[16px] font-semibold text-(--tm-ink)">{title}</p>
                    <button type="button" onClick={onClose} aria-label="Kapat" className="w-9 h-9 -mr-2 flex items-center justify-center rounded-full hover:bg-(--tm-subtle)"><X size={18} /></button>
                </div>
                <div className="p-5 overflow-y-auto">{children}</div>
                {footer && <div className="p-4 border-t border-(--tm-border)">{footer}</div>}
            </div>
        </div>
    )
}

export function useToggle(init = false) {
    const [v, set] = useState(init)
    return [v, () => set(x => !x), set]
}
