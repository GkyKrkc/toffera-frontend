import { useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle2, Clock, Wallet } from "lucide-react"
import api from "@/lib/axios"
import ConfirmBox from "@/components/ui/ConfirmBox.jsx"
import { useToast } from "@/components/ui/Toast"

// 2026-11-27: teklif detayında kapora durumu. Alıcı ödeme sayfasına gider; satıcı kaporası ödenmiş
// satışta "Satışı onayla" der (iki taraf onaylayınca kapora fiyattan düşülür).
const money = v => `${Number(v || 0).toLocaleString("tr-TR")} ₺`
const dt = s => (s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "")

export const DEPOSIT_STATUS_TEXT = {
    awaiting_payment: { label: "Kapora bekleniyor", tone: "amber" },
    payment_submitted: { label: "Ödeme bildirildi · genel merkez onayı bekleniyor", tone: "amber" },
    paid: { label: "Kapora ödendi · araç opsiyonda", tone: "green" },
    refund_pending: { label: "İade yapılacak", tone: "gray" },
    refunded: { label: "İade edildi", tone: "gray" },
    transfer_pending: { label: "Satış tamamlandı · kapora satıcıya aktarılacak", tone: "green" },
    transferred: { label: "Satış tamamlandı · kapora aktarıldı", tone: "green" },
    expired_unpaid: { label: "Kapora ödenmedi · kabul düştü", tone: "gray" },
    skipped: { label: "Kaporasız satış", tone: "gray" },
}

