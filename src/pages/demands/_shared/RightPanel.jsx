// ─────────────────────────────────────────────────────────────
// RightPanel.jsx
// Sağ grid ortak kabuğu (3 kart):
//   1. Form Tamamlanma  → `checks` dizisinden dairesel grafik + eksikler.
//   2. Talep Özeti      → iç içeriği `summary` slot'u ile gelir.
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
import { CheckCircle2, Circle, Lightbulb } from "lucide-react"

const RING_SIZE = 96
const RING_STROKE = 9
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
                <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" strokeWidth={RING_STROKE} className="stroke-gray-200" />
                <circle
                    cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_RADIUS} fill="none" strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={offset}
                    className="stroke-purple-700 transition-[stroke-dashoffset] duration-700 ease-out"
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[20px] font-semibold text-gray-900 leading-none tabular-nums">%{pct}</span>
                <span className="text-[10px] text-gray-500 mt-1">tamamlandı</span>
            </div>
        </div>
    )
}

export default function RightPanel({ summaryTitle = "Talep Özeti", summary, checks = [], tips = [] }) {
    const done = checks.filter(c => c.ok).length
    const pct = checks.length ? Math.round(done / checks.length * 100) : 0
    const missing = checks.filter(c => !c.ok)

    return (
        <>
            {/* 1. Form Tamamlanma — dairesel grafik */}
            {checks.length > 0 && (
                // Aynı gün Gökay: "sağ taraftaki form tamamlama title başlığını
                // kaldır" — görünür başlık kalktı, ekran okuyucu için aria-label.
                <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Form tamamlanma">
                    <div className="p-4 flex items-center gap-4">
                        <ProgressRing pct={pct} />
                        <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-gray-900 tabular-nums">{done} / {checks.length} adım tamam</p>
                            <p className="text-[12px] text-gray-500 leading-relaxed mt-0.5">
                                {pct === 100 ? "Talebiniz gönderilmeye hazır." : "Eksikleri tamamladıkça isabetli teklif şansınız artar."}
                            </p>
                        </div>
                    </div>
                    {missing.length > 0 && (
                        <ul className="px-4 pb-4 space-y-2" aria-label="Eksik kalanlar">
                            {missing.map((item, i) => (
                                <li key={i} className="flex items-center gap-2.5 text-[12px] text-gray-600">
                                    <Circle size={14} className="text-gray-300 flex-shrink-0" aria-hidden="true" />
                                    <span className="min-w-0">{item.warn}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {missing.length === 0 && (
                        <p className="px-4 pb-4 flex items-center gap-2 text-[12px] font-medium text-purple-700">
                            <CheckCircle2 size={14} aria-hidden="true" /> Tüm zorunlu bilgiler girildi
                        </p>
                    )}
                </section>
            )}

            {/* 2. Dinamik Canlı Kart */}
            <section className="bg-white rounded-lg shadow-sm overflow-hidden">
                <div className="px-4 pt-4 pb-3 border-b border-gray-100">
                    <h2 className="text-[14px] font-semibold text-gray-900">{summaryTitle}</h2>
                    <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-600 inline-block animate-pulse" aria-hidden="true" />
                        Canlı ön izleme
                    </p>
                </div>
                <div className="p-4 space-y-1.5">
                    {summary}
                </div>
            </section>

            {/* 3. Eşleşme İpuçları */}
            {tips.length > 0 && (
                <section className="bg-gray-200 rounded-lg overflow-hidden">
                    <div className="p-4 space-y-2.5">
                        <h2 className="text-[13px] font-semibold text-gray-900 flex items-center gap-2">
                            <Lightbulb size={15} className="text-gray-600" aria-hidden="true" /> Eşleşme İpuçları
                        </h2>
                        {tips.map((tip, i) => (
                            <div key={i} className="flex items-start gap-2.5">
                                <span className="flex-shrink-0 mt-0.5 text-gray-600" aria-hidden="true">{tip.icon}</span>
                                <p className="text-[12px] text-gray-700 leading-relaxed">{tip.text}</p>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </>
    )
}
