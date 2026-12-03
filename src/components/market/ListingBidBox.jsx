import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { HandCoins, Loader2 } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast.jsx"

// ─────────────────────────────────────────────────────────────
// 2026-12-03, Gökay: vitrin ilanına fiyat teklifi (pazarlık) — ilan detayının sağ sütunu.
// Alıcı (bireysel ya da başka bir satıcı) ilan fiyatının %50'si ile tamamı arasında fiyat önerir; satıcı 48 saat
// içinde kabul ederse o fiyattan opsiyon başlar (kapora varsa ödenir). Bekleyen teklif geri çekilebilir.
// ─────────────────────────────────────────────────────────────
const tl = v => `${Number(v || 0).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
const digits = v => String(v ?? "").replace(/\D/g, "")
const left = iso => {
    const h = Math.max(0, Math.round((new Date(iso) - Date.now()) / 3600000))
    return h >= 24 ? `${Math.floor(h / 24)} gün ${h % 24} sa` : `${h} sa`
}

export default function ListingBidBox({ item, isAuthenticated, navigate }) {
    const toast = useToast()
    const price = Number(item.price) || 0
    const available = item.item_status === "available"
    const [bid, setBid] = useState(undefined) // undefined: yükleniyor, null: yok
    const [amount, setAmount] = useState("")
    const [note, setNote] = useState("")
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (!isAuthenticated || item.is_mine) { setBid(null); return }
        api.get(`/buyer/listings/${item.id}/my-bid`).then(r => setBid(r.data.data || null)).catch(() => setBid(null))
    }, [item.id, isAuthenticated, item.is_mine])

    if (item.is_mine || !price) return null
    const min = Math.ceil(price * 0.5)
    const n = Number(digits(amount)) || 0
    const err = !n ? null : n < min ? `En az ${tl(min)} (ilan fiyatının %50'si).` : n > price ? "İlan fiyatından yüksek olamaz." : null

    const submit = async () => {
        if (!isAuthenticated) { navigate("/login"); return }
        if (!n || err) return
        setBusy(true)
        try {
            const r = await api.post(`/buyer/listings/${item.id}/bids`, { amount: n, note: note.trim() || undefined })
            setBid(r.data.data); setOpen(false); setAmount(""); setNote("")
            toast({ message: r.data.message })
        } catch (e) { toast({ message: e.response?.data?.message || "Teklif gönderilemedi.", type: "error" }) } finally { setBusy(false) }
    }
    const withdraw = async () => {
        if (!window.confirm("Teklifiniz geri çekilsin mi?")) return
        try { await api.delete(`/buyer/listing-bids/${bid.id}`); setBid(b => ({ ...b, status: "withdrawn" })); toast({ message: "Teklifiniz geri çekildi." }) }
        catch (e) { toast({ message: e.response?.data?.message || "Geri çekilemedi.", type: "error" }) }
    }

    const pending = bid?.status === "pending"
    return (
        <section className="bg-white rounded-lg shadow-sm p-4" aria-labelledby="fiyat-teklifi">
            <h2 id="fiyat-teklifi" className="text-body font-semibold text-gray-900 flex items-center gap-2"><HandCoins size={16} className="text-amber-600" aria-hidden="true" /> Fiyat teklifi ver</h2>
            {bid === undefined ? <div className="py-3 flex justify-center"><Loader2 size={16} className="animate-spin text-gray-400" /></div>
            : pending ? (
                <div className="mt-2 rounded-md bg-amber-50 p-3 text-meta text-amber-900 space-y-1.5">
                    <p>Teklifin <b className="text-emph">{tl(bid.amount)}</b> · satıcının yanıtı bekleniyor ({left(bid.expires_at)} kaldı).</p>
                    <button type="button" onClick={withdraw} className="font-semibold underline">Teklifi geri çek</button>
                </div>
            ) : bid?.status === "accepted" ? (
                <div className="mt-2 rounded-md bg-green-50 p-3 text-meta text-green-800 space-y-1.5">
                    <p><b>{tl(bid.amount)}</b> teklifin kabul edildi.</p>
                    {bid.deposit_status === "awaiting_payment"
                        ? <Link to={`/kapora/${bid.offer_id}`} className="font-bold underline">Kaporayı öde</Link>
                        : bid.demand_id && <Link to={`/market/${bid.demand_id}/offers/${bid.offer_id}`} className="font-bold underline">Teklife git</Link>}
                </div>
            ) : (
                <>
                    {bid?.status === "rejected" && <p className="mt-2 text-meta text-gray-600 bg-gray-50 rounded-md px-3 py-2">Önceki {tl(bid.amount)} teklifin reddedildi{bid.reject_reason ? `: ${bid.reject_reason}` : "."} Yeni teklif verebilirsin.</p>}
                    {bid?.status === "expired" && <p className="mt-2 text-meta text-gray-600 bg-gray-50 rounded-md px-3 py-2">Önceki {tl(bid.amount)} teklifin satıcı yanıtlamadığı için düştü.</p>}
                    {!available ? <p className="mt-2 text-meta text-gray-600">Bu ilan şu an teklif almıyor.</p>
                    : !open ? (
                        <>
                            <p className="mt-1 text-meta text-gray-600">İlan fiyatı {tl(price)}. Uygun bulduğun fiyatı öner; satıcı 48 saat içinde yanıt verir, kabul ederse araç o fiyattan senin için ayrılır.</p>
                            <button type="button" onClick={() => (isAuthenticated ? setOpen(true) : navigate("/login"))}
                                    className="mt-3 w-full min-h-[44px] rounded-lg border-2 border-ink text-ink text-body font-bold hover:bg-gray-50">Fiyat teklifi ver</button>
                        </>
                    ) : (
                        <div className="mt-2 space-y-2.5">
                            <label className="block">
                                <span className="text-meta font-semibold text-gray-700">Teklifin (₺)</span>
                                <input inputMode="numeric" value={amount ? Number(digits(amount)).toLocaleString("tr-TR") : ""} onChange={e => setAmount(digits(e.target.value))}
                                       placeholder={tl(Math.round(price * 0.95))} aria-invalid={!!err}
                                       className="mt-1 w-full h-11 px-3 border border-gray-300 rounded-lg text-emph font-semibold tabular-nums outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20" />
                            </label>
                            <div className="flex gap-1.5">
                                {[3, 5, 10].map(p => (
                                    <button key={p} type="button" onClick={() => setAmount(String(Math.round(price * (1 - p / 100) / 1000) * 1000))}
                                            className="flex-1 h-8 rounded-md bg-gray-100 hover:bg-gray-200 text-label font-semibold text-gray-700">−%{p}</button>
                                ))}
                            </div>
                            {err && <p className="text-label text-red-700" role="alert">{err}</p>}
                            <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} rows={2} placeholder="Not (isteğe bağlı) — örn. hafta içi bakmaya gelebilirim"
                                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 resize-none" aria-label="Not" />
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setOpen(false)} className="h-10 px-3 rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Vazgeç</button>
                                <button type="button" onClick={submit} disabled={busy || !n || !!err} className="flex-1 h-10 rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-bold disabled:opacity-50 inline-flex items-center justify-center gap-2">
                                    {busy && <Loader2 size={15} className="animate-spin" />} Teklifi gönder
                                </button>
                            </div>
                            <p className="text-label text-gray-500">Notlardaki telefon ve e-posta gizlenir. Teklif kabul edilirse {Number(item.deposit_amount) > 0 ? `${tl(item.deposit_amount)} kapora ödersin` : "araç senin için ayrılır"}.</p>
                        </div>
                    )}
                </>
            )}
        </section>
    )
}
