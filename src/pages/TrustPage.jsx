import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Loader2, Star } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PanelHeader from "@/components/dashboard/PanelHeader.jsx"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { ReviewItem, TrustCard, trNum } from "@/components/trust/Trust.jsx"
import { useToast } from "@/components/ui/Toast.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// /guven-karnem — satıcının kendi güven karnesi (2026-12-03, Gökay: tasarım D).
// Alıcılar mağaza sayfasında yüzdeyi ve özeti görür; buradaki olaylar ve öneriler yalnızca satıcıya.
// Yorumlara buradan yanıt verilir.
// ─────────────────────────────────────────────────────────────
const EVENT = {
    sale: ["+", "text-green-700"], review: ["★", "text-amber-700"], backout: ["−", "text-red-700"],
    complaint: ["−", "text-red-700"], complaint_dismissed: ["=", "text-gray-500"],
}
const day = iso => (iso ? new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : "")

function ReplyBox({ review, onSaved }) {
    const toast = useToast()
    const [open, setOpen] = useState(false)
    const [text, setText] = useState(review.seller_reply || "")
    const [busy, setBusy] = useState(false)
    const save = async () => {
        if (!text.trim()) return
        setBusy(true)
        try { const r = await api.post(`/my-reviews/${review.id}/reply`, { reply: text }); onSaved(r.data.data); setOpen(false); toast({ message: "Yanıtınız yayınlandı." }) }
        catch (e) { toast({ message: e.response?.data?.message || "Kaydedilemedi.", type: "error" }) } finally { setBusy(false) }
    }
    if (!open) return <button type="button" onClick={() => setOpen(true)} className="self-start text-meta font-semibold text-header hover:underline">{review.seller_reply ? "Yanıtı düzenle" : "Yanıt yaz"}</button>
    return (
        <div className="flex flex-col gap-2">
            <textarea value={text} onChange={e => setText(e.target.value)} maxLength={600} rows={2} aria-label="Yanıtınız"
                      className="border border-gray-300 rounded-md px-3 py-2 text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20" />
            <div className="flex gap-2">
                <button type="button" onClick={save} disabled={busy} className="h-9 px-3 rounded-md bg-brand hover:bg-brand-hover text-ink text-meta font-semibold disabled:opacity-50">Yayınla</button>
                <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 rounded-md border border-gray-300 text-meta font-semibold text-gray-700">Vazgeç</button>
            </div>
        </div>
    )
}

export default function TrustPage() {
    usePageTitle("Güven karnem")
    const [d, setD] = useState(null)
    const [err, setErr] = useState(false)
    useEffect(() => { api.get("/my-trust").then(r => setD(r.data.data)).catch(() => setErr(true)) }, [])

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
                <PanelHeader />
                {err ? <p className="text-body text-gray-600">Karne yüklenemedi.</p> : !d ? (
                    <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-8 space-y-4 min-w-0">
                            <TrustCard trust={d} />
                            <section className="bg-white rounded-lg shadow-sm p-5" aria-labelledby="yorumlarim">
                                <div className="flex items-center justify-between">
                                    <h2 id="yorumlarim" className="text-title font-semibold text-gray-900">Alıcı yorumları</h2>
                                    {d.rating?.count > 0 && <span className="text-meta text-gray-600 flex items-center gap-1"><Star size={13} className="text-amber-500 fill-brand" aria-hidden="true" /> <b className="text-gray-900">{trNum(d.rating.average)}</b> · {d.rating.count} değerlendirme</span>}
                                </div>
                                {d.reviews.length === 0
                                    ? <p className="text-meta text-gray-500 mt-2">Henüz değerlendirme yok. Satış tamamlanınca alıcıya puan vermesi için bildirim gider.</p>
                                    : d.reviews.map(r => (
                                        <ReviewItem key={r.id} r={r}>
                                            <ReplyBox review={r} onSaved={nr => setD(x => ({ ...x, reviews: x.reviews.map(y => (y.id === nr.id ? nr : y)) }))} />
                                        </ReviewItem>
                                    ))}
                            </section>
                        </div>
                        <div className="lg:col-span-4 space-y-4">
                            <section className="bg-white rounded-lg shadow-sm p-5 flex flex-col gap-2.5" aria-labelledby="yukselt">
                                <h2 id="yukselt" className="text-body font-semibold text-gray-900">Puanını yükselt</h2>
                                {d.tips.length === 0 ? <p className="text-meta text-gray-500">Şu an yapman gereken bir şey yok — böyle devam.</p>
                                    : d.tips.map(t => (
                                        <div key={t.text} className="flex items-center gap-2.5 text-body">
                                            <span className="flex-1">{t.text}</span>
                                            <span className="text-label font-semibold text-amber-900 bg-brand-soft rounded-full px-2 py-0.5">{t.impact}</span>
                                        </div>
                                    ))}
                            </section>
                            <section className="bg-white rounded-lg shadow-sm p-5 flex flex-col gap-2.5" aria-labelledby="olaylar">
                                <h2 id="olaylar" className="text-body font-semibold text-gray-900">Puanını etkileyen son olaylar</h2>
                                {d.events.length === 0 ? <p className="text-meta text-gray-500">Son 12 ayda henüz olay yok.</p>
                                    : d.events.map((e, i) => (
                                        <div key={i} className="flex gap-2.5 text-body">
                                            <span className={`w-6 font-bold ${EVENT[e.kind]?.[1] || "text-gray-500"}`} aria-hidden="true">{e.kind === "review" ? `★${e.rating}` : EVENT[e.kind]?.[0]}</span>
                                            <span className="flex-1">{e.text}</span>
                                            <span className="text-meta text-gray-500">{day(e.at)}</span>
                                        </div>
                                    ))}
                            </section>
                            <p className="text-label text-gray-500 px-1">Alıcılar mağaza sayfanda yalnızca yüzdeyi, kriter özetini ve yorumları görür. <Link to="/account?tab=store" className="underline">Mağaza ayarları</Link></p>
                        </div>
                    </div>
                )}
            </main>
            <Footer />
        </div>
    )
}
