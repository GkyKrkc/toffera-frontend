// ─────────────────────────────────────────────────────────────
// BuyIntentMenu.jsx
// Anasayfa sol sütunu, CategoryAccordionSidebar.jsx'in (kategori akordeon
// menüsü) HEMEN ÜSTÜNDE (bkz. HomePage.jsx). 2026-09-03, Gökay: "Ana
// sayfadaki kategori menüsünü kes ... il sayfasına koy" bir ara denendi,
// "geri al sevmedim" dendi — CategoryAccordionSidebar TEKRAR bu sütunda.
//
// Revizyon 1 (2026-09-03, Gökay: "kategori menüsünün hemen üstüne aynı
//   şekilde Almak İstiyorum diye bir başlık ve tıklandığında altında
//   açılacak olan elemanlar, Gayrimenkul, Vasıta, Sıfır Vasıta menüsü
//   yapalım") — CategoryAccordionSidebar.jsx'teki AYNI akordeon deseni
//   (tıklanınca açılan/kapanan, 3 alt öğeli bir liste) BİREBİR kopyalandı.
//
// Revizyon 2 (2026-09-03, Gökay ekran görüntüsüyle: "Almak istiyorum
//   menüsünü sevmedim, bunun yerine buton menülerden bırakalım" —
//   paylaşılan ekran görüntüsü CityDemandMap.jsx'teki cam/kart butonları
//   GlassLinkButton — Vitrin'i Keşfet/Uzman Bul/Talep Pazaryeri —
//   gösteriyordu) — Revizyon 1'deki AÇILIR/KAPANIR akordeon (useState
//   `open`, `ChevronDown`, `max-h` geçişi, tek bir "Almak İstiyorum"
//   başlığı) TAMAMEN KALDIRILDI. Yerine, GlassLinkButton'ın BİREBİR AYNI
//   görsel sınıfları (ikon kutusu + başlık + alt yazı + sağ ok dairesi,
//   `bg-white border hover:border-* rounded-2xl`) kopyalanarak İKİ AYRI,
//   HER ZAMAN AÇIK/DÜZ duran buton oluşturuldu — artık açılıp kapanan
//   bir menü YOK, ikisi de doğrudan tıklanabilir:
//     - "Emlak Almak İstiyorum" (sarı/amber ikon kutusu — Emlak'ın site
//       genelindeki rengi, bkz. CategoryAccordionSidebar.jsx #facc15),
//       alt yazı "Ev, Daire, Arsa vb." → tıklayınca /demands/create/
//       realestate.
//     - "Araç Almak İstiyorum" (indigo ikon kutusu, FA `fa-solid fa-car`
//       glyph'i — QuickCreateButtons.jsx/CategoryAccordionSidebar.jsx'teki
//       AYNI "sadece araç ikonlarında FA kullan" konvansiyonu), alt yazı
//       "Sıfır, 2. El, Kiralık vb." → tıklayınca /demands/create/vehicle.
//   GlassLinkButton'ın kendisi CityDemandMap.jsx içinde İÇ (export
//   edilmeyen) bir bileşen olduğu için buraya AYRI bir kopya olarak
//   taşınmadı — bunun yerine aynı class'lar burada bağımsız/kendi
//   başına yeniden yazıldı (iki dosya arasında paylaşılan bir bileşene
//   çıkarmak, bu küçük ölçek için şimdilik gereksiz karmaşıklık).
import { useNavigate } from "react-router-dom"
import { Home, ArrowRight } from "lucide-react"

const ITEMS = [

  {
    id: "vehicle",
    title: "Vasıta Arıyorum",
    subtitle: "Sıfır, 2. El, Kiralık vb.",
    to: "/demands/create/vasita",
    isCar: true,
    iconBg: "bg-indigo-500",
    hoverBorder: "hover:border-indigo-400",
    hoverBg: "hover:bg-indigo-50/50",
    hoverText: "group-hover:text-indigo-700",
    arrowHoverBg: "group-hover:bg-indigo-500",
  },
  {
    id: "realestate",
    title: "Gayrimenkul Arıyorum",
    subtitle: "Ev, Daire, Arsa vb.",
    // 2026-09-06, Gökay'la birlikte bulunan kritik hata: DB'deki Emlak kök
    // kategorisinin slug'ı "gayrimenkul" (bkz. backend/database/seeders/
    // CategorySeeder.php, AgentRegionController.php, PortfolioMatcher.php
    // ve ~18 backend dosyası bu slug'ı SABİT/varsayılan kabul ediyor) — ama
    // admin panelden "emlak" olarak DEĞİŞTİRİLMİŞ. Bu route'un kendisi
    // GenericDemandPage.jsx üzerinden gerçek kategori slug'ıyla eşleşmesi
    // gerektiği için, DB'deki slug admin panelden TEKRAR "gayrimenkul"a
    // çevrilince bu satır da "/demands/create/gayrimenkul" olmalı — ikisi
    // BİRLİKTE (aynı deploy'da) değişmeli, aksi halde bu buton kırılır.
    to: "/demands/create/gayrimenkul",
    isCar: false,
    iconBg: "bg-[#facc15]",
    hoverBorder: "hover:border-[#facc15]",
    hoverBg: "hover:bg-[#facc15]/10",
    hoverText: "group-hover:text-amber-700",
    arrowHoverBg: "group-hover:bg-[#facc15]",
  }
]

export default function BuyIntentMenu() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-2">
      {ITEMS.map(item => (
        <button
          key={item.id}
          type="button"
          onClick={() => navigate(item.to)}
          className={`w-full bg-white ${item.hoverBg} border border-gray-200 ${item.hoverBorder} rounded-xl py-2.5 px-3.5 flex items-center justify-between gap-3 transition-all duration-300 group text-left`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className={`w-9 h-9 rounded-lg ${item.iconBg} text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0`}>
              {item.isCar ? (
                <i className="fa-solid fa-car text-[15px]" aria-hidden="true" />
              ) : (
                <Home size={16} />
              )}
            </span>
            <span className="min-w-0">
              <span className={`block text-[13px] font-bold text-gray-900 ${item.hoverText} leading-tight transition-colors`}>{item.title}</span>
              <span className="block text-[10px] text-gray-500 font-normal leading-snug mt-0.5">{item.subtitle}</span>
            </span>
          </span>
          <span className={`w-6 h-6 rounded-full bg-gray-100 ${item.arrowHoverBg} text-gray-500 group-hover:text-white flex items-center justify-center transition-all shrink-0`}>
            <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
          </span>
        </button>
      ))}
    </div>
  )
}
