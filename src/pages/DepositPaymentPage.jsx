// 2026-11-27, Gökay: opsiyon kaporası ödeme sayfası (/kapora/:offerId). Alıcı kaporalı teklifi kabul
// edince buraya yönlendirilir. Şimdilik havale/EFT: alıcı ödemeyi yapıp "Ödemeyi yaptım" der, genel
// merkez hesaba geçişi kontrol edip onaylar; onaydan sonra araç opsiyon süresince tekliflere kapanır.
// PayTR bağlanınca kartla ödeme eklenecek.
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useCallback, useEffect, useState } from "react"
import { Link, useParams, useNavigate } from "react-router-dom"
import { CheckCircle2, Circle, Copy, Landmark, Loader2, ShieldCheck, Wallet } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"
import { DEPOSIT_STATUS_TEXT } from "@/components/market/DepositStatusCard.jsx"

const money = v => `${Number(v || 0).toLocaleString("tr-TR")} ₺`
const dt = s => (s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" }) : "")

export default function DepositPaymentPage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    const { offerId } = useParams()
    const toast = useToast()
    const [d, setD] = useState(null)
    const [error, setError] = useState("")
    const [bankId, setBankId] = useState(null)
    const [note, setNote] = useState("")
    const [sending, setSending] = useState(false)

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
            const r = await api.post(`/buyer/offers/${offerId}/deposit/havale`, { bank_account_id: bankId, note })
            toast({ message: r.data.message })
            load()
        } catch (e) {
            toast({ message: e.response?.data?.message || "Bildirim gönderilemedi.", type: "error" })
        } finally { setSending(false) }
    }

    const copy = text => { try { navigator.clipboard.writeText(text); toast({ message: "Kopyalandı." }) } catch { /* yok say */ } }

    const status = d?.deposit_status
    const steps = d ? [
        { label: "Teklifi kabul ettiniz", done: true },
        { label: "Kaporayı ödeyin", done: ["payment_submitted", "paid", "transfer_pending", "transferred"].includes(status), active: status === "awaiting_payment" },
        { label: "Genel merkez onayı", done: ["paid", "transfer_pending", "transferred"].includes(status), active: status === "payment_submitted" },
        { label: `Araç ${d.option_days} gün sizin için ayrılır`, done: ["paid", "transfer_pending", "transferred"].includes(status) },
        { label: "Satış gerçekleşince iki taraf onaylar · kapora fiyattan düşülür", done: ["transfer_pending", "transferred"].includes(status) },
    ] : []

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-3xl mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                <PageStrip onBack={() => navigate(-1)} title="Opsiyon kaporası" />
                {error && <p className="bg-red-50 text-red-700 rounded-lg p-4 text-body">{error}</p>}
                {!d && !error && <div className="flex justify-center py-20"><Loader2 className="animate-spin text-gray-400" /></div>}
                {d && (
                    <div className="flex flex-col gap-4">
                        <section className="bg-white rounded-lg shadow-sm p-5">
                            <p className="text-label font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5"><Wallet size={13} aria-hidden="true" /> Opsiyon kaporası</p>
                            <div className="mt-2 flex items-center gap-3">
                                {d.cover && <img src={d.cover} alt="" className="w-16 h-16 rounded-md object-cover shrink-0" />}
                                <div className="min-w-0">
                                    <h1 className="text-title font-bold text-gray-900 truncate">{d.title}</h1>
                                    <p className="text-meta text-gray-600">Teklif fiyatı {money(d.price)}</p>
                                </div>
                            </div>
                            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                                <div className="rounded-md bg-amber-50 p-3"><dt className="text-label text-amber-800">Kapora</dt><dd className="text-title font-bold text-gray-900 tabular-nums">{money(d.deposit_amount)}</dd></div>
                                <div className="rounded-md bg-gray-50 p-3"><dt className="text-label text-gray-500">Satışta kalan</dt><dd className="text-emph font-semibold text-gray-900 tabular-nums">{money(d.remaining_price)}</dd></div>
                                <div className="rounded-md bg-gray-50 p-3"><dt className="text-label text-gray-500">Opsiyon</dt><dd className="text-emph font-semibold text-gray-900">{d.option_days} gün</dd></div>
                            </dl>
                            <p className={`mt-4 text-meta font-semibold ${["paid", "transfer_pending", "transferred"].includes(status) ? "text-green-700" : "text-amber-800"}`}>
                                Durum: {DEPOSIT_STATUS_TEXT[status]?.label || status}
                            </p>
                        </section>

                        <section className="bg-white rounded-lg shadow-sm p-5">
                            <ol className="flex flex-col gap-2">
                                {steps.map((s, i) => (
                                    <li key={i} className={`flex items-center gap-2 text-body ${s.done ? "text-green-700" : s.active ? "text-gray-900 font-semibold" : "text-gray-400"}`}>
                                        {s.done ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />} {s.label}
                                    </li>
                                ))}
                            </ol>
                        </section>

                        {status === "awaiting_payment" && (
                            <section className="bg-white rounded-lg shadow-sm p-5">
                                <h2 className="text-emph font-bold text-gray-900 flex items-center gap-2"><Landmark size={16} aria-hidden="true" /> Havale / EFT ile ödeyin</h2>
                                <p className="text-meta text-gray-600 mt-1">
                                    <b>{money(d.deposit_amount)}</b> tutarı aşağıdaki Teklif Meydanı hesaplarından birine gönderin; açıklamaya <b>{d.reference}</b> yazın.
                                    Son ödeme: <b>{dt(d.deposit_due_at)}</b> — bu süre içinde ödenmezse kabul düşer ve araç başka alıcılara açılır.
                                </p>
                                <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Banka hesabı">
                                    {(d.bank_accounts || []).map(b => (
                                        <label key={b.id} className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${bankId === b.id ? "border-ink bg-brand-soft/40" : "border-gray-200 hover:border-gray-300"}`}>
                                            <input type="radio" name="bank" checked={bankId === b.id} onChange={() => setBankId(b.id)} className="mt-1 accent-[#111]" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-body font-semibold text-gray-900">{b.banka_adi}{b.sube ? ` · ${b.sube}` : ""}</span>
                                                <span className="block text-meta text-gray-600">{b.hesap_sahibi}</span>
                                                <span className="mt-0.5 flex items-center gap-2 text-meta font-mono text-gray-900 break-all">
                                                    {b.iban}
                                                    <button type="button" onClick={e => { e.preventDefault(); copy(b.iban.replace(/\s/g, "")) }} className="shrink-0 text-gray-500 hover:text-gray-900" aria-label="IBAN kopyala"><Copy size={13} /></button>
                                                </span>
                                            </span>
                                        </label>
                                    ))}
                                    {(d.bank_accounts || []).length === 0 && <p className="text-meta text-red-600">Şu an tanımlı banka hesabı yok; lütfen bizimle iletişime geçin.</p>}
                                </div>
                                <label className="block mt-3">
                                    <span className="text-meta font-semibold text-gray-700">Not (isteğe bağlı)</span>
                                    <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="Örn. gönderen adı, dekont no"
                                           className="mt-1 w-full h-10 px-3 border border-gray-300 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20" />
                                </label>
                                <button type="button" onClick={submit} disabled={sending || !bankId}
                                        className="mt-4 w-full min-h-[46px] rounded-lg bg-brand hover:bg-brand-hover disabled:opacity-50 text-ink text-body font-bold inline-flex items-center justify-center gap-2">
                                    {sending && <Loader2 size={15} className="animate-spin" />} Ödemeyi yaptım
                                </button>
                                <p className="text-label text-gray-500 mt-2 text-center">Kartla ödeme yakında eklenecek.</p>
                            </section>
                        )}

                        {status === "payment_submitted" && (
                            <p className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-body text-amber-900">
                                Ödeme bildiriminiz alındı. Genel merkez hesaba geçişi kontrol edip onayladığında araç {d.option_days} gün boyunca sizin için ayrılacak ve size bildirim gelecek.
                            </p>
                        )}
                        {status === "paid" && (
                            <p className="bg-green-50 border border-green-200 rounded-lg p-4 text-body text-green-900">
                                Kaporanız alındı. Araç <b>{dt(d.option_expires_at)}</b> tarihine kadar sizin için ayrıldı ve tekliflere kapatıldı.
                                Satış gerçekleşince teklif sayfasından onaylayın; satıcı da onaylayınca kapora fiyattan düşülür.
                                {" "}<Link to={`/market/${d.demand_id}/offers/${d.offer_id}`} className="font-semibold underline">Teklif sayfasına git</Link>
                            </p>
                        )}
                        {["refund_pending", "refunded"].includes(status) && (
                            <p className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-body text-gray-800">
                                {status === "refunded" ? "İadeniz gönderildi" : "İade yapılacak"}: <b>{money(d.refund_amount)}</b>.
                            </p>
                        )}

                        <section className="rounded-lg border border-gray-200 bg-white p-4 text-meta text-gray-600">
                            <p className="font-semibold text-gray-800 flex items-center gap-1.5 mb-1"><ShieldCheck size={14} aria-hidden="true" /> Kapora koşulları</p>
                            <ul className="list-disc pl-5 space-y-1">
                                <li>Kapora Teklif Meydanı şirket hesabında güvenle bekler.</li>
                                <li>Satış gerçekleşir ve iki taraf onaylarsa kapora araç fiyatından düşülür ve satıcıya aktarılır.</li>
                                <li>Siz vazgeçerseniz veya opsiyon süresi satış olmadan dolarsa kaporadan <b>%{d.fee_percent}</b> kesinti yapılır, kalanı iade edilir.</li>
                                <li>Satıcı vazgeçerse kaporanın tamamı iade edilir.</li>
                            </ul>
                        </section>
                    </div>
                )}
            </main>
            <Footer />
        </div>
    )
}