export default function DepositStatusCard({ offer, side, onChange }) {
    const toast = useToast()
    const [busy, setBusy] = useState(false)
    const [asking, setAsking] = useState(false)
    const st = DEPOSIT_STATUS_TEXT[offer.deposit_status] || { label: offer.deposit_status, tone: "gray" }
    const toneCls = { amber: "bg-amber-50 border-amber-200 text-amber-900", green: "bg-green-50 border-green-200 text-green-900", gray: "bg-gray-50 border-gray-200 text-gray-800" }[st.tone]

    const sellerConfirm = async () => {
        setBusy(true)
        try {
            const r = await api.post(`/agent/offers/${offer.id}/confirm-sale`)
            toast({ message: r.data.message })
            onChange?.(r.data.waiting_for ? { seller_sale_confirmed_at: new Date().toISOString() } : { seller_sale_confirmed_at: new Date().toISOString(), sale_confirmed_at: new Date().toISOString(), deposit_status: "transfer_pending" })
        } catch (e) {
            toast({ message: e.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally { setBusy(false) }
    }

    return (
        <section className={`rounded-lg border p-4 ${toneCls}`} aria-label="Kapora durumu">
            <h2 className="text-body font-semibold flex items-center gap-2"><Wallet size={15} aria-hidden="true" /> Kapora: {money(offer.deposit_amount)}</h2>
            <p className="text-meta mt-1 flex items-center gap-1.5">
                {st.tone === "green" ? <CheckCircle2 size={13} aria-hidden="true" /> : <Clock size={13} aria-hidden="true" />} {st.label}
            </p>
            <DepositProgress offer={offer} className="mt-2" />
            {offer.deposit_status === "awaiting_payment" && offer.deposit_due_at && (
                <p className="text-meta mt-1">Son ödeme: <b>{dt(offer.deposit_due_at)}</b> — ödenmezse kabul düşer.</p>
            )}
            {offer.deposit_status === "paid" && offer.option_expires_at && (
                <p className="text-meta mt-1">Opsiyon bitişi: <b>{dt(offer.option_expires_at)}</b>. Satış gerçekleşince iki taraf da onaylamalı; kapora fiyattan düşülür.</p>
            )}
            {offer.deposit_status === "paid" && (
                <p className="text-label mt-1 opacity-80">
                    Alıcı onayı: {offer.buyer_sale_confirmed_at ? "✔ verildi" : "bekleniyor"} · Satıcı onayı: {offer.seller_sale_confirmed_at ? "✔ verildi" : "bekleniyor"}
                </p>
            )}
            {["refund_pending", "refunded"].includes(offer.deposit_status) && offer.deposit_refund_amount != null && (
                <p className="text-meta mt-1">İade tutarı: <b>{money(offer.deposit_refund_amount)}</b></p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
                {side === "buyer" && (
                    <Link to={`/kapora/${offer.id}`} className="min-h-[44px] px-3 inline-flex items-center rounded-md bg-ink text-brand text-meta font-bold">
                        {offer.deposit_status === "awaiting_payment" ? "Kaporayı öde" : "Kapora ayrıntıları"}
                    </Link>
                )}
                {side === "seller" && offer.deposit_status === "paid" && !offer.seller_sale_confirmed_at && !offer.sale_confirmed_at && (
                    asking ? (
                        <ConfirmBox tone="green" title="Satış gerçekleşti mi?" confirmLabel="Evet, onayla" busy={busy} className="w-full"
                                    onConfirm={async () => { await sellerConfirm(); setAsking(false) }} onCancel={() => setAsking(false)}>
                            Yalnızca araç alıcıya teslim edildiyse onaylayın. İki taraf onaylayınca kapora fiyattan düşülür ve size aktarılır; bu adım geri alınamaz.
                        </ConfirmBox>
                    ) : (
                        <button type="button" onClick={() => setAsking(true)}
                                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-md bg-ink text-brand text-meta font-bold">
                            Satış gerçekleşti, onayla
                        </button>
                    )
                )}
            </div>
        </section>
    )
}

// 2026-11-28, Gökay: kapora aşamaları — satıcı (Tekliflerim) ve iki taraf (teklif detayı) aynı çubuğu görür.
const STAGES = [
    { key: "pay", label: "Kapora ödemesi" },
    { key: "hq", label: "Genel merkez onayı" },
    { key: "option", label: "Opsiyonda" },
    { key: "sale", label: "Satış onayı" },
    { key: "settle", label: "Aktarım / iade" },
]
function stageIndex(s) {
    return { awaiting_payment: 0, payment_submitted: 1, paid: 2, transfer_pending: 4, refund_pending: 4, transferred: 5, refunded: 5 }[s] ?? -1
}

/** Kompakt aşama çubuğu. stopped: ödenmedi/kaporasız satış gibi akışın kesildiği durumlar. */
export function DepositProgress({ offer, className = "" }) {
    const s = offer.deposit_status
    const idx = stageIndex(s)
    const stopped = s === "expired_unpaid" || s === "skipped"
    const refund = s === "refund_pending" || s === "refunded"
    return (
        <div className={className}>
            <p className="sr-only">Aşamalar: {STAGES.map((st, i) => `${st.label} ${stopped ? "yapılmadı" : i < idx ? "tamamlandı" : i === idx ? "şu an" : "bekliyor"}`).join(", ")}.</p>
            <ol className="flex items-center gap-1" aria-hidden="true">
                {STAGES.map((st, i) => {
                    const done = !stopped && i < idx
                    const current = !stopped && i === idx
                    return (
                        <li key={st.key} title={st.label}
                            className={`h-1.5 flex-1 rounded-full ${stopped ? "bg-gray-200" : done ? (refund && i >= 3 ? "bg-gray-400" : "bg-green-500") : current ? "bg-amber-400 animate-pulse" : "bg-gray-200"}`} />
                    )
                })}
            </ol>
            <p className="mt-1 text-label text-gray-600 flex flex-wrap gap-x-2">
                <span className="font-semibold text-gray-800">Kapora {money(offer.deposit_amount)}</span>
                <span>· {DEPOSIT_STATUS_TEXT[s]?.label || s}</span>
                {s === "paid" && offer.option_expires_at && <span>· bitiş {dt(offer.option_expires_at)}</span>}
                {s === "awaiting_payment" && offer.deposit_due_at && <span>· son ödeme {dt(offer.deposit_due_at)}</span>}
            </p>
        </div>
    )
}
