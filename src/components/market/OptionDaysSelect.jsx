// Teklifin opsiyon süresi (2026-11-17, Gökay: "opsiyonlama süresini teklif eden satıcı belirlemeli —
// teklifim şu kadar gün opsiyonludur demeli"). Sunucu ile aynı liste: OfferOptionService::ALLOWED_DAYS.
// Eski tekliflerde süre yoksa varsayılan 7 gün.
import { Timer } from "lucide-react"

export const OPTION_DAYS = [1, 2, 3, 5, 7, 10, 14]
export const DEFAULT_OPTION_DAYS = 7
export const optionDaysOf = offer => Number(offer?.option_days) || DEFAULT_OPTION_DAYS

/** Satıcının teklif formunda süre seçimi (düğme grubu). */
export default function OptionDaysSelect({ value, onChange, compact = false }) {
    const v = Number(value) || DEFAULT_OPTION_DAYS
    return (
        <fieldset className="min-w-0">
            <legend className={`flex items-center gap-1.5 font-medium text-gray-700 ${compact ? "text-meta" : "text-emph"}`}>
                <Timer size={compact ? 12 : 14} className="text-gray-400" aria-hidden="true" /> Opsiyon süresi
            </legend>
            <div role="radiogroup" className="mt-1 flex flex-wrap gap-1">
                {OPTION_DAYS.map(d => (
                    <button key={d} type="button" role="radio" aria-checked={v === d} onClick={() => onChange(d)}
                            className={`${compact ? "h-7 px-2 text-label" : "h-8 px-2.5 text-meta"} rounded-md font-semibold tabular-nums border transition-colors ${
                                v === d ? "bg-ink text-brand border-ink" : "bg-white text-gray-700 border-gray-200 hover:border-ink"}`}>
                        {d} gün
                    </button>
                ))}
            </div>
            <p className={`mt-1 text-gray-500 leading-snug ${compact ? "text-label" : "text-meta"}`}>
                Alıcı teklifinizi kabul ederse ürün {v} gün boyunca ona ayrılır; bu sürede diğer alıcılara teklif veremezsiniz.
            </p>
        </fieldset>
    )
}

/** Alıcının gördüğü küçük rozet: "5 gün opsiyon". */
export function OptionDaysChip({ offer, className = "" }) {
    return (
        <span title="Teklifi kabul ederseniz ürün bu süre boyunca sizin için ayrılır." className={`inline-flex items-center gap-1 rounded-full bg-brand-soft text-ink text-label font-semibold px-2 py-0.5 tabular-nums ${className}`}>
            <Timer size={11} aria-hidden="true" /> {optionDaysOf(offer)} gün opsiyon{Number(offer?.deposit_amount) > 0 ? ` · Kapora ${Number(offer.deposit_amount).toLocaleString("tr-TR")} ₺` : ""}
        </span>
    )
}
