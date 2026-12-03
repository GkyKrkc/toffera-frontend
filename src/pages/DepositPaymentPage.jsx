// 2026-11-27, Gökay: opsiyon kaporası ödeme sayfası (/kapora/:offerId). Alıcı kaporalı teklifi kabul
// edince buraya yönlendirilir. Şimdilik havale/EFT: alıcı ödemeyi yapıp "Ödemeyi yaptım" der, genel
// merkez hesaba geçişi kontrol edip onaylar; onaydan sonra araç opsiyon süresince tekliflere kapanır.
// PayTR bağlanınca kartla ödeme eklenecek.
// 2026-12-03, Gökay: mobil kapora ekranıyla (demo "Akış 5") aynı düzen — üstte özet kartı (araç, 3 kutu,
// 5'li aşama çubuğu, durum + son ödeme), "Havale / EFT ile öde" kartı (seçili banka sarı zemin, açıklama
// kodu, not), kısa koşul notu ve onay penceresiyle "Ödemeyi yaptım".
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useCallback, useEffect, useState } from "react"
import { Link, useParams, useNavigate } from "react-router-dom"
import { Copy, Image as ImageIcon, Landmark, Loader2 } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"
import { Modal } from "@/components/ui/Modal.jsx"
import { DEPOSIT_STATUS_TEXT } from "@/components/market/DepositStatusCard.jsx"

