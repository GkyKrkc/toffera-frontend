// ─────────────────────────────────────────────────────────────
// CategoryAccordionSidebar.jsx
// Anasayfa sol sütunu, QuickCreateButtons'ın (Talep Oluştur FAB'ı) HEMEN
// ALTINDA (bkz. HomePage.jsx) — 2026-09-01, Gökay'ın kendi yazdığı/verdiği
// React kodu BİREBİR uyarlandı: "style yapısı aynen korunsun içerik aynen
// korunsun şimdilik gerçek kategorileri bağlama".
//
// ⚠️ ÖNEMLİ — BU BİLEŞEN ŞU AN SAHTE/SABİT VERİ (menuData) KULLANIYOR.
// Gökay'ın AÇIK isteğiyle GERÇEK kategori API'sine (GET /categories, bkz.
// getCategories() @/lib/apiCache — CategoryTree.jsx/QuickCreateButtons.jsx
// bunu zaten kullanıyor) HENÜZ BAĞLANMADI. Sayı rozetleri ((10), (24) vb.)
// ve alt kategori listesi (Emlak/Vasıta) TAMAMEN KURGUSAL — gerçek
// demand_count/kategori ağacıyla eşleşmiyor. Bu, sonraki bir adımda
// (Gökay onayıyla) gerçek veriye bağlanmayı bekleyen BİLEREK bırakılmış
// bir görsel taslak/önizleme.
//
// 2026-09-03, Gökay: "Ana sayfadaki kategori menüsünü kes ve birebir aynı
// şekilde talepler/il/Kahramanmaraş ... sayfasına koy" denenip (bu
// bileşen o turda CityDemandsPage.jsx'e taşınmış, prop'larla çalışan
// gerçek veri sürümüne çevrilmişti) hemen ardından "geri al sevmedim"
// dendi — bileşen TEKRAR Anasayfa'daki ESKİ (sahte veri, prop'suz)
// haline döndürüldü, CityDemandsPage.jsx de kendi eski bileşenine
// (CategorySidebarMenu.jsx) döndü.
//
// Revizyon 2 (2026-09-01, Gökay: "kategori menüsünün genişliğini biraz
//   azalt left panelin genişliğine tam otursun full width olsun yani") —
//   `<aside>`'ın sabit masaüstü genişliği (md:w-[290px], sol PageGrid
//   sütununun gerçek genişliğiyle BİREBİR aynı değildi) kaldırıldı,
//   sadece `w-full` bırakıldı — artık kapsayıcısı (HomePage.jsx'teki sol
//   sütun) ne genişlikteyse ona TAM oturuyor.
//
// Revizyon 3 (2026-09-01, Gökay: "akardiyon menüdeki ikon renklerini ve
//   form input renklerini siteye uygun hale getir indigo kullanılmıştı,
//   her ana kategorinin rengini farklı yapabilirsin, örneğin Emlak Sarı,
//   Vasıta farklı gibi, etrafındaki borderi doddet yap"):
//   - Kod BİRE BİR (Gökay'ın verdiği haliyle) turuncu (orange-500)
//     kullanıyordu — sitenin GERÇEK paletiyle hiç ilgisi yoktu. Artık
//     CATEGORY_COLORS haritasıyla HER ANA KATEGORİNİN kendi rengi var:
//     Emlak → sarı/amber (site genelinde harita hover rengiyle AYNI ton,
//     bkz. CityDemandMap.jsx MAP_HOVER_COLOR #facc15 = amber-400),
//     Vasıta → indigo (QuickCreateButtons FAB gradyanının başlangıç
//     rengiyle AYNI, bkz. o dosya). Bu renk, o kategorinin İÇİNDEKİ TÜM
//     seviyelerde (1/2/3) ikon + hover + noktalı işaretleyici için
//     tutarlı şekilde kullanılıyor.
//   - Arama kutusunun focus rengi de turuncudan, sitede "aktif" durum
//     için zaten kullanılan mor'a (purple-600 — bkz. HomePage.jsx kategori
//     sekmelerindeki `border-purple-600` aktif alt çizgi) çevrildi.
//   - Dış kart kenarlığı (`border-gray-200`) noktalı (`border-dotted`)
//     yapılmıştı — sitede zaten kurulu bir konvansiyonla (bkz.
//     CityDemandMap.jsx dairesel istatistik satırındaki `border-dotted
//     border-gray-300` ayraçlar) tutarlı olsun diye.
//
// Revizyon 4 (2026-09-01, Gökay: "doddet çizgilerini de kaldıralım" →
//   netleştirme: "yani tamamen borderı kaldır demek istedim") —
//   Revizyon 3'te eklenen `border-dotted` sadece düze çevrilmemiş,
//   `border`/`border-gray-200` TAMAMEN KALDIRILDI — kart artık sadece
//   `shadow-sm` ile ayrışıyor, hiç kenarlığı yok.
//
// Revizyon 5 (2026-09-01, Gökay: "sol taraftaki kategori menülerinin
//   üstündeki search inputunu kaldır, emlak kategori ikon renklerini
//   haritadaki onmausover sarı renginin aynı kodunu ver"):
//   - Üstteki arama kutusu bloğu (input + Search ikonu) TAMAMEN
//     KALDIRILDI — artık kart doğrudan kategori listesiyle başlıyor.
//   - Emlak rengi, Tailwind'in genel `amber-500` tonundan (#f59e0b),
//     haritanın hover renginin (bkz. CityDemandMap.jsx MAP_HOVER_COLOR)
//     BİREBİR AYNI hex kodu olan `#facc15`'e çevrildi (artık gerçekten
//     "aynı sarı", yaklaşık bir ton değil).
//
// Revizyon 6 (2026-09-01, Gökay: "akardion kategori menünün arka alanı
//   rengini harita tarafındaki gri arka alan rengi ile aynı yap, köşe
//   border radius özelliklerinide aynı yap") — dış `<aside>` kartı
//   CityDemandMap.jsx'teki harita kartıyla (`rounded-2xl bg-gray-100`)
//   eşleştirilmeye çalışıldı, sonra Revizyon 7'de menü satırlarının
//   `bg-white`'ı transparan yapıldı ki gri görünsün.
//
// Revizyon 8 (2026-09-01, Gökay: "sevmedim geri al") — Revizyon 6/7
// TAMAMEN GERİ ALINDI: `<aside>` tekrar `bg-white rounded-lg shadow-sm`,
// menü satırları tekrar opak `bg-white`. Diğer önceki revizyonlar
// (arama kutusu kaldırma, Emlak #facc15 rengi, dış border kaldırma)
// KORUNDU — sadece bu gri-arka-plan denemesi beğenilmedi.
//
// Revizyon 9 (2026-09-02, Gökay: resmi bir "B. Sol Akordeon Menü" tasarım
//   şartnamesi paylaşıp uyarlanmasını istedi — 290px sabit genişlik, dış
//   border geri geldi, arama kutusu turuncu focus rengiyle geri geldi, TEK
//   tip turuncu (orange-500) vurgu rengi tüm kategorilerde kullanıldı) →
//   Gökay: "geri al beğenmedim" — Revizyon 9 TAMAMEN GERİ ALINDI, dosya
//   Revizyon 8'deki haline döndü (full width, border yok, arama kutusu
//   yok, kategoriye özel renkler — Emlak #facc15/Vasıta indigo).
//
// Revizyon 10 (2026-09-02, Gökay: "kategori menüsünün puntosunu biraz
//   küçültelim") — her 3 seviyedeki yazı/sayı puntoları 1-1.5px küçültüldü:
//   1. seviye başlık 15px→13px, sayı 12px→11px; 2. seviye başlık 14px→
//   12.5px, sayı 13px→11.5px; 3. seviye başlık 13.5px→12px, sayı 12px→
//   10.5px. İkon boyutları/renkleri/aralıklar DOKUNULMADI.
//
// Revizyon 11 (2026-09-02, Gökay: ekran görüntüsüyle, "Gayrimenkul
//   Talepleri" üzerine mouse geldiğinde çıkan onmouseover/hover
//   efektinde yukarıda boşluk kaldığını bildirdi) — 1. seviye ana
//   kategori satırının (bu bileşende SADECE üst satır, "menu-group"un
//   TAMAMI değil) dikey iç boşluğu (`py-3.5` = 14px üst+alt) Revizyon
//   10'da yazı 15px→13px küçültülünce ORANSIZ kalmıştı: metin küçülünce
//   aynı 14px boşluk artık hover griyle (bg-slate-50) boyandığında GÖZLE
//   FARK EDİLİR bir "boşluk" gibi görünüyordu. `py-3.5` → `py-2.5` (10px)
//   yapılarak hover kutusu metin/ikonu daha sıkı sarıyor. Satırın kendisi
//   `items-center` ile zaten dikeyde ortalı olduğu için boşluk üst VE alt
//   tarafta EŞİT azaldı (sadece üstte değil). 2./3. seviye satırların
//   kendi boşlukları (py-2.5/py-2) bu revizyonda DOKUNULMADI — Gökay
//   sadece üst (Gayrimenkul/Vasıta) satırını işaret etti.
//
// Revizyon 12 (2026-09-03, Gökay üç ayrı istek birden):
//   1) "fa-solid fa-car iconlarından da kullanalım, vasıta ikonlarında
//      bunu da kullanabiliriz" — QuickCreateButtons.jsx'teki AYNI
//      konvansiyon (SADECE Vasıta/araç ikonları için lucide yerine Font
//      Awesome `fa-solid fa-car`, bkz. o dosyanın kategori pill notu)
//      buraya da uygulandı: 1. seviye "Vasıta Talepleri" VE 2. seviye
//      "Otomobil" satırlarının ikonu artık (ikon lucide `Car` bileşenine
//      eşitse, yani `item.icon === Car` / `subItem.icon === Car`) FA
//      glyph'i — renk (`colors.icon`, zaten bir `text-*` class'ı) VE
//      boyut (SVG'nin `w/h` yerine FA'da `text-[Npx]`) korunuyor, SADECE
//      ikon KAYNAĞI değişiyor. Diğer TÜM kategoriler (Emlak vb.) AYNEN
//      lucide ile devam ediyor.
//   2) "onmousehover efekti ile buton üzerine geldiğimizde margin top
//      yada padding top oluşuyor, tam sıfır olsun" — Revizyon 11'de
//      `py-3.5`→`py-2.5` (simetrik) yapılmıştı; Gökay HÂLÂ bir üst
//      boşluk gördüğünü bildirince, 1. seviye satırın üst boşluğu artık
//      SİMETRİK DEĞİL — `pt-0` (üst boşluk KESİN SIFIR) + `pb-2.5` (alt
//      boşluk aynı kaldı, tıklama alanı daralmasın diye).
//   3) "kategori içindeki dikey çizgiyi biraz daha ince yap" — 2. ve 3.
//      seviye alt listelerin sol kenarındaki bağlantı çizgisi
//      (`border-l-2 border-gray-100`, 2px) → `border-l` (Tailwind
//      varsayılanı, 1px) — ikisi de (Konut altındaki Satılık/Kiralık'ı
//      saran İÇ çizgi dahil) inceltildi.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import {
  Home, Building2, Trees, Building, Key, Palmtree,
  Car, Tractor, FileText, Truck, Zap, ChevronDown
} from 'lucide-react';

