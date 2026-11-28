// ─────────────────────────────────────────────────────────────
// RightPanel.jsx
// Sağ grid ortak kabuğu (3 kart):
//   1. Form Tamamlanma  → `checks` dizisinden dairesel grafik + eksikler.
//   2. Talep özeti      → iç içeriği `summary` slot'u ile gelir.
//   3. Eşleşme İpuçları → `tips` dizisi.
//
// checks: [{ ok: bool, label: "...", warn: "..." }]
// tips:   [{ icon, color, bg, text }] — 2026-09-29'dan beri color/bg
//   YOK SAYILIYOR (ikon rengi sabit nötr gri), sadece icon + text kullanılır.
//
// Revizyon (2026-09-29, Gökay: "talep sayfasının tasarımı ana sayfadaki
//   style yapısı ile uyumlu olsun ... hepsi anasayfa ile bütünlük içinde
//   olsun") — Anasayfa'nın sade/kurumsal diliyle eşleştirildi:
//   - Kartlar: rounded-sm + border yerine Anasayfa kategori menüsüyle AYNI
//     `bg-white rounded-lg shadow-sm` (border yok); mor gradyanlı özet kartı
//     düz beyaza döndü. Başlıklar 12px BÜYÜK HARF → 14px normal, semibold.
//   - İpuçları: siyah (bg-gray-900) kart yerine Anasayfa'daki "Vasıta/
//     Gayrimenkul Arıyorum" kartı ve harita paneliyle AYNI `bg-gray-200`.
//
// Revizyon 2 (aynı gün, Gökay: "form doldurma line çizgisini kaldır, bunun
//   yerine sağ tarafa dairesel bir tamamlanma grafiği ekle") — yatay çubuk
//   + tüm kontrollerin listesi yerine EN ÜSTTE dairesel (donut) grafik:
//   ortada yüzde, yanında "x/y tamam" ve SADECE eksik kalan maddeler (hepsi
//   tamamsa "gönderilmeye hazır" notu). Tek vurgu rengi purple-700.
// ─────────────────────────────────────────────────────────────
import { CheckCircle2, Lightbulb, ListChecks, Check } from "lucide-react"

const RING_SIZE = 64
const RING_STROKE = 6
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

function ProgressRing({ pct }) {
    const offset = RING_CIRCUMFERENCE * (1 - pct / 100)
    return (
        <div
            className="relative flex-shrink-0"
            style={{ width: RING_SIZE, height: RING_SIZE }}
            role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Form tamamlanma oranı"
        >
            <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} className="-rotate-90" aria-hidden="true">
                <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" strokeWidth={RING_STROKE} className="stroke-gray-100" />
                <circle
                    cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={offset}
                    className={`${pct === 100 ? "stroke-header" : "stroke-brand-hover"} transition-[stroke-dashoffset] duration-700 ease-out`}
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-emph font-extrabold text-gray-900 leading-none tabular-nums">%{pct}</span>
            </div>
        </div>
    )
}

export default function RightPanel({ summaryTitle = "Talep özeti", summary, checks = [], tips = [], completeTitle = "Talebinizi tamamlayın", readyTitle = "Talebiniz hazır", readyText = "Tüm bilgiler girildi, gönderebilirsiniz.", pendingText = "Eksikleri tamamladıkça daha çok ve isabetli teklif alırsınız.", tipsTitle = "Eşleşme ipuçları" }) {
    const done = checks.filter(c => c.ok).length
    const pct = checks.length ? Math.round(done / checks.length * 100) : 0

    return (
        <>
            {/* 1. Form Tamamlanma — 2026-11-13, Gökay: "W22 widget gibi yap" (Widget
                Kütüphanesi · Profil tamamlama): sarı ikonlu başlık, yüzde halkası ve
                yanında maddeler (tamamlanan yeşil + üstü çizili, eksik kalın). */}
            {checks.length > 0 && (
                <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Form tamamlanma">
                    <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
                        <h2 className="flex items-center gap-2 text-emph font-semibold text-gray-900">
                            <span className="w-7 h-7 rounded-md bg-brand text-ink flex items-center justify-center shrink-0">
                                <ListChecks size={14} strokeWidth={2.25} aria-hidden="true" />
                            </span>
                            {pct === 100 ? readyTitle : completeTitle}
                        </h2>
                        <span className="text-label text-gray-500 tabular-nums">{done}/{checks.length}</span>
                    </div>
                    <div className="px-3.5 pb-3.5">
                        <div className="flex items-start gap-3">
                            <ProgressRing pct={pct} />
                            <ul className="flex-1 min-w-0 space-y-1 pt-0.5" aria-label="Adımlar">
                                {checks.map((c, i) => (
                                    <li key={i} className={`flex items-start gap-1.5 text-label leading-snug ${c.ok ? "text-gray-600 line-through" : "text-gray-800 font-semibold"}`}>
                                        <span className={`mt-px w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${c.ok ? "bg-green-600 text-white" : "border-2 border-gray-300"}`} aria-hidden="true">
                                            {c.ok && <Check size={8} strokeWidth={4} />}
                                        </span>
                                        <span className="min-w-0">{c.ok ? (c.label || c.warn) : (c.warn || c.label)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <p className={`mt-2.5 text-label ${pct === 100 ? "flex items-center gap-1.5 font-semibold text-green-700" : "text-gray-500"}`}>
                            {pct === 100 ? <><CheckCircle2 size={13} aria-hidden="true" /> {readyText}</> : pendingText}
                        </p>
                    </div>
                </section>
            )}

            {/* 2. Dinamik Canlı Kart */}
            <section className="bg-white rounded-lg shadow-sm overflow-hidden">
                <div className="px-4 pt-4 pb-3 border-b border-gray-100">
                    <h2 className="text-emph font-semibold text-gray-900">{summaryTitle}</h2>
                    <p className="text-label text-gray-500 mt-0.5 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand inline-block animate-pulse" aria-hidden="true" />
                        Canlı ön izleme
                    </p>
                </div>
                <div className="p-4 space-y-1.5">
                    {summary}
                </div>
            </section>

            {/* 3. Eşleşme İpuçları */}
            {tips.length > 0 && (
                <section className="bg-white rounded-lg shadow-sm overflow-hidden">
                    <div className="p-4 space-y-2.5">
                        <h2 className="text-body font-semibold text-gray-900 flex items-center gap-2">
                            <Lightbulb size={15} className="text-amber-500" aria-hidden="true" /> {tipsTitle}
                        </h2>
                        {tips.map((tip, i) => (
                            <div key={i} className="flex items-start gap-2.5">
                                <span className="flex-shrink-0 mt-0.5 text-purple-700" aria-hidden="true">{tip.icon}</span>
                                <p className="text-meta text-gray-600 leading-relaxed">{tip.text}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </>
    )
}
