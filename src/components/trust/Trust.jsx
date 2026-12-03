import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Loader2, ShieldCheck, Star } from "lucide-react"
import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// 2026-12-03, Gökay: satıcı güven karnesi (tasarım A + C + M2 + M3). Veri: backend TrustScoreService.
//   TrustCard     — mağaza sayfası: halka yüzde + 5 kriter çubuğu (A)
//   ReviewsSection— yıldız dağılımı + alıcı yorumları (C)
//   ReviewForm    — satış sonrası alıcının puanı (M2'nin web karşılığı)
//   TrustBadge    — teklif kartında küçük rozet (M3)
// ─────────────────────────────────────────────────────────────
export const trNum = n => String(n).replace(".", ",")
const dateTR = iso => (iso ? new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" }) : "")

export function Stars({ value = 0, size = 14, label }) {
    return (
        <span className="inline-flex gap-0.5" role="img" aria-label={label || `5 üzerinden ${trNum(value)} yıldız`}>
            {[1, 2, 3, 4, 5].map(i => (
                <Star key={i} size={size} aria-hidden="true" className={i <= Math.round(value) ? "text-amber-500 fill-brand" : "text-gray-300 fill-gray-100"} />
            ))}
        </span>
    )
}

/** Teklif kartında / satıcı satırında rozet. info = seller_card.trust_info */
export function TrustBadge({ info, to }) {
    if (!info) return null
    const pill = info.new_seller
        ? <span className="text-label font-bold text-amber-900 bg-brand-soft rounded-full px-2 py-0.5">Yeni satıcı</span>
        : info.percent != null && (
            <span className={`text-label font-bold rounded-full px-2 py-0.5 inline-flex items-center gap-1 ${info.percent >= 85 ? "bg-ink text-brand" : "bg-gray-100 text-gray-800"}`}>
                <ShieldCheck size={11} aria-hidden="true" /> <span className="sr-only">Güven</span>%{info.percent}
            </span>
        )
    const inner = (
        <span className="inline-flex items-center gap-1.5 shrink-0">
            {pill}
            {info.rating != null && <span className="text-label text-gray-700 inline-flex items-center gap-0.5"><Star size={11} className="text-amber-500 fill-brand" aria-hidden="true" /> {trNum(info.rating)}</span>}
        </span>
    )
    return to ? <Link to={to} title="Güven karnesini gör" className="hover:opacity-80">{inner}</Link> : inner
}

/** Tasarım A: halka + kriter çubukları */
export function TrustCard({ trust }) {
    if (!trust) return null
    const pct = trust.percent
    const C = 2 * Math.PI * 58
    return (
        <section className="bg-white rounded-lg shadow-sm p-5 flex flex-col md:flex-row gap-6" aria-labelledby="guven-karnesi">
            <div className="md:w-56 shrink-0 flex flex-col items-center gap-2 md:border-r md:border-gray-100 md:pr-6">
                <h2 id="guven-karnesi" className="self-start text-body font-semibold text-gray-900">Güven karnesi</h2>
                {pct != null ? (
                    <div className="relative w-[150px] h-[150px]">
                        <svg width="150" height="150" viewBox="0 0 150 150" aria-hidden="true">
                            <circle cx="75" cy="75" r="58" fill="none" stroke="#f1f3f6" strokeWidth="14" />
                            <circle cx="75" cy="75" r="58" fill="none" stroke="var(--color-brand)" strokeWidth="14" strokeLinecap="round"
                                    strokeDasharray={`${(C * pct) / 100} ${C}`} transform="rotate(-90 75 75)" />
                        </svg>
                        <span className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-[36px] font-extrabold text-ink leading-none tabular-nums">%{pct}</span>
                            <span className="text-meta text-gray-600 mt-1">güven</span>
                        </span>
                    </div>
                ) : (
                    <div className="w-[150px] h-[150px] rounded-full border-[14px] border-gray-100 flex flex-col items-center justify-center text-center">
                        <span className="text-emph font-bold text-gray-900">Yeni satıcı</span>
                    </div>
                )}
                {trust.level && <span className={`text-meta font-semibold px-2.5 py-1 rounded-full ${pct >= 85 ? "text-green-800 bg-green-50" : pct >= 70 ? "text-gray-800 bg-gray-100" : "text-amber-900 bg-amber-50"}`}>{trust.level}</span>}
                <span className="text-meta text-gray-500 text-center">
                    {trust.new_seller ? "Güven yüzdesi, 3 işlem sonuçlandıktan sonra gösterilir." : `Son 12 ay · ${trust.resolved} sonuçlanan işlem`}
                </span>
                {trust.rating?.count > 0 && (
                    <span className="flex items-center gap-1.5 text-meta text-gray-600">
                        <Star size={15} className="text-amber-500 fill-brand" aria-hidden="true" />
                        <b className="text-emph text-gray-900">{trNum(trust.rating.average)}</b> · {trust.rating.count} alıcı değerlendirmesi
                    </span>
                )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-3.5">
                <p className="text-body font-semibold text-gray-900">Puan nasıl oluştu?</p>
                {trust.criteria.map(c => (
                    <div key={c.key} className="flex flex-col gap-1">
                        <div className="flex justify-between text-body">
                            <span className="font-semibold text-gray-900">{c.label}</span>
                            <span className="text-gray-600 tabular-nums">{c.earned == null ? "—" : `${trNum(Math.round(c.earned))} / ${c.weight}`}</span>
                        </div>
                        <div className="h-2 rounded-full bg-gray-100" aria-hidden="true">
                            {c.earned != null && <div className="h-2 rounded-full bg-header" style={{ width: `${Math.round((c.earned / c.weight) * 100)}%` }} />}
                        </div>
                        <span className="text-meta text-gray-500">{c.detail}</span>
                    </div>
                ))}
                <p className="text-label text-gray-500">Karne son 12 aydaki gerçek işlemlerden otomatik hesaplanır; satıcı değiştiremez. Verisi olmayan kriter hesaba katılmaz.</p>
            </div>
        </section>
    )
}

export function ReviewItem({ r, children }) {
    return (
        <article className="border-t border-gray-100 py-3.5 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-body font-semibold text-gray-900">{r.buyer}</span>
                <Stars value={r.rating} size={13} />
                <span className="text-meta text-gray-500">· {dateTR(r.created_at)}</span>
                {r.item && <span className="ml-auto text-label text-green-800 bg-green-50 rounded-full px-2 py-0.5">Doğrulanmış satış · {r.item}</span>}
            </div>
            {r.tags?.length > 0 && <div className="flex flex-wrap gap-1.5">{r.tags.map(t => <span key={t} className="text-label text-gray-700 bg-gray-100 rounded-full px-2 py-0.5">{t}</span>)}</div>}
            {r.comment ? <p className="text-body text-gray-700 whitespace-pre-line">{r.comment}</p> : <p className="text-meta text-gray-500">Puan verildi, yorum yazılmadı.</p>}
            {r.seller_reply && <div className="ml-4 px-3 py-2 bg-gray-50 rounded-md text-meta text-gray-600"><b className="text-gray-900">Satıcının yanıtı:</b> {r.seller_reply}</div>}
            {children}
        </article>
    )
}

/** Tasarım C: yıldız dağılımı + yorumlar */
export function ReviewsSection({ slug, rating }) {
    const [sort, setSort] = useState("new")
    const [data, setData] = useState({ items: [], page: 1, last: 1, loading: true })
    useEffect(() => {
        let off = false
        setData(d => ({ ...d, loading: true }))
        api.get(`/satici/${slug}/reviews`, { params: { sort, page: 1 } })
            .then(r => { if (!off) setData({ items: r.data.data || [], page: 1, last: r.data.last_page || 1, loading: false }) })
            .catch(() => { if (!off) setData(d => ({ ...d, loading: false })) })
        return () => { off = true }
    }, [slug, sort])
    const more = () => api.get(`/satici/${slug}/reviews`, { params: { sort, page: data.page + 1 } })
        .then(r => setData(d => ({ items: [...d.items, ...(r.data.data || [])], page: d.page + 1, last: r.data.last_page || 1, loading: false })))
    if (!rating?.count) {
        return (
            <section className="bg-white rounded-lg shadow-sm p-5" aria-label="Alıcı değerlendirmeleri">
                <h2 className="text-title font-semibold text-gray-900">Alıcı değerlendirmeleri</h2>
                <p className="text-meta text-gray-500 mt-2">Henüz değerlendirme yok. Yalnızca bu satıcıdan alışverişi tamamlanan alıcılar puan verebilir.</p>
            </section>
        )
    }
    const max = Math.max(1, ...Object.values(rating.distribution || {}))
    return (
        <section className="bg-white rounded-lg shadow-sm p-5 flex flex-col md:flex-row gap-6" aria-labelledby="alici-degerlendirmeleri">
            <div className="md:w-60 shrink-0 flex flex-col gap-3 md:border-r md:border-gray-100 md:pr-6">
                <h2 id="alici-degerlendirmeleri" className="text-title font-semibold text-gray-900">Alıcı değerlendirmeleri</h2>
                <div className="flex items-end gap-2"><span className="text-[44px] font-extrabold text-ink leading-none">{trNum(rating.average)}</span><span className="text-body text-gray-600 pb-1.5">/ 5</span></div>
                <Stars value={rating.average} size={18} />
                <span className="text-meta text-gray-500">{rating.count} değerlendirme · yalnızca satışı tamamlanan alıcılar puan verebilir</span>
                <div className="flex flex-col gap-1.5 mt-1">
                    {[5, 4, 3, 2, 1].map(n => (
                        <div key={n} className="flex items-center gap-2 text-meta">
                            <span className="w-7 text-gray-600">{n} ★</span>
                            <div className="flex-1 h-1.5 rounded-full bg-gray-100"><div className="h-1.5 rounded-full bg-brand" style={{ width: `${((rating.distribution?.[n] || 0) / max) * 100}%` }} /></div>
                            <span className="w-5 text-right text-gray-600 tabular-nums">{rating.distribution?.[n] || 0}</span>
                        </div>
                    ))}
                </div>
                {rating.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1">{rating.tags.map(t => <span key={t.label} className="text-label text-gray-700 bg-gray-100 rounded-full px-2 py-1">{t.label} · {t.count}</span>)}</div>
                )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex justify-between items-center pb-2">
                    <span className="text-body font-semibold text-gray-900">Yorumlar</span>
                    <label className="text-meta text-gray-600 flex items-center gap-1.5">Sırala
                        <select value={sort} onChange={e => setSort(e.target.value)} className="h-8 border border-gray-300 rounded-md text-meta px-2 bg-white">
                            <option value="new">En yeni</option><option value="low">En düşük puan</option>
                        </select>
                    </label>
                </div>
                {data.loading && data.items.length === 0 ? <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-gray-400" size={18} /></div>
                    : data.items.map(r => <ReviewItem key={r.id} r={r} />)}
                {data.page < data.last && <button type="button" onClick={more} className="mt-2 self-start text-meta font-semibold text-header hover:underline">Daha fazla yorum göster</button>}
            </div>
        </section>
    )
}

/** Satış sonrası alıcı puanı (M2'nin web karşılığı). offer: can_review, review_tags, my_review */
export function ReviewForm({ offer, sellerName, onDone }) {
    const [rating, setRating] = useState(0)
    const [hover, setHover] = useState(0)
    const [tags, setTags] = useState([])
    const [comment, setComment] = useState("")
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState("")
    const LABEL = ["", "Çok kötü", "Kötü", "Orta", "İyi", "Çok iyi"]
    if (offer.my_review) {
        return (
            <section id="degerlendir" className="bg-white rounded-lg shadow-sm p-4" aria-label="Değerlendirmeniz">
                <p className="text-body font-semibold text-gray-900">Değerlendirmeniz</p>
                <ReviewItem r={offer.my_review} />
            </section>
        )
    }
    if (!offer.can_review) return null
    const submit = async () => {
        if (!rating) { setErr("Lütfen 1–5 arası yıldız seçin."); return }
        setBusy(true); setErr("")
        try {
            const r = await api.post(`/buyer/offers/${offer.id}/seller-review`, { rating, tags, comment })
            onDone?.(r.data.data)
        } catch (e) { setErr(e.response?.data?.message || "Gönderilemedi.") } finally { setBusy(false) }
    }
    const shown = hover || rating
    return (
        <section id="degerlendir" className="bg-white rounded-lg shadow-sm p-4 flex flex-col gap-3 ring-2 ring-brand" aria-labelledby="degerlendir-baslik">
            <div>
                <p className="text-meta font-semibold text-green-800">Satış tamamlandı</p>
                <h2 id="degerlendir-baslik" className="text-title font-semibold text-gray-900">{sellerName} ile alışverişin nasıldı?</h2>
                <p className="text-meta text-gray-600">Puanın satıcının güven karnesine eklenir ve diğer alıcılara yol gösterir.</p>
            </div>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Puan" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map(i => (
                    <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} yıldız`} onClick={() => setRating(i)} onMouseEnter={() => setHover(i)}
                            className="w-11 h-11 flex items-center justify-center rounded-md hover:bg-gray-50">
                        <Star size={30} aria-hidden="true" className={i <= shown ? "text-amber-500 fill-brand" : "text-gray-300 fill-gray-100"} />
                    </button>
                ))}
                <span className="ml-2 text-body font-semibold text-gray-900">{LABEL[shown]}</span>
            </div>
            <div className="flex flex-col gap-1.5">
                <span className="text-body font-semibold text-gray-900">Neler iyiydi? <span className="font-normal text-gray-500">(isteğe bağlı)</span></span>
                <div className="flex flex-wrap gap-2">
                    {(offer.review_tags || []).map(t => {
                        const on = tags.includes(t.value)
                        return <button key={t.value} type="button" aria-pressed={on} onClick={() => setTags(x => (on ? x.filter(v => v !== t.value) : [...x, t.value]))}
                                       className={`h-9 px-3.5 rounded-full border text-body ${on ? "bg-ink border-ink text-white" : "bg-white border-gray-300 text-gray-700 hover:border-gray-400"}`}>{t.label}</button>
                    })}
                </div>
            </div>
            <label className="flex flex-col gap-1 text-body font-semibold text-gray-900">Yorumun <span className="font-normal text-meta text-gray-500">İsteğe bağlı · adın kısaltılarak gösterilir</span>
                <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="Deneyimini diğer alıcılarla paylaş…"
                          className="font-normal border border-gray-300 rounded-lg px-3 py-2 text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 resize-none" />
            </label>
            {err && <p className="text-meta text-red-700" role="alert">{err}</p>}
            <button type="button" onClick={submit} disabled={busy} className="h-11 rounded-lg bg-brand hover:bg-brand-hover text-ink font-bold text-emph disabled:opacity-50 inline-flex items-center justify-center gap-2">
                {busy && <Loader2 size={16} className="animate-spin" />} Değerlendirmeyi gönder
            </button>
        </section>
    )
}