// Her ana kategorinin (menuData'daki üst seviye `id`) kendi rengi — bkz.
// dosya başı Revizyon 3 notu. Tailwind JIT dinamik class string'lerini
// tarayamadığı için (bkz. FieldOrderCanvas.jsx'teki AYNI konvansiyon),
// class isimleri burada TAM/SABİT yazılıyor, template string İLE
// birleştirilmiyor. Yeni bir ana kategori eklenirse (gerçek veriye
// bağlanınca) buraya bir satır eklemek yeterli — eşleşmeyen id'ler
// DEFAULT'a düşer.
// Emlak: #facc15 — CityDemandMap.jsx'teki MAP_HOVER_COLOR ile BİREBİR
// AYNI hex kod (bkz. dosya başı Revizyon 5 notu), Tailwind'in kendi
// amber-500 tonu (#f59e0b) DEĞİL.
const CATEGORY_COLORS = {
  emlak: { icon: 'text-[#facc15]', hoverBg: 'hover:bg-[#facc15]/10', dot: 'before:bg-[#facc15]' },
  vasita: { icon: 'text-indigo-500', hoverBg: 'hover:bg-indigo-50/60', dot: 'before:bg-indigo-500' },
  default: { icon: 'text-purple-500', hoverBg: 'hover:bg-purple-50/60', dot: 'before:bg-purple-500' },
}

