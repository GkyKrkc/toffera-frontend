import { Car, ChevronDown } from "lucide-react"
import CarIcon from "@/components/ui/CarIcon.jsx"

// ─────────────────────────────────────────────────────────────
// CategorySidebarMenu.jsx
// 2026-08-23, Gökay'ın yüklediği İKİNCİ sidebar_menu.tsx (v2) referansının
// BİREBİR (stil/renk/ikon/mimari) karşılığı — ilk versiyondan (fillOpacity'li
// ikonlar, hex renkler, #f0f9f4 hover, yatay çizgisiz alt liste) farkı:
// ikonlar artık strokeWidth={2.5} DÜZ (fill yok), kök renkleri Tailwind
// class'ı (text-yellow-500/text-red-500) olarak veriliyor, alt kategori
// listesi soldan dikey bir çizgiyle (border-l-2, ml-[26px]) ayrılıyor,
// hover rengi tüm listede tek tip gray-50.
//
// CityDemandsPage.jsx'te kullanılan CategoryMenuItem BURAYA taşındı ve
// paylaşılan bir bileşen yapıldı — ileride VitrinPage/MarketPage aynı
// menüyü isterse (referans dosyanın kendisi de "bunu component olarak da
// yapabilirsin" diyordu) burayı import etmesi yeterli, kopyala-yapıştır
// gerekmiyor.
//
// item şekli: { id, title, icon, color (Tailwind text-* class'ı), count,
//   isExpanded, onToggle, active, onSelect,
//   subItems: [{ id, title, icon, count, active, onSelect,
//     leafItems: [{ id, title, count, active, onSelect }] }] }
// leafItems: 2026-08-24 eklendi — bir alt kategorinin (subItem) KENDİ
// çocukları (3. seviye yaprak kategoriler); sadece o subItem "active"
// olduğunda, altında kaydırmalı bir kutuda gösterilir (bkz. aşağıdaki
// CategoryMenuItem içindeki hasLeaves bloğu).
// ─────────────────────────────────────────────────────────────
// Revizyon (2026-09-03, Gökay: "buradaki sol taraftaki menü yerine, Ana
//   sayfadaki kategori menüsünü bırak" — netleştirmede "sadece GÖRÜNÜŞ,
//   filtreleme davranışı korunsun" seçeneği onaylandı) — bu bileşenin
//   TÜM görsel dili (pill/rounded-md hover, mor bg-purple-50 tek tip
//   vurgu, dotted çizgiler, hardcoded #1cb14e yeşil alt ikon rengi vb.)
//   TAMAMEN KALDIRILIP Anasayfa'daki CategoryAccordionSidebar.jsx'in
//   BİREBİR AYNI sınıfları buraya taşındı (düz/pill-siz satırlar, kök
//   kategoriye özel renk+hover tonu — item.color/hoverBg/dot, CityDemandsPage.
//   jsx'teki ROOT_STYLE_MAP'ten geliyor — ince `border-l` çizgi, nokta
//   işaretleyicili 3. seviye). TEK FARK: bu sayfanın menüsü GERÇEK bir
//   filtre seçici olduğu için (CategoryAccordionSidebar'da hiç olmayan)
//   bir "active" (seçili) durumu VAR — aktifken kendi kök renginin
//   (hoverBg/dot'un türetildiği renk) hafif bir tonu KALICI olarak
//   uygulanıyor, tek tip mor yerine — böylece "Vasıta" seçiliyken indigo,
//   "Gayrimenkul" seçiliyken sarı tonunda kalıyor, marka tutarlılığı
//   bozulmuyor. Araç ile ilgili ikonlar (`item.isCar`/`SUB_ICON_MAP`'teki
//   `Car` referansı) artık lucide yerine `fa-solid fa-car` glyph'i
//   kullanıyor — CategoryAccordionSidebar.jsx/QuickCreateButtons.jsx'teki
//   AYNI konvansiyon.
//
// Revizyon (2026-09-29, Gökay: "anasayfadaki kategori menüsünün style
//   yapısını /talepler/il/... sayfasına aynen uyarla") — kalan farklar
//   giderildi: 1. seviye satır `pt-0 pb-2.5` → Anasayfa'daki gibi `py-2.5`;
//   liste sarmalayıcısı `py-1` → `py-0`; 3. seviyeye açılan 2. seviye
//   satırlara Anasayfa'daki ChevronDown oku eklendi; kart çerçevesi
//   (burada ve CityDemandsPage.jsx'teki ortak kartta) `border` kaldırılıp
//   `rounded-md` → `rounded-lg` yapıldı. Filtreleme davranışı (active
//   durumu, leafItems'ın subItem seçilince açılması) DEĞİŞMEDİ.
function CategoryMenuItem({ item, onToggle, active, onSelect }) {
    const Icon = item.icon
    return (
        <div className="menu-group border-b border-gray-100 last:border-none">
            {/* 1. Seviye Ana Kategori — CategoryAccordionSidebar.jsx'teki 1.
                seviye satırla BİREBİR aynı sınıflar (`pt-0`: üst boşluk KESİN
                SIFIR, bkz. o dosyanın Revizyon 11/12 notu). Aktifken kök
                rengin kendi hover tonu KALICI kalıyor. */}
            <button
                onClick={() => { onSelect(); onToggle(item.id) }}
                className={`w-full flex items-center justify-between py-2.5 px-4 hover:bg-slate-50 transition-colors cursor-pointer ${active ? item.hoverBg?.replace("hover:", "") : "bg-white"}`}
            >
                <div className="flex items-center gap-3.5">
                    {item.isCar ? (
                        <CarIcon className={`${item.color} text-[18px]`} />
                    ) : (
                        Icon && <Icon className={`${item.color} w-[18px] h-[18px]`} strokeWidth={2.5} />
                    )}
                    <span className="font-bold text-slate-800 text-body">{item.title}</span>
                </div>
                {item.count > 0 && <span className="text-label font-medium text-gray-500">({item.count})</span>}
            </button>

            {/* Alt Kategoriler (Akordeon İçeriği) — CategoryAccordionSidebar.jsx
                ile AYNI max-h/opacity geçişi. */}
            <div
                className={`overflow-hidden transition-all duration-300 ease-in-out bg-white ${
                    item.isExpanded ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
                }`}
            >
                {/* İnce dikey çizgi — CategoryAccordionSidebar.jsx'teki AYNI
                    `border-l` (1px, dotted DEĞİL) — bkz. o dosyanın Revizyon
                    12 notu ("dikey çizgiyi biraz daha ince yap"). */}
                <div className="ml-[25px] border-l border-gray-100 py-1 pb-3">
                    {item.subItems.map(subItem => {
                        const SubIcon = subItem.icon
                        const hasLeaves = subItem.leafItems && subItem.leafItems.length > 0
                        const subIsCar = SubIcon === Car
                        return (
                            <div key={subItem.id}>
                                {/* 2. Seviye Kategori */}
                                <button
                                    onClick={() => subItem.onSelect()}
                                    className={`w-full flex items-center justify-between py-2.5 pl-4 pr-4 ${item.hoverBg} group transition-colors duration-200 cursor-pointer ${subItem.active ? item.hoverBg?.replace("hover:", "") : ""}`}
                                >
                                    <div className="flex items-center gap-3">
                                        {subIsCar ? (
                                            <CarIcon className={`${item.color} text-emph`} />
                                        ) : (
                                            SubIcon && <SubIcon className={`${item.color} w-[14px] h-[14px]`} strokeWidth={2.5} />
                                        )}
                                        <span className={`text-body font-medium transition-colors ${subItem.active ? "text-slate-900 font-bold" : "text-slate-600 group-hover:text-slate-900"}`}>
                                            {subItem.title}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-gray-400">
                                        {subItem.count > 0 && <span className="text-meta font-medium">({subItem.count})</span>}
                                        {hasLeaves && (
                                            <ChevronDown
                                                className={`w-3 h-3 transition-transform duration-300 ${subItem.active ? "rotate-180" : ""}`}
                                            />
                                        )}
                                    </div>
                                </button>

                                {/* 3. Seviye Kategori — CategoryAccordionSidebar.jsx'teki AYNI
                                    ince çizgi + nokta işaretleyici deseni. */}
                                {hasLeaves && (
                                    <div className={`overflow-hidden transition-all duration-300 ease-in-out ${subItem.active ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"}`}>
                                        <div className="ml-[27px] border-l border-gray-100 py-1 mb-1">
                                            {subItem.leafItems.map(leaf => (
                                                <button
                                                    key={leaf.id}
                                                    onClick={() => leaf.onSelect()}
                                                    className={`w-full flex items-center justify-between py-2 pl-4 pr-4 ${item.hoverBg} group transition-colors duration-200 cursor-pointer`}
                                                >
                                                    <span className={`text-meta transition-colors relative before:content-[''] before:w-1.5 before:h-1.5 ${item.dot} before:rounded-full before:absolute before:-left-[21px] before:top-[7px] before:transition-opacity ${leaf.active ? "text-slate-900 font-bold before:opacity-100" : "text-gray-500 group-hover:text-slate-900 before:opacity-0 group-hover:before:opacity-100"}`}>
                                                        {leaf.title}
                                                    </span>
                                                    {leaf.count > 0 && <span className="text-meta text-gray-500 font-medium">({leaf.count})</span>}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}

// 2026-08-24, Gökay: "sol tarafta tümü diye bir seçeneğe gerek yok, zaten
// en başta tümünün yüklenmesi gerek" — "Tümü" satırı KALDIRILDI (filtre
// sıfırlama artık her kartın kendi "Temizle"si + kategori tekrar tıklanınca
// kapanmasıyla hallediliyor, ayrı bir satıra gerek yok).
//
// bordered: aynı gün, "kategori + filtreler tek bir div çerçevesi içinde
// gözüksün, ayrı ayrı değil" isteği üzerine eklendi — DynamicFilterPanel'in
// zaten kullandığı `bordered` deseniyle AYNI (bkz. o dosya): false verilirse
// kendi <aside> çerçevesini/gölgesini ÇİZMEZ, üst bileşenin (CityDemandsPage)
// sağladığı ORTAK çerçevenin içine "çıplak" içerik olarak render olur.
export default function CategorySidebarMenu({ menuData, onToggle, bordered = true }) {
    const content = (
        <div className="py-0">
            {menuData.map(item => (
                <CategoryMenuItem
                    key={item.id}
                    item={item}
                    onToggle={onToggle}
                    active={item.active}
                    onSelect={item.onSelect}
                />
            ))}
        </div>
    )

    if (!bordered) return content

    return (
        <aside className="w-full bg-white rounded-lg shadow-sm self-start overflow-hidden">
            {content}
        </aside>
    )
}
