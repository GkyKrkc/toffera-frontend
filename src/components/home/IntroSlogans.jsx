// ─────────────────────────────────────────────────────────────
// IntroSlogans.jsx
// Sistemi anlatan animasyonlu sloganlar.
//
// 2026-10-07, Gökay — gelişim sırası:
//   - "pankartlar çıkmadan önce bir kaç slogan ile animasyonlu yazı ile
//     sistemin anlatılmasını istiyorum" → anasayfa harita panelinin üstünde.
//   - Vurgu önce sarı fosforlu kalem zemini, sonra ("o kelimeler sarı olsa")
//     altın sarısı geçişli YAZI + bir kez geçen parıltı (düz #facc15 açık gri
//     zeminde okunmuyordu).
//   - "araya pankart girip sonra yeniden yazı ile devam; diğer sayfalarda
//     sadece yazı en üstte sürekli dönsün" → iki görünüm:
//       variant="hero"  (anasayfa, CityDemandMap): bir tur oynar, onDone;
//                       CityDemandMap sloganlar → pankartlar → ... döngüsünü kurar.
//       variant="strip" (diğer sayfalar, Header'ın altı): sonsuz döner.
//   - "admin panelden düzenlenip değiştirilebilsin, renkli yazı vs
//     ayarlanabilsin, yazılara link verilebilsin" → metinler artık prop
//     (`slides`, bkz. hooks/useSlogans.js, backend SiteSetting::slogans).
//
// Metin söz dizimi (admin'deki düzenleyici bu işaretleri ekliyor):
//   *ifade*            → slaytın vurgu renginde, parıltılı yazı
//   [metin](/adres)    → link (site içi / ile, dış adres https:// ile)
//   [*metin*](/adres)  → vurgulu link
//
// - Anasayfa turu (HomepageTour.jsx) sloganlar bitene kadar bekler
//   ("toffera:intro-done" olayı) — tur karartması sloganları kapatmasın.
// - "Hareketi azalt" tercihinde kelimeler kaymadan, sadece belirerek gelir.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

const OUT_MS = 450        // çıkış (sönme) animasyonu — slayt süresinin son kısmı
const WORD_STAGGER = 0.07 // kelimeler arası gecikme (sn)

// Vurgu renkleri — [ana, koyu, parıltı]. Anahtarlar backend
// SiteSetting::SLOGAN_COLORS ve admin SloganEditor ile AYNI olmalı.
export const SLOGAN_COLORS = {
    // 2026-11-13: "gold" sitenin sarısına çekildi (brand #facc15 / koyu #a16207 / açık #fef08a).
    gold:   ["#eab308", "#a16207", "#fef08a"],
    purple: ["#8b5cf6", "#6d28d9", "#ddd6fe"],
    green:  ["#10b981", "#047857", "#a7f3d0"],
    blue:   ["#3b82f6", "#1d4ed8", "#bfdbfe"],
    red:    ["#f43f5e", "#be123c", "#fecdd3"],
    orange: ["#f97316", "#c2410c", "#fed7aa"],
    pink:   ["#ec4899", "#be185d", "#fbcfe8"],
    navy:   ["#4338ca", "#1e1b4b", "#c7d2fe"],
}
const shineGradient = color => {
    const [a, b, l] = SLOGAN_COLORS[color] || SLOGAN_COLORS.gold
    return `linear-gradient(100deg, ${a} 0%, ${b} 33%, ${l} 42%, ${a} 50%, ${b} 100%)`
}

export const introTotalS = (count, slideMs) => (count * slideMs) / 1000

// Sadece site içi (/...) ya da http(s) adresler — backend de aynı kuralla doğruluyor.
const safeHref = href => (/^(\/(?!\/)|https?:\/\/)/i.test(href) ? href : null)

// "a *b* [c d](/x)" → [{ words, hl, href }]
function parse(text) {
    const out = []
    const re = /\[([^\]]+)\]\(([^)\s]*)\)|\*([^*]+)\*/g
    let last = 0, m
    const push = (str, hl, href) => {
        const words = str.trim().split(/\s+/).filter(Boolean)
        if (words.length) out.push({ words, hl, href })
    }
    while ((m = re.exec(text))) {
        push(text.slice(last, m.index), false, null)
        if (m[1] !== undefined) {
            const inner = m[1].trim()
            const hl = inner.length > 2 && inner.startsWith("*") && inner.endsWith("*")
            push(hl ? inner.slice(1, -1) : inner, hl, safeHref(m[2]))
        } else push(m[3], true, null)
        last = re.lastIndex
    }
    push(text.slice(last), false, null)
    return out
}

function SegmentLink({ href, children }) {
    // Kelimeler inline-block olduğu için `underline` onlara geçmiyor — alt
    // çizgi kelimelerin kendisinde (tm-intro-linkword), hover'da koyulaşır.
    const cls = "group pointer-events-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-header/40"
    return href.startsWith("/")
        ? <Link to={href} className={cls}>{children}</Link>
        : <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{children}</a>
}