const menuData = [
  {
    id: 'emlak',
    title: 'Gayrimenkul Talepleri',
    icon: Home,
    count: 8,
    subItems: [
      {
        id: 'konut',
        title: 'Konut',
        icon: Home,
        count: 4,
        subItems: [
          { id: 'satilik', title: 'Satılık', count: 10 },
          { id: 'kiralik', title: 'Kiralık', count: 5 }
        ]
      },
      { id: 'is-yeri', title: 'İş Yeri', icon: Building2, count: 2 },
      { id: 'arsa', title: 'Arsa', icon: Trees, count: 2 },
      { id: 'bina', title: 'Bina', icon: Building, count: 0 },
      { id: 'devre-mulk', title: 'Devre Mülk', icon: Key, count: 0 },
      { id: 'turistik', title: 'Turistik Tesis', icon: Palmtree, count: 0 },
    ],
  },
  {
    id: 'vasita',
    title: 'Vasıta Talepleri',
    icon: Car,
    count: 25,
    subItems: [
      { id: 'otomobil', title: 'Otomobil', icon: Car, count: 24 },
      { id: 'arazi', title: 'Arazi, SUV & Pickup', icon: Tractor, count: 0 },
      { id: 'elektrikli', title: 'Elektrikli Araçlar', icon: Zap, count: 0 },
      { id: 'motosiklet', title: 'Motosiklet', icon: FileText, count: 0 },
      { id: 'minivan', title: 'Minivan & Panelvan', icon: Truck, count: 1 },
      { id: 'ticari', title: 'Ticari Araçlar', icon: Truck, count: 0 },
    ],
  },
];

