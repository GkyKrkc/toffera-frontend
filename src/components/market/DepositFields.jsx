import { useEffect, useState } from "react"
import { CalendarClock, ShieldCheck, Wallet } from "lucide-react"
import { getSiteSettings } from "@/lib/apiCache"

// 2026-11-27, Gökay: opsiyon günü + kapora — portföy formunda (varsayılan) ve teklif penceresinde
// (teklif bazında) aynı alanlar. Kapora alıcı kabul edince şirket hesabına ödenir; satış iki tarafın
// onayıyla gerçekleşirse fiyattan düşülür, alıcı vazgeçerse site ayarındaki oranda kesinti yapılır.
export const OPTION_DAYS = [1, 2, 3, 5, 7, 10, 14]

export function useDepositFee() {
    const [fee, setFee] = useState(10)
    useEffect(() => { getSiteSettings().then(s => s?.deposit_cancel_fee_percent != null && setFee(s.deposit_cancel_fee_percent)).catch(() => {}) }, [])
    return fee
}

const digits = v => String(v ?? "").replace(/\D/g, "")
const fmt = v => (digits(v) ? Number(digits(v)).toLocaleString("tr-TR") : "")

/**
 * @param {{ optionDays, depositAmount, onChange: ({option_days, deposit_amount}) => void, price?, title?, hint? }} props
 */
export default function DepositFields({ optionDays, depositAmount, onChange, price, title = "Opsiyon ve kapora", hint, required = false, error }) {
    const fee = useDepositFee()
    const dep = Number(digits(depositAmount)) || 0
    const pr = Number(digits(price)) || 0
    const tooHigh = pr > 0 && dep > pr

    return (
        <section className="rounded-lg border border-gray-200 p-4" aria-label={title}>
            <p className="text-emph font-semibold text-gray-900 flex items-center gap-2"><ShieldCheck size={16} className="text-amber-600" aria-hidden="true" /> {title}</p>
            <p className="text-meta text-gray-500 mt-0.5">{hint || "Alıcı teklifinizi kabul edince aracı bu süre boyunca ona ayırırsınız. Kapora isteğe bağlıdır; girilirse alıcı kabulden sonra kaporayı Teklif Meydanı hesabına öder."}</p>

            <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <label className="flex flex-col gap-1">
                    <span className="text-meta font-semibold text-gray-700 flex items-center gap-1.5"><CalendarClock size={14} aria-hidden="true" /> Opsiyon süresi</span>
                    <select value={optionDays || ""} onChange={e => onChange({ option_days: e.target.value ? Number(e.target.value) : null, deposit_amount: depositAmount })}
                            className="h-10 px-3 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-body text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20">
                        <option value="">Varsayılan (7 gün)</option>
                        {OPTION_DAYS.map(d => <option key={d} value={d}>{d} gün</option>)}
                    </select>
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-meta font-semibold text-gray-700 flex items-center gap-1.5"><Wallet size={14} aria-hidden="true" /> Opsiyon kaporası{required && <span className="text-red-600">*</span>}</span>
                    <span className="relative">
                        <input inputMode="numeric" value={fmt(depositAmount)} placeholder={required ? "Kapora tutarı" : "Kapora yok"} aria-required={required || undefined} aria-invalid={error ? true : undefined}
                               onChange={e => onChange({ option_days: optionDays, deposit_amount: digits(e.target.value) ? Number(digits(e.target.value)) : null })}
                               className={`w-full h-10 pl-3 pr-8 bg-white border rounded-md text-body text-gray-900 tabular-nums outline-none focus:ring-2 ${tooHigh || error ? "border-red-400 focus:ring-red-500/20" : "border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-purple-500/20"}`} />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-meta text-gray-500">₺</span>
                    </span>
                </label>
            </div>
            {tooHigh && <p className="text-meta text-red-600 mt-1.5">Kapora fiyattan büyük olamaz.</p>}
            {error && !tooHigh && <p role="alert" className="text-meta text-red-600 mt-1.5">{error}</p>}
            {dep > 0 && !tooHigh && (
                <ul className="mt-3 text-meta text-gray-600 space-y-1 list-disc pl-5">
                    <li>Alıcı kabul edince kapora ({dep.toLocaleString("tr-TR")} ₺) Teklif Meydanı hesabına ödenir; genel merkez onayından sonra araç {optionDays || 7} gün tekliflere kapanır.</li>
                    <li>Satış iki tarafın onayıyla gerçekleşirse kapora fiyattan düşülür ve size aktarılır{pr > 0 ? ` (alıcının kalan ödemesi ${(pr - dep).toLocaleString("tr-TR")} ₺)` : ""}.</li>
                    <li>Alıcı vazgeçerse veya süre dolarsa kaporadan %{fee} kesinti yapılır; siz vazgeçerseniz alıcıya tamamı iade edilir.</li>
                </ul>
            )}
        </section>
    )
}

