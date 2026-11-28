// ─────────────────────────────────────────────────────────────
// PageGrid.jsx
// Sol / merkez / sağ 3-parçalı, 12'lik CSS grid iskeleti — DemandLayout.jsx
// içinden ÇIKARILDI (bkz. o dosya, artık bu bileşeni sarmalıyor) ki talep/
// portföy formları DIŞINDAKİ sayfalar da (Anasayfa, Vitrin, Vasıta/Emlak
// Portföy Listeleri) AYNI grid iskeletini, AYNI sol/orta/sağ widget zone
// mantığıyla kullanabilsin (bkz. Widget::forPage, FormWidgets.jsx). Bu
// bileşen SADECE yerleşimden sorumlu; içerik/veri bilmez.
//
// Varsayılan oranlar (sol 3 / merkez 8 / sağ 4, iç grid 12 kolonlu) mevcut
// DemandLayout kullanımıyla BİREBİR AYNI — böylece bu çıkarma işlemi görsel
// olarak SIFIR fark yaratmıyor. `wrapCenter` false verilirse merkez
// içeriği beyaz kart kutusuna sarılmadan (ör. Anasayfa'daki gibi zaten
// kendi kartları olan bir içerik için) render edilir.
//
// NOT: Bu bileşen HENÜZ hiçbir yeni sayfaya (Anasayfa/Vitrin) bağlanmadı —
// sadece kullanıma hazır, ortak bir yapı taşı olarak çıkarıldı. Sayfalara
// gerçek bağlanma (Faz 2) ayrı bir iş.
//
// ÖNEMLİ — Tailwind DİNAMİK class ADI ÜRETEMEZ (JIT derleyici, kaynak
// dosyalarda LİTERAL string arar; `` `lg:col-span-${n}` `` gibi bir template
// literal derleme zamanında asla bir class üretmez, sonuç: görünmez/
// stilsiz bir grid). Bu yüzden span değerleri SERBEST bir sayı değil,
// aşağıdaki sabit haritalardan seçiliyor — her olası değerin class'ı bu
// dosyada LİTERAL olarak yazılı olduğu için Tailwind'in taraması yakalıyor.
// Yeni bir oran gerekirse (ör. 5/7) buraya yeni bir satır eklenmeli.
const LG_COL = {
    3: "lg:col-span-3", 4: "lg:col-span-4", 6: "lg:col-span-6",
    8: "lg:col-span-8", 9: "lg:col-span-9", 12: "lg:col-span-12",
}
const XL_COL = {
    3: "xl:col-span-3", 4: "xl:col-span-4", 6: "xl:col-span-6",
    8: "xl:col-span-8", 9: "xl:col-span-9", 12: "xl:col-span-12",
}

export default function PageGrid({
    left, center, right,
    leftSpan = 3, centerSpan = 8, rightSpan = 4,
    wrapCenter = true,
}) {
    const rightOuterSpan = 12 - leftSpan

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {left && (
                <div className={`${LG_COL[leftSpan] || LG_COL[3]} order-3 lg:order-1`}>
                    <div className="space-y-4 sticky top-4">
                        {left}
                    </div>
                </div>
            )}

            <div className={left ? `${LG_COL[rightOuterSpan] || LG_COL[9]} order-1 lg:order-2` : LG_COL[12]}>
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                    {wrapCenter ? (
                        // 2026-09-29: Anasayfa kartlarıyla (kategori menüsü vb.) aynı —
                        // border yok, rounded-sm → rounded-lg.
                        // 2026-11-28: <main> → <section> (sayfanın asıl <main>'i dışta; iç içe main erişilebilirlik hatası)
                        <section className={`${XL_COL[centerSpan] || XL_COL[8]} bg-white rounded-lg overflow-hidden shadow-sm`}>
                            {center}
                        </section>
                    ) : (
                        <div className={XL_COL[centerSpan] || XL_COL[8]}>{center}</div>
                    )}

                    {right && (
                        <div className={XL_COL[rightSpan] || XL_COL[4]}>
                            <div className="space-y-4 sticky top-4">
                                {right}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