function Slide({ slide, leaving, strip }) {
    let wordIndex = 0
    const segments = parse(slide.text || "")
    const gradient = shineGradient(slide.color)
    return (
        <div className={`flex ${strip ? "flex-row items-center justify-center gap-2.5" : "flex-col items-center"} text-center px-4 transition-all ease-in ${leaving ? "opacity-0 -translate-y-2 blur-[3px]" : "opacity-100"}`}
             style={{ transitionDuration: `${OUT_MS}ms` }}>
            {slide.eyebrow && (
                <span className={`tm-intro-eyebrow font-semibold tracking-[0.1em] text-header ${strip ? "hidden md:inline text-label shrink-0 pr-2.5 border-r border-brand" : "text-label sm:text-label mb-1"}`}>
                    {slide.eyebrow}
                </span>
            )}
            <p className={strip
                ? "text-body sm:text-emph font-extrabold tracking-tight leading-[1.25] text-ink"
                : "text-[15px] sm:text-[19px] lg:text-[22px] font-extrabold tracking-tight leading-[1.25] text-ink max-w-[680px]"}>
                {segments.map((seg, si) => {
                    // Vurgulu ifadede parıltı, ifadenin son kelimesi belirdikten
                    // hemen sonra kelime kelime soldan sağa geçer.
                    const shineDelay = (wordIndex + seg.words.length) * WORD_STAGGER + 0.2
                    const words = seg.words.map((w, wi) => {
                        const delay = (wordIndex++) * WORD_STAGGER
                        return (
                            <span key={wi} className={`tm-intro-word inline-block${seg.hl ? " tm-intro-gold" : ""}${seg.href ? " border-b-2 border-brand group-hover:border-ink transition-colors" : ""}`}
                                  style={seg.hl
                                      ? { animationDelay: `${delay}s, ${shineDelay + wi * 0.09}s`, backgroundImage: gradient }
                                      : { animationDelay: `${delay}s` }}>
                                {w}{wi < seg.words.length - 1 ? " " : ""}
                            </span>
                        )
                    })
                    const space = si < segments.length - 1 ? " " : ""
                    return (
                        <span key={si}>
                            {seg.href ? <SegmentLink href={seg.href}>{words}</SegmentLink> : words}
                            {space}
                        </span>
                    )
                })}
            </p>
        </div>
    )
}

export default function IntroSlogans({ slides = [], slideMs = 2900, onDone, variant = "hero" }) {
    const strip = variant === "strip"
    const [index, setIndex] = useState(0)
    const [leaving, setLeaving] = useState(false)

    useEffect(() => {
        if (!slides.length) return
        const out = setTimeout(() => setLeaving(true), slideMs - OUT_MS)
        const next = setTimeout(() => {
            if (index < slides.length - 1) { setIndex(i => i + 1); setLeaving(false) }
            else if (strip) { setIndex(0); setLeaving(false) }
            else {
                // Anasayfa turu (HomepageTour.jsx) sloganlar bitene kadar bekliyor.
                window.dispatchEvent(new Event("toffera:intro-done"))
                onDone?.()
            }
        }, slideMs)
        return () => { clearTimeout(out); clearTimeout(next) }
    }, [index, onDone, strip, slides.length, slideMs])

    if (!slides.length) return null
    const slide = slides[Math.min(index, slides.length - 1)]

    return (
        <div data-intro-slogans={strip ? undefined : ""}
             className={strip
                 ? "relative w-full h-full flex items-center justify-center pointer-events-none select-none"
                 : "absolute inset-x-0 bottom-full h-[100px] flex items-center justify-center pointer-events-none select-none"}>
            <style>{`
                @keyframes tmIntroWord {
                    from { opacity: 0; transform: translateY(14px); filter: blur(6px); }
                    to   { opacity: 1; transform: none; filter: none; }
                }
                /* Gradyan 3 kat geniş: ilk üçte biri son görünüm, ortadaki açık
                   bant bir kez soldan sağa geçen parıltı. Renk, slaytın vurgu
                   renginden inline background-image olarak geliyor. */
                .tm-intro-gold {
                    background-size: 300% 100%;
                    background-position: 0% 0;
                    -webkit-background-clip: text; background-clip: text;
                    color: transparent;
                }
                @keyframes tmIntroShine {
                    from { background-position: 100% 0; }
                    to   { background-position: 0% 0; }
                }
                @keyframes tmIntroEyebrow {
                    from { opacity: 0; letter-spacing: 0.4em; }
                    to   { opacity: 1; }
                }
                .tm-intro-word   { animation: tmIntroWord .52s cubic-bezier(.2,.7,.2,1) both; }
                .tm-intro-word.tm-intro-gold { animation: tmIntroWord .52s cubic-bezier(.2,.7,.2,1) both, tmIntroShine 1s ease-out both; }
                .tm-intro-eyebrow { animation: tmIntroEyebrow .6s ease-out both; }
                @media (prefers-reduced-motion: reduce) {
                    .tm-intro-word, .tm-intro-word.tm-intro-gold { animation: tmIntroFade .4s ease-out both; }
                    .tm-intro-eyebrow { animation: none; }
                    @keyframes tmIntroFade { from { opacity: 0 } to { opacity: 1 } }
                }
            `}</style>
            <Slide key={index} slide={slide} leaving={leaving} strip={strip} />
        </div>
    )
}