const MenuItem = ({ item, expandedItems, onToggle, onSelect }) => {
  const isExpanded = expandedItems[item.id];
  const Icon = item.icon;
  // Bu ana kategorinin (Emlak/Vasıta) kendi rengi — bkz. dosya başı
  // Revizyon 3 notu. Alt seviyeler (2/3) de AYNI rengi kullanıyor, o
  // yüzden burada bir kez çözülüp aşağıya taşınıyor.
  const colors = CATEGORY_COLORS[item.id] || CATEGORY_COLORS.default
  return (
    <div className="menu-group border-b border-gray-100 last:border-none">
      {/* 1. Seviye Ana Kategori */}
      <div
        className="w-full flex items-center justify-between py-2.5 pb-2.5 px-4 hover:bg-slate-50 transition-colors cursor-pointer bg-white"
        onClick={() => onToggle(item.id)}
      >
        <div className="flex items-center gap-3.5">
          {Icon === Car ? (
            <i className={`fa-solid fa-car ${colors.icon} text-[18px]`} aria-hidden="true" />
          ) : (
            <Icon className={`${colors.icon} w-[18px] h-[18px]`} strokeWidth={2.5} />
          )}
          <span className="font-bold text-slate-800 text-[13px]">{item.title}</span>
        </div>
        <span className="text-[11px] font-medium text-gray-400">({item.count})</span>
      </div>
      {/* Alt Kategoriler (Akordeon İçeriği) */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-in-out bg-white ${
          isExpanded ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="ml-[25px] border-l border-gray-100 py-1 pb-3">
          {item.subItems.map((subItem) => {
            const SubIcon = subItem.icon;
            const hasSubItems = subItem.subItems && subItem.subItems.length > 0;
            const isSubExpanded = expandedItems[subItem.id];
            return (
              <div key={subItem.id}>
                {/* 2. Seviye Kategori */}
                <a
                  href={`#${subItem.id}`}
                  className={`flex items-center justify-between py-2.5 pl-4 pr-4 ${colors.hoverBg} group transition-colors duration-200 decoration-transparent cursor-pointer`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (hasSubItems) {
                      onToggle(subItem.id);
                    } else if (onSelect) {
                      onSelect(subItem.id);
                    }
                  }}
                >
                  <div className="flex items-center gap-3">
                    {SubIcon === Car ? (
                      <i className={`fa-solid fa-car ${colors.icon} text-[14px]`} aria-hidden="true" />
                    ) : (
                      <SubIcon className={`${colors.icon} w-[14px] h-[14px]`} strokeWidth={2.5} />
                    )}
                    <span className="text-[12.5px] font-medium text-slate-600 group-hover:text-slate-900 transition-colors">
                      {subItem.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-400">
                    {subItem.count !== undefined && (
                      <span className="text-[11.5px] font-medium">({subItem.count})</span>
                    )}
                    {hasSubItems && (
                      <ChevronDown
                        className={`w-3 h-3 transition-transform duration-300 ${isSubExpanded ? 'rotate-180' : ''}`}
                      />
                    )}
                  </div>
                </a>
                {/* 3. Seviye Kategori */}
                {hasSubItems && (
                  <div
                    className={`overflow-hidden transition-all duration-300 ease-in-out ${
                      isSubExpanded ? 'max-h-[300px] opacity-100' : 'max-h-0 opacity-0'
                    }`}
                  >
                    <div className="ml-[27px] border-l border-gray-100 py-1 mb-1">
                      {subItem.subItems.map((deepItem) => (
                        <a
                          key={deepItem.id}
                          href={`#${deepItem.id}`}
                          className={`flex items-center justify-between py-2 pl-4 pr-4 ${colors.hoverBg} group transition-colors duration-200 decoration-transparent cursor-pointer`}
                          onClick={(e) => {
                            e.preventDefault();
                            if (onSelect) onSelect(deepItem.id);
                          }}
                        >
                          <span className={`text-[12px] text-gray-500 group-hover:text-slate-900 transition-colors relative before:content-[''] before:w-1.5 before:h-1.5 ${colors.dot} before:rounded-full before:absolute before:-left-[21px] before:top-[7px] before:opacity-0 group-hover:before:opacity-100 before:transition-opacity`}>
                            {deepItem.title}
                          </span>
                          {deepItem.count !== undefined && (
                            <span className="text-[10.5px] text-gray-400 font-medium">({deepItem.count})</span>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default function CategoryAccordionSidebar() {
  // Başlangıçta hangi menülerin açık olacağını belirliyoruz.
  // 2026-09-02, Gökay: "akardion menüde ikinci menüler kapalı gelsin" —
  // 1. seviye ana kategoriler (Emlak/Vasıta) yine açık geliyor (altındaki
  // 2. seviye listesi görünsün diye), ama "Konut" gibi kendi İÇİNDE 3.
  // seviyeye açılan bir 2. seviye öğe artık `konut: true` KALDIRILDIĞI
  // için KAPALI geliyor.
  const [expandedItems, setExpandedItems] = useState({
    emlak: true,
    vasita: true,
  });

  // Tıklanan kategoriyi takip etmek için state
  const [activeMenu, setActiveMenu] = useState('all');
  // Akordeon menüleri açıp kapatan fonksiyon
  const toggleItem = (id) => {
    setExpandedItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };
  return (
    <aside className="w-full bg-white rounded-lg shadow-sm flex-shrink-0 overflow-hidden sticky top-[20px] font-sans">

      {/* Kategoriler (Dinamik Menü Yükleme) */}
      <div className="py-0">
        {menuData.map((item) => (
          <MenuItem
            key={item.id}
            item={item}
            expandedItems={expandedItems}
            onToggle={toggleItem}
            onSelect={setActiveMenu}
          />
        ))}
      </div>
    </aside>
  );
}
