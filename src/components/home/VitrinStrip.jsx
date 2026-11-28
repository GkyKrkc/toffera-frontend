import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Car, Home } from "lucide-react"
import api from "@/lib/axios"
import { sampleImage } from "@/lib/sampleImages"

// 2026-11-25, Gökay "K'yı uygula": haritanın sağ sütununun üstünde vitrinden öne çıkanlar —
// "asılı fiyat etiketi". Bir ilan büyük yuvarlakta öne çıkar; adı ve sarı fiyat etiketi sağında
// (2026-11-26: ip ve sallanma kaldırıldı). Soldaki küçük sıradan bir sonraki ilan
// büyük yere geçer. Fare üstündeyken ve sekme arka plandayken durur. İlan yoksa hiç görünmez.
const MAX = 10
const EVERY_MS = 3200
const QUEUE = 4 // solda bekleyen küçük halka sayısı

const shortPrice = v => {
    const n = Number(v)
    if (!n) return "Teklif ile"
    if (n >= 1e6) return `${(n / 1e6).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} Mn ₺`
    if (n >= 1e3) return `${Math.round(n / 1e3).toLocaleString("tr-TR")} B ₺`
    return `${n.toLocaleString("tr-TR")} ₺`
}
const isHome = it => /emlak|daire|konut|\bev\b|villa|arsa|gayrimenkul/i.test(`${it.category_slug || ""} ${it.title || ""}`)
const shortTitle = t => String(t || "İlan").replace(/^(sıfır\s+)?(19|20)\d{2}\s+/i, "").split(/\s+/).slice(0, 2).join(" ")

// Fotoğrafı olmayan ilanda kategoriye uygun temsili resim (Vitrin sayfasındakiyle aynı); o da yoksa ikon.
function Face({ it, size }) {
    const Icon = isHome(it) ? Home : Car
    const src = it.cover_url || sampleImage(it, 160)
    return src
        ? <img src={src} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
        : <span className="w-full h-full flex items-center justify-center bg-brand-soft text-amber-700"><Icon size={size} strokeWidth={2} aria-hidden="true" /></span>
}

export default function VitrinStrip() {
    const navigate = useNavigate()
    const [items, setItems] = useState([])
    const [cur, setCur] = useState(0)
    const [paused, setPaused] = useState(false)

    useEffect(() => {
        let off = false
        api.get("/portfolio/featured", { params: { limit: MAX } })
            .then(r => { if (!off) setItems([...(r.data || [])].sort((a, b) => !!b.cover_url - !!a.cover_url) /* gerçek fotoğraflılar önce */.slice(0, MAX)) })
            .catch(() => {})
        return () => { off = true }
    }, [])

    useEffect(() => {
        if (items.length < 2 || paused) return
        const t = setInterval(() => { if (!document.hidden) setCur(c => (c + 1) % items.length) }, EVERY_MS)
        return () => clearInterval(t)
    }, [items.length, paused])

    if (!items.length) return null
    const it = items[cur]
    const L = items.length
    // sıradakiler: en yakını sağda (büyük halkanın hemen solunda)
    const queue = Array.from({ length: Math.min(QUEUE, L - 1) }, (_, k) => (cur + Math.min(QUEUE, L - 1) - k) % L)
    const open = id => navigate(`/vitrin?ilan=${id}`)

    return (
        <div className="lg:-ml-[110px] h-[74px] flex items-start justify-end gap-3"
             onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
             aria-label="Vitrinde öne çıkan ilanlar">
            <div className="flex items-center gap-1.5 mt-[16px]">
                {queue.map(i => (
                    <button key={items[i].id} type="button" title={`${items[i].title} · ${shortPrice(items[i].price)}`}
                            onClick={() => setCur(i)}
                            className="w-[30px] h-[30px] rounded-full overflow-hidden border-[1.5px] border-white shadow-sm opacity-60 hover:opacity-100 hover:-translate-y-0.5 transition animate-[tm-cap_.4s_ease-out] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
                        <Face it={items[i]} size={13} />
                    </button>
                ))}
            </div>

            <button key={it.id} type="button" onClick={() => open(it.id)} title={it.title}
                    className="relative w-[62px] shrink-0 focus-visible:outline-none group">
                <span className="block w-[62px] h-[62px] rounded-full overflow-hidden border-[1.5px] border-white shadow-[0_8px_20px_rgba(0,0,0,.18)] tm-vpop group-focus-visible:ring-2 group-focus-visible:ring-brand">
                    <Face it={it} size={24} />
                </span>
            </button>

            {/* 2026-11-26, Gökay: fiyat ipe asılı sallanan etiket yerine ilan adının altında */}
            <button type="button" onClick={() => open(it.id)} className="mt-[2px] w-[96px] shrink-0 text-right group">
                <span className="block text-[10.5px] font-extrabold tracking-[.08em] text-gray-500">VİTRİNDE</span>
                <span key={it.id} className="block animate-[tm-cap_.4s_ease-out]">
                    <span className="block text-meta font-extrabold text-gray-900 leading-tight truncate group-hover:underline">{shortTitle(it.title)}</span>
                    <span className="inline-block mt-1 rounded-[5px] bg-brand px-1.5 py-px text-[12px] font-black text-ink tabular-nums whitespace-nowrap">{shortPrice(it.price)}</span>
                </span>
                <span className="block text-label text-gray-500 tabular-nums mt-0.5">{cur + 1} / {L} öne çıkan</span>
            </button>
        </div>
    )
}
