// W72 "Nasıl çalışır" şeridi (2026-11-17, Gökay onayı: yeni gelen sistemi anlasın).
// 2026-09-26'da kaldırılan büyük "Nasıl Çalışır" bölümünün kısa hali.
//
// 2026-11-17 rev. (Gökay: "daha anlaşılır ve okunabilir olsun; yalnızca uzmanlar değil,
// bireysel satıcılar ve uzman satıcılar da teklif verir; tasarımda kaymalar var"):
//   - Üst satır: büyük başlık + altında açıklama (kimin teklif verdiği açık), sağda tek düğme.
//   - Alt satır: eşit genişlikte 3 adım kutusu (sıkışma / satır kayması yok).
//   - Opsiyon ipucu kartın içinde açılır (sayfa yana kaymaz).
// Alıcı/ziyaretçi ve uzman için ayrı metin. × ile kapatılır (tarayıcıda hatırlanır).
import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Info, X } from "lucide-react"
import { useAuth } from "@/store/AuthContext"

const KEY = "tm_how_strip_hidden"
const OPTION_TIP = "Opsiyon: beğendiğiniz teklifi kabul ettiğinizde ürün, satıcının teklifte belirttiği süre (ör. 5 gün) boyunca sizin için ayrılır. Bu sürede görüp kararınızı verirsiniz; ödeme alınmaz."
const COPY = {
    buyer: {
        title: "Aradığınızı yazın, satıcılar size gelsin",
        sub: "Bireysel satıcılar ile onaylı galeri ve emlak ofisleri talebinize teklif verir. Ücretsizdir, bütçeniz gizli kalır.",
        steps: [
            { t: "Talebinizi yazın", s: "Ne aradığınızı ve bütçenizi girin" },
            { t: "Teklifler gelsin", s: "Bireysel ve uzman satıcılardan" },
            { t: "En iyisini seçin", s: "Opsiyonla sizin için ayrılsın", tip: OPTION_TIP },
        ],
        cta: { to: "/talep-olustur", label: "Ücretsiz talep oluştur" },
    },
    agent: {
        title: "Alıcılar arıyor, siz teklif verin",
        sub: "Alıcılar ne aradığını yazıyor; portföyünüze uyan taleplere ilanınızla teklif veriyorsunuz.",
        steps: [
            { t: "Portföyünüzü ekleyin", s: "İlanlarınız Vitrin'de de görünür" },
            { t: "Eşleşen talepleri görün", s: "Uygunluk yüzdesiyle" },
            { t: "Teklif verin", s: "Opsiyon süresini siz belirleyin", tip: "Opsiyon: teklif verirken kaç gün opsiyonlu olduğunu siz seçersiniz (1–14 gün). Alıcı kabul ederse ürün bu süre boyunca o alıcıya ayrılır, diğer teklifleriniz askıya alınır." },
        ],
        cta: { to: "/market", label: "Alıcı taleplerini gör" },
    },
}
const DOT = ["bg-ink text-brand", "bg-header text-white", "bg-brand text-ink"]

export default function HowItWorksStrip({ className = "", dismissible = true }) {
    const { isAgent } = useAuth()
    const [hidden, setHidden] = useState(() => { try { return dismissible && localStorage.getItem(KEY) === "1" } catch { return false } })
    const [tipOpen, setTipOpen] = useState(false)
    if (hidden) return null
    const c = COPY[isAgent ? "agent" : "buyer"]
    const tip = c.steps.find(s => s.tip)?.tip
    const close = () => { setHidden(true); try { localStorage.setItem(KEY, "1") } catch { /* yok say */ } }

    return (
        <section data-tour="how-strip" aria-label="Teklif Meydanı nasıl çalışır" className={`bg-white rounded-lg shadow-sm px-3.5 py-3 ${className}`}>
            {/* Üst satır: başlık + açıklama | düğme + kapat */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex-1 min-w-0">
                    <h2 className="text-emph font-bold text-gray-900 leading-snug">{c.title}</h2>
                    <p className="mt-0.5 text-meta text-gray-600 leading-snug">{c.sub}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    <Link to={c.cta.to} className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg bg-brand hover:bg-brand-hover !text-ink flex items-center justify-center gap-1.5 text-meta font-bold whitespace-nowrap transition-colors">
                        {c.cta.label} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    {dismissible && (
                        <button type="button" onClick={close} aria-label="Bu açıklamayı gizle" title="Gizle"
                                className="w-9 h-9 rounded-lg text-gray-400 hover:text-ink hover:bg-gray-100 flex items-center justify-center shrink-0"><X size={15} /></button>
                    )}
                </div>
            </div>

            {/* Alt satır: eşit genişlikte 3 adım */}
            <ol className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {c.steps.map((st, i) => (
                    <li key={st.t} className="relative flex items-center gap-2 rounded-lg bg-gray-50 px-2.5 py-1.5 min-w-0">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-label font-extrabold shrink-0 ${DOT[i]}`}>{i + 1}</span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-meta font-semibold text-gray-900 leading-tight">{st.t}</span>
                            <span className="block text-label text-gray-500 leading-snug">
                                {st.s}
                                {st.tip && (
                                    <button type="button" onClick={() => setTipOpen(o => !o)} aria-expanded={tipOpen} aria-controls="how-strip-tip"
                                            className="ml-1 inline-flex align-[-2px] text-gray-400 hover:text-ink focus-visible:text-ink outline-none" aria-label="Opsiyon nedir?">
                                        <Info size={13} />
                                    </button>
                                )}
                            </span>
                        </span>
                        {i < c.steps.length - 1 && (
                            <span aria-hidden="true" className="hidden sm:flex absolute -right-[13px] top-1/2 -translate-y-1/2 z-10 w-5 h-5 rounded-full bg-white shadow-sm items-center justify-center text-gray-500">
                                <ArrowRight size={11} />
                            </span>
                        )}
                    </li>
                ))}
            </ol>

            {/* Opsiyon açıklaması — kartın içinde açılır (sayfa yana taşmaz). */}
            {tip && tipOpen && (
                <p id="how-strip-tip" role="note" className="mt-2 rounded-md bg-brand-soft px-3 py-2 text-meta text-gray-800 leading-relaxed">{tip}</p>
            )}
        </section>
    )
}
