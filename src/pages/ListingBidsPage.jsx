import { useCallback, useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { HandCoins, Image as ImageIcon, Loader2 } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PanelHeader from "@/components/dashboard/PanelHeader.jsx"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { Modal } from "@/components/ui/Modal.jsx"
import { useToast } from "@/components/ui/Toast.jsx"
import { useAuth } from "@/store/AuthContext"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// /fiyat-teklifleri — vitrin ilanlarına fiyat teklifleri (2026-12-03, Gökay).
//   Gelen: ilanlarıma gelen teklifler (satıcı) — Kabul et / Reddet (isteğe bağlı not)
//   Gönderdiğim: verdiğim teklifler — durum, geri çek, kabul edildiyse kapora / teklif
// ─────────────────────────────────────────────────────────────
const tl = v => `${Number(v || 0).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
const STATUS = {
    pending: ["Yanıt bekleniyor", "bg-amber-50 text-amber-900"], accepted: ["Kabul edildi", "bg-green-50 text-green-800"],
    rejected: ["Reddedildi", "bg-gray-100 text-gray-600"], withdrawn: ["Geri çekildi", "bg-gray-100 text-gray-600"], expired: ["Süresi doldu", "bg-gray-100 text-gray-600"],
}
const left = iso => {
    const h = Math.max(0, Math.round((new Date(iso) - Date.now()) / 3600000))
    return h >= 24 ? `${Math.floor(h / 24)} gün ${h % 24} sa kaldı` : `${h} sa kaldı`
}

export default function ListingBidsPage() {
    usePageTitle("Fiyat teklifleri")
    const toast = useToast()
    const { canSell } = useAuth()
    const [params, setParams] = useSearchParams()
    const tab = params.get("tab") || (canSell ? "gelen" : "gonderdigim")
    const [incomingAll, setIncomingAll] = useState(false)
    const [rows, setRows] = useState(null)
    const [pendingCount, setPendingCount] = useState(0)
    const [busy, setBusy] = useState(null)
    const [rejecting, setRejecting] = useState(null)
    const [reason, setReason] = useState("")
    const [accepting, setAccepting] = useState(null)

    const load = useCallback(() => {
        setRows(null)
        const req = tab === "gelen" ? api.get("/my-listing-bids", { params: { status: incomingAll ? "all" : "pending" } }) : api.get("/buyer/listing-bids")
        req.then(r => { setRows(r.data.data || []); if (tab === "gelen") setPendingCount(r.data.pending_count || 0) }).catch(() => setRows([]))
    }, [tab, incomingAll])
    useEffect(() => { load() }, [load])

    const act = async (fn, okMsg) => {
        try { const r = await fn(); toast({ message: r.data?.message || okMsg }); setAccepting(null); setRejecting(null); setReason(""); load() }
        catch (e) { toast({ message: e.response?.data?.message || "İşlem yapılamadı.", type: "error" }) }
        finally { setBusy(null) }
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
                <PanelHeader />
                <section className="bg-white rounded-lg shadow-sm p-5 max-w-4xl" aria-labelledby="ft-baslik">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h1 id="ft-baslik" className="text-title font-semibold text-gray-900 flex items-center gap-2"><HandCoins size={18} className="text-amber-600" aria-hidden="true" /> Fiyat teklifleri</h1>
                        <div role="tablist" className="flex gap-0.5 p-0.5 rounded-lg bg-gray-100">
                            {canSell && <button type="button" role="tab" aria-selected={tab === "gelen"} onClick={() => setParams({ tab: "gelen" })}
                                                className={`h-8 px-3 rounded-md text-meta font-semibold ${tab === "gelen" ? "bg-header text-white" : "text-gray-600"}`}>İlanlarıma gelen{pendingCount ? ` · ${pendingCount}` : ""}</button>}
                            <button type="button" role="tab" aria-selected={tab === "gonderdigim"} onClick={() => setParams({ tab: "gonderdigim" })}
                                    className={`h-8 px-3 rounded-md text-meta font-semibold ${tab === "gonderdigim" ? "bg-header text-white" : "text-gray-600"}`}>Gönderdiğim</button>
                        </div>
                    </div>
                    <p className="text-meta text-gray-500 mt-1">
                        {tab === "gelen" ? "Alıcılar vitrin ilanlarınıza fiyat önerdi. 48 saat içinde yanıtlayın; kabul ederseniz araç o fiyattan alıcı için opsiyonlanır (ilanda kapora varsa alıcı öder)."
                            : "Vitrin ilanlarına verdiğiniz fiyat teklifleri. Satıcı 48 saat içinde yanıt verir."}
                    </p>
                    {tab === "gelen" && (
                        <label className="mt-3 inline-flex items-center gap-2 text-meta text-gray-700"><input type="checkbox" checked={incomingAll} onChange={e => setIncomingAll(e.target.checked)} className="rounded border-gray-300" /> Yanıtlananları da göster</label>
                    )}

                    <div className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
                        {rows === null ? <div className="py-10 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
                        : rows.length === 0 ? <p className="py-8 text-center text-meta text-gray-500">{tab === "gelen" ? "Bekleyen fiyat teklifi yok." : "Henüz fiyat teklifi vermediniz. Vitrinde bir ilanı açıp \"Fiyat teklifi ver\"e dokunun."}</p>
                        : rows.map(b => {
                            const st = STATUS[b.status] || [b.status, "bg-gray-100 text-gray-600"]
                            const off = b.item?.price ? Math.round((1 - b.amount / b.item.price) * 100) : null
                            return (
                                <article key={b.id} className="py-3.5 flex gap-3">
                                    <Link to={`/vitrin?ilan=${b.item?.id}`} className="w-20 h-16 rounded-md bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center" aria-hidden="true" tabIndex={-1}>
                                        {b.item?.cover_url ? <img src={b.item.cover_url} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={16} className="text-gray-300" />}
                                    </Link>
                                    <div className="flex-1 min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Link to={`/vitrin?ilan=${b.item?.id}`} className="text-body font-semibold text-gray-900 hover:underline truncate">{b.item?.title || "İlan"}</Link>
                                            <span className={`text-label font-semibold rounded-full px-2 py-0.5 ${st[1]}`}>{st[0]}</span>
                                        </div>
                                        <p className="text-meta text-gray-600">
                                            Teklif <b className="text-emph text-gray-900 tabular-nums">{tl(b.amount)}</b> · ilan fiyatı {tl(b.item?.price)}{off != null && off > 0 ? ` (%${off} aşağı)` : ""}
                                            {" · "}{tab === "gelen" ? `alıcı: ${b.counterparty?.name}` : <>satıcı: {b.counterparty?.store_slug ? <Link to={`/satici/${b.counterparty.store_slug}`} className="underline">{b.counterparty.name}</Link> : b.counterparty?.name}</>}
                                        </p>
                                        {b.note && <p className="text-meta text-gray-700 bg-gray-50 rounded px-2 py-1">“{b.note}”</p>}
                                        {b.status === "pending" && <p className="text-label text-amber-800">{left(b.expires_at)}</p>}
                                        {b.status === "rejected" && b.reject_reason && <p className="text-label text-gray-500">Not: {b.reject_reason}</p>}
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                                        {tab === "gelen" && b.status === "pending" && <>
                                            <button type="button" disabled={busy === b.id} onClick={() => setAccepting(b)} className="h-9 px-3 rounded-md bg-ink text-white text-meta font-bold disabled:opacity-50">Kabul et</button>
                                            <button type="button" disabled={busy === b.id} onClick={() => { setRejecting(b); setReason("") }} className="h-9 px-3 rounded-md border border-gray-300 text-meta font-semibold text-gray-700">Reddet</button>
                                        </>}
                                        {tab === "gonderdigim" && b.status === "pending" && (
                                            <button type="button" disabled={busy === b.id} onClick={() => { if (window.confirm("Teklif geri çekilsin mi?")) { setBusy(b.id); act(() => api.delete(`/buyer/listing-bids/${b.id}`), "Geri çekildi.") } }}
                                                    className="h-9 px-3 rounded-md border border-gray-300 text-meta font-semibold text-gray-700">Geri çek</button>
                                        )}
                                        {b.status === "accepted" && b.offer_id && (tab === "gonderdigim" && b.deposit_status === "awaiting_payment"
                                            ? <Link to={`/kapora/${b.offer_id}`} className="h-9 px-3 rounded-md bg-brand text-ink text-meta font-bold inline-flex items-center">Kaporayı öde</Link>
                                            : b.demand_id && <Link to={`/market/${b.demand_id}/offers/${b.offer_id}`} className="h-9 px-3 rounded-md border border-gray-300 text-meta font-semibold text-gray-700 inline-flex items-center">Teklife git</Link>)}
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                </section>
            </main>
            <Footer />

            <Modal open={!!accepting} onClose={() => setAccepting(null)} title="Fiyat teklifini kabul et" size="sm">
                {accepting && (
                    <div className="space-y-3">
                        <p className="text-body text-gray-700"><b>{accepting.item?.title}</b> için <b>{tl(accepting.amount)}</b> teklifi kabul edilecek. Araç bu fiyattan alıcı için opsiyonlanır ve ilan diğer tekliflere kapanır; bekleyen diğer fiyat teklifleri kapanır.
                            {accepting.item?.deposit_amount > 0 ? ` Alıcı ${tl(accepting.item.deposit_amount)} kaporayı ödeyince opsiyon başlar.` : ""}</p>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setAccepting(null)} className="h-10 px-4 rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Vazgeç</button>
                            <button type="button" disabled={busy === accepting.id} onClick={() => { setBusy(accepting.id); act(() => api.post(`/my-listing-bids/${accepting.id}/accept`), "Kabul edildi.") }}
                                    className="h-10 px-4 rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-bold disabled:opacity-50">Kabul et</button>
                        </div>
                    </div>
                )}
            </Modal>
            <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Teklifi reddet" size="sm">
                {rejecting && (
                    <div className="space-y-3">
                        <p className="text-body text-gray-700"><b>{tl(rejecting.amount)}</b> teklif reddedilecek; alıcıya bildirilir.</p>
                        <label className="block text-meta font-semibold text-gray-700">Alıcıya not (isteğe bağlı)
                            <input value={reason} onChange={e => setReason(e.target.value)} maxLength={300} placeholder="örn. En son 3.600.000 olur"
                                   className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-lg text-body font-normal outline-none focus:border-purple-500" />
                        </label>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setRejecting(null)} className="h-10 px-4 rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Vazgeç</button>
                            <button type="button" disabled={busy === rejecting.id} onClick={() => { setBusy(rejecting.id); act(() => api.post(`/my-listing-bids/${rejecting.id}/reject`, { reason }), "Reddedildi.") }}
                                    className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-body font-bold disabled:opacity-50">Reddet</button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    )
}