/** Teklifte alıcıya gösterilen özet satırı: "2 gün opsiyon · Kapora 20.000 ₺" */
export function DepositSummary({ optionDays, depositAmount, className = "" }) {
    const fee = useDepositFee()
    const dep = Number(depositAmount) || 0
    return (
        <div className={`rounded-md bg-amber-50 border border-amber-200 px-3 py-2 ${className}`}>
            <p className="text-meta font-semibold text-amber-900 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1"><CalendarClock size={13} aria-hidden="true" /> {optionDays || 7} gün opsiyon</span>
                {dep > 0 && <span className="inline-flex items-center gap-1"><Wallet size={13} aria-hidden="true" /> Kapora {dep.toLocaleString("tr-TR")} ₺</span>}
            </p>
            {dep > 0 && (
                <p className="text-label text-amber-800 mt-0.5 leading-snug">
                    Kabul ederseniz kaporayı Teklif Meydanı hesabına ödersiniz; satış gerçekleşince fiyattan düşülür. Vazgeçerseniz %{fee} kesinti yapılır, satıcı vazgeçerse tamamı iade edilir.
                </p>
            )}
        </div>
    )
}

/**
 * 2026-12-03, Gökay: teklif detayında kabulden ÖNCE "Opsiyon ve kapora" kartı (mobil teklif detayının web karşılığı):
 * üç kutu (opsiyon günü · kapora · satışta kalan / fiyat) + numaralı adımlar.
 */
export function OptionDepositCard({ price, optionDays, depositAmount, className = "" }) {
    const fee = useDepositFee()
    const dep = Number(depositAmount) || 0
    const tl = v => `${Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
    const steps = dep > 0
        ? ["Opsiyonla: ürün senin için ayrılır, diğer teklifler elenir.", "Kaporayı Teklif Meydanı hesabına öde; genel merkez onaylar.", "Satış olunca iki taraf onaylar, kapora fiyattan düşülür.", "Satıcı vazgeçerse kaporanın tamamı iade edilir."]
        : ["Kabul et: ürün senin için ayrılır, diğer teklifler elenir.", "İletişim bilgileri karşılıklı açılır.", "Satış olunca \"Satışı onayla\" de."]
    return (
        <section className={`rounded-lg border border-amber-200 bg-amber-50 p-4 ${className}`} aria-labelledby="opsiyon-kapora">
            <h2 id="opsiyon-kapora" className="text-body font-semibold text-gray-900 flex items-center gap-1.5"><ShieldCheck size={15} className="text-amber-700" aria-hidden="true" /> Opsiyon ve kapora</h2>
            <dl className="mt-3 grid grid-cols-3 gap-2">
                {[["Opsiyon", `${optionDays || 7} gün`], ["Kapora", dep > 0 ? tl(dep) : "Yok"], [dep > 0 ? "Satışta kalan" : "Fiyat", tl(Math.max(0, Number(price) - dep))]].map(([l, v]) => (
                    <div key={l} className="rounded-md bg-white border border-amber-100 px-2.5 py-2">
                        <dt className="text-label text-gray-500">{l}</dt>
                        <dd className="text-emph font-bold text-gray-900 tabular-nums">{v}</dd>
                    </div>
                ))}
            </dl>
            <ol className="mt-3 space-y-1 text-meta text-amber-900">
                {steps.map((x, i) => <li key={i} className="flex gap-2"><span className="font-bold tabular-nums">{i + 1}.</span><span>{x}</span></li>)}
            </ol>
            {dep > 0 && <p className="mt-2 text-label text-amber-800">Kaporayı ödedikten sonra sen vazgeçersen %{fee} kesinti yapılır.</p>}
        </section>
    )
}

/** Teklif penceresinde (opsiyon süresi seçiminin altında) yalnızca kapora alanı + koşullar. */
export function DepositInput({ value, onChange, price, optionDays, error }) {
    const fee = useDepositFee()
    const dep = Number(digits(value)) || 0
    const pr = Number(digits(price)) || 0
    const tooHigh = pr > 0 && dep > pr
    return (
        <div className="flex flex-col gap-1">
            <label className="text-emph font-medium text-gray-700 flex items-center gap-1.5" htmlFor="offer-deposit">
                <Wallet size={14} className="text-gray-400" aria-hidden="true" /> Opsiyon kaporası <span className="text-red-600">*</span>
            </label>
            <span className="relative">
                <input id="offer-deposit" inputMode="numeric" value={fmt(value)} placeholder="Kapora tutarı" aria-required="true" aria-invalid={error ? true : undefined}
                       onChange={e => onChange(digits(e.target.value) ? Number(digits(e.target.value)) : null)}
                       className={`w-full pl-3 pr-8 py-2.5 border rounded-lg text-emph font-semibold text-gray-900 tabular-nums outline-none focus:ring-2 placeholder:font-normal placeholder:text-gray-400 ${tooHigh || error ? "border-red-400 focus:ring-red-400" : "border-gray-300 focus:ring-purple-400 focus:border-purple-400"}`} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-meta text-gray-500">₺</span>
            </span>
            {tooHigh
                ? <p className="text-meta text-red-600">Kapora teklif fiyatından büyük olamaz.</p>
                : error ? <p role="alert" className="text-meta text-red-600">{error}</p>
                : dep > 0 && (
                    <p className="text-meta text-gray-500 leading-snug">
                        Alıcı kabul edince {dep.toLocaleString("tr-TR")} ₺ kaporayı Teklif Meydanı hesabına öder; onaydan sonra araç {optionDays || 7} gün tekliflere kapanır.
                        Satış gerçekleşince fiyattan düşülüp size aktarılır. Alıcı vazgeçerse %{fee} kesinti yapılır; siz vazgeçerseniz alıcıya tamamı iade edilir.
                    </p>
                )}
        </div>
    )
}