const money = v => `${Number(v || 0).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
const dt = s => (s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" }) : "")
// Aşamalar ve sırası mobil ile aynı (lib/deposit.ts STAGES / stageIndex)
const STAGES = ["Kapora ödemesi", "Genel merkez onayı", "Opsiyonda", "Satış onayı", "Aktarım / iade"]
const stageIndex = s => ({ awaiting_payment: 0, payment_submitted: 1, paid: 2, transfer_pending: 4, refund_pending: 4, transferred: 5, refunded: 5 })[s] ?? -1

export default function DepositPaymentPage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    const { offerId } = useParams()
    const toast = useToast()
    const [d, setD] = useState(null)
    const [error, setError] = useState("")
    const [bankId, setBankId] = useState(null)
    const [note, setNote] = useState("")
    const [sending, setSending] = useState(false)
    const [ask, setAsk] = useState(false)

    const load = useCallback(() => {
        api.get(`/buyer/offers/${offerId}/deposit`)
            .then(r => { setD(r.data.data); setBankId(b => b ?? r.data.data.bank_accounts?.[0]?.id ?? null) })
            .catch(e => setError(e.response?.data?.message || "Kapora bilgisi alınamadı."))
    }, [offerId])
    useEffect(() => { load() }, [load])

    const submit = async () => {
        if (!bankId) return
        setSending(true)
        try {
            const r = await api.post(`/buyer/offers/${offerId}/deposit/havale`, { bank_account_id: bankId, note: note.trim() || undefined })
            setAsk(false)
            toast({ message: r.data.message })
            load()
        } catch (e) {
            setAsk(false)
            toast({ message: e.response?.data?.message || "Bildirim gönderilemedi.", type: "error" })
        } finally { setSending(false) }
    }

    const copy = text => { try { navigator.clipboard.writeText(text); toast({ message: "Kopyalandı." }) } catch { /* yok say */ } }

    const st = d?.deposit_status
    const idx = stageIndex(st)
    const stopped = st === "expired_unpaid" || st === "skipped"
    const tone = ["paid", "transfer_pending", "transferred"].includes(st) ? "text-green-700" : stopped ? "text-gray-500" : "text-amber-700"
    const extra = st === "awaiting_payment" && d?.deposit_due_at ? ` · son ödeme ${dt(d.deposit_due_at)}`
        : st === "paid" && d?.option_expires_at ? ` · opsiyon bitişi ${dt(d.option_expires_at)}` : ""

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-3xl mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                <PageStrip onBack={() => navigate(-1)} title="Opsiyon kaporası" />
                {error && <p className="bg-red-50 text-red-700 rounded-lg p-4 text-body">{error}</p>}
                {!d && !error && <div className="flex justify-center py-20"><Loader2 className="animate-spin text-gray-400" /></div>}
                {d && (
                    <div className="flex flex-col gap-3">
                        {/* Özet kartı */}
                        <section className="bg-white rounded-lg shadow-sm p-4 flex flex-col gap-3" aria-label="Kapora özeti">
                            <div className="flex items-center gap-3">
                                <span className="w-20 h-14 rounded-md bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                                    {d.cover ? <img src={d.cover} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={18} className="text-gray-300" aria-hidden="true" />}
                                </span>
                                <div className="min-w-0">
                                    <h1 className="text-emph font-bold text-gray-900 line-clamp-2">{d.title}</h1>
                                    <p className="text-meta text-gray-600">Teklif fiyatı {money(d.price)}</p>
                                </div>
                            </div>
                            <dl className="grid grid-cols-3 gap-2 text-center">
                                <div className="rounded-md bg-amber-50 py-2.5"><dt className="text-label text-gray-600">Kapora</dt><dd className="text-title font-extrabold text-gray-900 tabular-nums">{money(d.deposit_amount)}</dd></div>
                                <div className="rounded-md bg-gray-100 py-2.5"><dt className="text-label text-gray-600">Satışta kalan</dt><dd className="text-emph font-bold text-gray-900 tabular-nums">{money(d.remaining_price)}</dd></div>
                                <div className="rounded-md bg-gray-100 py-2.5"><dt className="text-label text-gray-600">Opsiyon</dt><dd className="text-emph font-bold text-gray-900">{d.option_days} gün</dd></div>
                            </dl>
                            <div>
                                <ol className="flex gap-1" aria-label={`Aşamalar: ${STAGES.map((x, i) => `${x} ${stopped ? "yapılmadı" : i < idx ? "tamamlandı" : i === idx ? "şu an" : "bekliyor"}`).join(", ")}`}>
                                    {STAGES.map((x, i) => (
                                        <li key={x} className="flex-1" title={x}>
                                            <span className={`block h-1.5 rounded-full ${stopped ? "bg-gray-200" : i < idx ? "bg-green-500" : i === idx ? "bg-amber-400" : "bg-gray-200"}`} aria-hidden="true" />
                                            <span className={`hidden sm:block mt-1 text-label ${i === idx && !stopped ? "text-gray-900 font-semibold" : "text-gray-500"}`}>{x}</span>
                                        </li>
                                    ))}
                                </ol>
                                <p className={`mt-2 text-meta font-bold ${tone}`} role="status">{DEPOSIT_STATUS_TEXT[st]?.label || st}{extra}</p>
                            </div>
                        </section>

                        {/* Havale / EFT */}
                        {st === "awaiting_payment" ? (
                            <section className="bg-white rounded-lg shadow-sm p-4 flex flex-col gap-3" aria-labelledby="havale-baslik">
                                <h2 id="havale-baslik" className="text-emph font-bold text-gray-900 flex items-center gap-2"><Landmark size={16} aria-hidden="true" /> Havale / EFT ile öde</h2>
                                <p className="text-body text-gray-600"><b className="text-gray-900">{money(d.deposit_amount)}</b> tutarını bir hesaba gönder, açıklamaya <b className="text-gray-900">{d.reference}</b> yaz.
                                    <button type="button" onClick={() => copy(d.reference)} className="ml-1.5 inline-flex items-center gap-1 text-meta font-semibold text-header hover:underline"><Copy size={12} aria-hidden="true" /> Kodu kopyala</button>
                                </p>
                                <div className="flex flex-col gap-2" role="radiogroup" aria-label="Banka hesabı">
                                    {(d.bank_accounts || []).map(b => {
                                        const on = bankId === b.id
                                        return (
                                            <label key={b.id} className={`flex items-start gap-3 rounded-lg p-3 cursor-pointer ${on ? "border-2 border-ink bg-brand-soft" : "border border-gray-200 hover:border-gray-300"}`}>
                                                <input type="radio" name="bank" checked={on} onChange={() => setBankId(b.id)} className="mt-1 accent-[#111]" />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-body font-bold text-gray-900">{b.banka_adi}{b.sube ? ` · ${b.sube}` : ""}</span>
                                                    <span className="block text-meta text-gray-600">{b.hesap_sahibi}</span>
                                                    <span className="mt-0.5 flex items-center gap-2 text-body font-semibold font-mono text-gray-900 break-all">
                                                        {b.iban}
                                                        <button type="button" onClick={e => { e.preventDefault(); copy(b.iban.replace(/\s/g, "")) }} className="shrink-0 text-gray-500 hover:text-gray-900" aria-label="IBAN kopyala"><Copy size={13} /></button>
                                                    </span>
                                                </span>
                                            </label>
                                        )
                                    })}
                                    {(d.bank_accounts || []).length === 0 && <p className="text-meta text-red-600">Şu an tanımlı banka hesabı yok; lütfen bizimle iletişime geç.</p>}
                                </div>
                                <label className="block">
                                    <span className="text-body font-semibold text-gray-900">Not (isteğe bağlı)</span>
                                    <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="Gönderen adı, dekont no…"
                                           className="mt-1 w-full h-11 px-3 border border-gray-300 rounded-lg text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20" />
                                </label>
                                <button type="button" onClick={() => setAsk(true)} disabled={sending || !bankId}
                                        className="w-full min-h-[48px] rounded-lg bg-brand hover:bg-brand-hover disabled:opacity-50 text-ink text-emph font-bold inline-flex items-center justify-center gap-2">
                                    Ödemeyi yaptım
                                </button>
                                <p className="text-label text-gray-500 text-center">Kartla ödeme yakında eklenecek.</p>
                            </section>
                        ) : st === "payment_submitted" ? (
                            <p className="bg-amber-50 rounded-lg p-4 text-body text-amber-900">Ödeme bildirimin alındı. Genel merkez hesaba geçişi onaylayınca araç {d.option_days} gün senin için ayrılır, bildirim gelir.</p>
                        ) : st === "paid" ? (
                            <div className="bg-green-50 rounded-lg p-4 text-body text-green-800 flex flex-col gap-1.5">
                                <p>Kaporan alındı; araç {dt(d.option_expires_at)} tarihine kadar senin için ayrıldı. Satış olunca teklif ekranından “Satışı onayla” de; satıcı da onaylayınca kapora fiyattan düşülür.</p>
                                <Link to={`/market/${d.demand_id}/offers/${d.offer_id}`} className="font-bold underline self-start">Teklife git</Link>
                            </div>
                        ) : ["refund_pending", "refunded"].includes(st) ? (
                            <p className="bg-gray-100 rounded-lg p-4 text-body text-gray-800">{st === "refunded" ? "İaden gönderildi" : "İade yapılacak"}: <b>{money(d.refund_amount)}</b></p>
                        ) : null}

                        {/* Kısa koşul notu (mobil ile aynı) */}
                        <p className="text-label text-gray-500 px-1 leading-relaxed">
                            Kapora Teklif Meydanı hesabında bekler. Satış olursa fiyattan düşülüp satıcıya aktarılır; satıcı vazgeçerse tamamı iade edilir. Sen vazgeçersen ya da opsiyon satışsız biterse %{d.fee_percent} kesinti yapılır.
                        </p>
                    </div>
                )}
            </main>
            <Footer />

            <Modal open={ask} onClose={() => !sending && setAsk(false)} title="Ödemeyi yaptın mı?" size="sm">
                {d && (
                    <div className="space-y-4">
                        <p className="text-body text-gray-700"><b>{money(d.deposit_amount)}</b> tutarını seçtiğin hesaba gönderdiysen onayla. Açıklamaya <b>{d.reference}</b> yazmayı unutma.</p>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setAsk(false)} disabled={sending} className="h-10 px-4 rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Vazgeç</button>
                            <button type="button" onClick={submit} disabled={sending} className="h-10 px-4 rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-bold inline-flex items-center gap-2 disabled:opacity-50">
                                {sending && <Loader2 size={15} className="animate-spin" />} Evet, ödedim
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    )
}
