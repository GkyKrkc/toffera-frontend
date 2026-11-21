// W73 Aktif / Sonuçlanan seçimi (2026-11-17, Gökay: "il sayfasında sol taraftaki aktif ve
// sonuçlanan modülü için şık bir widget"). Eski iki sekmeli küçük geçişin yerine:
//   - iki seçim kutusu: ikon, büyük sayı, ad, alt yazı (aktif: bugün eklenen; sonuçlanan: son 6 ay)
//     seçili kutu arduvaz zemin + sarı sayı
//   - altında oran çubuğu: aktif (sarı) / sonuçlanan (arduvaz), "taleplerin %X'i sonuçlandı"
// props: { value: "" | "sonuclanan", onChange, active, closed, todayAdded, compact }
// Davranış eskisiyle aynı: seçim listeyi ve kategori sayılarını değiştirir (CityDemandsPage).
import { MailOpen, MailCheck } from "lucide-react"

const fmt = n => typeof n === "number" ? n.toLocaleString("tr-TR") : "–"

export default function StatusSwitchWidget({ value = "", onChange = () => {}, active, closed, todayAdded, compact = false }) {
    const total = (active || 0) + (closed || 0)
    const closedPct = total > 0 ? Math.round(((closed || 0) / total) * 100) : 0
    const opts = [
        { v: "", label: "Aktif", n: active, sub: todayAdded > 0 ? `bugün +${fmt(todayAdded)}` : "teklif bekliyor", Icon: MailOpen },
        { v: "sonuclanan", label: "Sonuçlanan", n: closed, sub: "son 6 ay", Icon: MailCheck },
    ]
    return (
        <div>
            <div role="tablist" aria-label="Talep durumu" className="grid grid-cols-2 gap-1.5">
                {opts.map(({ v, label, n, sub, Icon }) => {
                    const on = value === v
                    return (
                        <button key={label} type="button" role="tab" aria-selected={on} onClick={() => onChange(v)}
                                className={`group text-left rounded-lg px-2.5 ${compact ? "py-2" : "py-2.5"} transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40 ${
                                    on ? "bg-header text-white" : "bg-gray-50 hover:bg-gray-100 text-gray-900"}`}>
                            <span className="flex items-center justify-between gap-1">
                                <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${on ? "bg-white/10 text-brand" : "bg-white text-gray-500 group-hover:text-ink"}`}>
                                    <Icon size={13} aria-hidden="true" />
                                </span>
                                <b className={`text-title font-extrabold tabular-nums leading-none ${on ? "text-brand" : "text-gray-900"}`}>{fmt(n)}</b>
                            </span>
                            <span className={`mt-1.5 block text-meta font-semibold leading-tight ${on ? "text-white" : "text-gray-800"}`}>{label}</span>
                            <span className={`block text-label leading-tight ${on ? "text-white/60" : "text-gray-500"}`}>{sub}</span>
                        </button>
                    )
                })}
            </div>
            {total > 0 && (
                <div className="mt-2 px-0.5" aria-label={`Taleplerin yüzde ${closedPct}'i sonuçlandı`}>
                    <span className="flex h-1.5 rounded-full overflow-hidden bg-gray-100" aria-hidden="true">
                        <span className="h-full bg-brand" style={{ width: `${100 - closedPct}%` }} />
                        <span className="h-full bg-header" style={{ width: `${closedPct}%` }} />
                    </span>
                    <span className="mt-1 flex justify-between text-label text-gray-500">
                        <span>Taleplerin <b className="text-gray-800 tabular-nums">%{closedPct}</b>'i sonuçlandı</span>
                    </span>
                </div>
            )}
        </div>
    )
}
