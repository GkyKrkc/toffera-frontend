import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Loader2, ShieldCheck, Timer, Wallet } from "lucide-react"
import api from "@/lib/axios"
import { DepositProgress } from "@/components/market/DepositStatusCard.jsx"
import { EmptyState, SegmentedTabs } from "@/components/dashboard/BuyerDashboard"

// 2026-11-28, Gökay: Panelim › "Opsiyon & Kapora". Kullanıcının alıcı ve satıcı olarak tüm kaporalı
// opsiyonları tek listede: hangi ilan/talep, karşı taraf, tutar, aşama çubuğu ve sıradaki adım.
const money = v => `${Number(v || 0).toLocaleString("tr-TR")} ₺`
const ACTIVE = ["awaiting_payment", "payment_submitted", "paid", "refund_pending", "transfer_pending"]

function nextStep(d) {
    const buyer = d.role === "buyer"
    switch (d.deposit_status) {
        case "awaiting_payment": return buyer ? { text: "Kaporayı ödeyin", to: `/kapora/${d.id}`, cta: "Kaporayı öde" } : { text: "Alıcının kaporayı ödemesi bekleniyor" }
        case "payment_submitted": return { text: "Ödeme bildirildi, genel merkez onayı bekleniyor" }
        case "paid": {
            const mine = buyer ? d.buyer_sale_confirmed_at : d.seller_sale_confirmed_at
            return mine ? { text: `Siz onayladınız; ${buyer ? "satıcının" : "alıcının"} onayı bekleniyor` }
                : { text: "Satış gerçekleşince onaylayın", to: `/market/${d.demand_id}/offers/${d.id}`, cta: "Satışı onayla" }
        }
        case "refund_pending": return { text: buyer ? `İadeniz (${money(d.deposit_refund_amount)}) hazırlanıyor` : "Alıcıya iade yapılacak" }
        case "transfer_pending": return { text: buyer ? "Satış tamamlandı; kapora fiyattan düşüldü" : "Kapora hesabınıza aktarılacak" }
        default: return null
    }
}

export default function DepositsTab() {
    const [rows, setRows] = useState(null)
    const [tab, setTab] = useState("active")
    useEffect(() => { api.get("/my-deposits").then(r => setRows(r.data.data || [])).catch(() => setRows([])) }, [])

    if (rows === null) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-gray-400" /></div>
    const shown = rows.filter(d => tab === "all" ? true : tab === "active" ? ACTIVE.includes(d.deposit_status) : d.role === tab)

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-emph font-semibold text-gray-900 flex items-center gap-2"><Timer size={16} className="text-gray-400" /> Opsiyon & Kapora</h2>
                    <p className="text-meta text-gray-500 mt-0.5">Opsiyonladığınız ve size opsiyonlanan araçlar; kaporanın hangi aşamada olduğu.</p>
                </div>
                <SegmentedTabs value={tab} onChange={setTab} tabs={[
                    { key: "active", label: `Süren (${rows.filter(d => ACTIVE.includes(d.deposit_status)).length})` },
                    { key: "buyer", label: `Alıcı olarak (${rows.filter(d => d.role === "buyer").length})` },
                    { key: "seller", label: `Satıcı olarak (${rows.filter(d => d.role === "seller").length})` },
                    { key: "all", label: `Tümü (${rows.length})` },
                ]} />
            </div>

            {shown.length === 0 ? (
                <EmptyState icon={Wallet} title={rows.length ? "Bu filtrede kayıt yok" : "Henüz opsiyon/kapora işleminiz yok"}
                            text={rows.length ? "Diğer sekmelere bakabilirsiniz." : "Vitrinde bir ilanda \"Opsiyonla\" dediğinizde, kaporalı bir teklifi kabul ettiğinizde ya da bir alıcı sizin ilanınızı opsiyonladığında burada adım adım görünür."}
                            action={!rows.length && <Link to="/vitrin" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-brand hover:bg-brand-hover text-ink text-meta font-semibold">Vitrine git</Link>} />
            ) : (
                <ul className="flex flex-col gap-3">
                    {shown.map(d => {
                        const step = nextStep(d)
                        return (
                            <li key={d.id} className="rounded-lg border border-gray-200 p-3 flex flex-col sm:flex-row gap-3">
                                <span className="w-full sm:w-28 aspect-[4/3] rounded-md overflow-hidden bg-gray-100 shrink-0">
                                    {d.cover ? <img src={d.cover} alt="" className="w-full h-full object-cover" /> : <span className="w-full h-full flex items-center justify-center text-gray-300"><Wallet size={22} /></span>}
                                </span>
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`text-label font-bold px-2 py-0.5 rounded-md ${d.role === "buyer" ? "bg-purple-50 text-purple-700" : "bg-amber-50 text-amber-800"}`}>{d.role === "buyer" ? "Alıcısınız" : "Satıcısınız"}</span>
                                        {d.source === "listing" && <span className="text-label font-semibold text-gray-500">Vitrin opsiyonu</span>}
                                        <span className="text-label text-gray-500">Teklif #{d.id}</span>
                                    </div>
                                    <Link to={`/market/${d.demand_id}/offers/${d.id}`} className="block mt-1 text-body font-semibold text-gray-900 hover:underline truncate">{d.title}</Link>
                                    <p className="text-meta text-gray-500 truncate">
                                        {d.role === "buyer" ? "Satıcı" : "Alıcı"}: {d.counterparty || "—"} · Fiyat {money(d.price)} · {d.option_days} gün opsiyon
                                        {d.listing_id && <> · <Link to={`/vitrin?ilan=${d.listing_id}`} className="underline hover:text-gray-900">İlana git</Link></>}
                                    </p>
                                    <DepositProgress offer={d} className="mt-2 max-w-[460px]" />
                                    {step && (
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                            <span className="text-meta font-semibold text-gray-800 inline-flex items-center gap-1"><ShieldCheck size={13} className="text-gray-400" /> {step.text}</span>
                                            {step.to && <Link to={step.to} className="h-8 px-3 inline-flex items-center rounded-md bg-ink text-brand text-label font-bold">{step.cta}</Link>}
                                        </div>
                                    )}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}
