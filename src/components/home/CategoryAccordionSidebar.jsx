// ─────────────────────────────────────────────────────────────
// CategoryAccordionSidebar.jsx
// Anasayfa sol sütunu, QuickCreateButtons'ın (Talep Oluştur FAB'ı) HEMEN
// ALTINDA (bkz. HomePage.jsx) — 2026-09-01, Gökay'ın kendi yazdığı/verdiği
// React kodu BİREBİR uyarlandı: "style yapısı aynen korunsun içerik aynen
// korunsun şimdilik gerçek kategorileri bağlama".
//
// 2026-10-02, Gökay: "gerçek verilere bağlayıp henüz talep girilmemiş açık
// kategorileri 0 olarak gösterebiliriz" — ARTIK GERÇEK VERİ: kategori ağacı
// ve sayılar GET /categories'ten (getCategories, node.demand_count = o dal
// altındaki aktif onaylı talep sayısı). Tıklanan kategori anasayfanın talep
// listesini yerinde süzer (HomePage → selected/onSelect, sayfa yenilenmez).
// Görünüm (renkler, akordeon, girinti) önceki taslakla aynı tutuldu.
//
// (Aşağıdaki eski not tarihçe için duruyor.)
// ⚠️ ESKİ — BU BİLEŞEN SAHTE/SABİT VERİ (menuData) KULLANIYORDU.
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
import { useEffect, useMemo, useState } from "react"
import { ChevronDown, LayoutList } from "lucide-react"
import { getCategories } from "@/lib/apiCache"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"

// Kök kategoriye göre renk (eski taslaktaki gibi: Emlak sarı, Vasıta indigo).
// 2026-11-13, Gökay: "tüm talepler menüsünü bütünlük açısından bu tasarıma uyarla"
// (anasayfa widget'ları / Rafine kart dili). Kategori başına renkler (indigo/mor)
// kaldırıldı: kök kategoride arduvaz kutu + sarı ikon, seçili satır açık sarı,
// sayılar küçük rozet. Anasayfa ve Portföy sayfası aynı bileşeni kullanır.

const activeOnly = (nodes) => (nodes || []).filter(n => n.is_active !== false)

function containsSlug(node, slug) {
  if (!slug) return false
  if (node.slug === slug) return true
  return activeOnly(node.children).some(c => containsSlug(c, slug))
}

function Node({ node, level, rootSlug, selected, onSelect, expanded, onToggle, countFor }) {
  const children = activeOnly(node.children)
  const hasChildren = children.length > 0
  const isOpen = !!expanded[node.slug]
  const isActive = selected === node.slug
  const count = countFor ? countFor(node) : (node.demand_count ?? 0)

  return (
    <li>
      <div
        className={`flex items-center gap-1 pr-2 transition-colors ${isActive ? "bg-brand-soft" : "hover:bg-gray-50"}`}
        style={{ paddingLeft: level === 0 ? 6 : 8 + level * 16 }}
      >
        <button
          type="button"
          onClick={() => onSelect(isActive ? "" : node.slug)}
          aria-pressed={isActive}
          className={`group/n flex-1 min-w-0 flex items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-header/40 rounded ${level === 0 ? "min-h-[44px] pl-2" : "min-h-[36px] pl-2"}`}
        >
          {level === 0 ? (
            <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors ${
              isActive ? "bg-brand text-ink" : "bg-header text-brand group-hover/n:bg-ink"}`}>
              <CategoryIcon slug={node.slug} icon={node.icon} size={14} />
            </span>
          ) : (
            <CategoryIcon slug={node.slug} icon={node.icon} size={13} className={`shrink-0 ${isActive ? "text-ink" : "text-gray-400 group-hover/n:text-gray-700"}`} />
          )}
          <span className={`truncate ${level === 0 ? "text-body font-semibold text-gray-900" : "text-body font-medium text-gray-700"} ${isActive ? "!text-ink font-semibold" : ""}`}>
            {node.name}
          </span>
          {count > 0 && (
            <span className={`ml-auto shrink-0 rounded-full px-1.5 text-label font-semibold tabular-nums ${isActive ? "bg-ink text-brand" : "bg-gray-100 text-gray-600"}`}>{count}</span>
          )}
        </button>
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(node.slug)}
            aria-expanded={isOpen}
            aria-label={`${node.name} alt kategorileri ${isOpen ? "gizle" : "göster"}`}
            className="w-8 h-8 shrink-0 flex items-center justify-center rounded-md text-gray-400 hover:text-ink hover:bg-gray-100"
          >
            <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        ) : <span className="w-8 shrink-0" aria-hidden="true" />}
      </div>
      {hasChildren && isOpen && (
        <ul className="border-l border-gray-100" style={{ marginLeft: 8 + level * 16 + 17 }}>
          {children.map(c => (
            <Node key={c.id} node={c} level={level + 1} rootSlug={rootSlug} selected={selected}
                  onSelect={onSelect} expanded={expanded} onToggle={onToggle} countFor={countFor} />
          ))}
        </ul>
      )}
    </li>
  )
}

// 2026-10-14: Portföyüm sayfası da bu menüyü kullanıyor — countFor (düğüm
// sayısı), allowedIds (sadece bu yaprakları ve atalarını göster), allLabel/
// ariaLabel ile. Verilmezse anasayfadaki talep menüsü davranışı aynen.
function pruneTo(nodes, allowed) {
  return activeOnly(nodes).map(n => {
    const kids = pruneTo(n.children, allowed)
    return (allowed.has(n.id) || kids.length) ? { ...n, children: kids } : null
  }).filter(Boolean)
}

export default function CategoryAccordionSidebar({ selected = "", onSelect = () => {}, countFor, allowedIds, allLabel = "Tüm Talepler", ariaLabel = "Talep kategorileri" }) {
  const [tree, setTree] = useState(null)
  const [expanded, setExpanded] = useState({})

  useEffect(() => {
    let cancelled = false
    getCategories()
      .then(t => {
        if (cancelled) return
        const roots = allowedIds ? pruneTo(t, new Set(allowedIds)) : activeOnly(t)
        setTree(roots)
        // Kökler açık başlar (eski taslaktaki gibi).
        setExpanded(Object.fromEntries(roots.map(r => [r.slug, true])))
      })
      .catch(() => { if (!cancelled) setTree([]) })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedIds ? allowedIds.join(",") : ""])

  // Dışarıdan (ör. liste başlığındaki sekmeler) seçilen kategorinin dalı açılsın.
  useEffect(() => {
    if (!selected || !tree) return
    const open = {}
    const walk = (nodes) => nodes.forEach(n => { if (containsSlug(n, selected) && n.slug !== selected) { open[n.slug] = true; walk(activeOnly(n.children)) } })
    walk(tree)
    if (Object.keys(open).length) setExpanded(prev => ({ ...prev, ...open }))
  }, [selected, tree])

  const total = useMemo(() => (tree || []).reduce((a, r) => a + (countFor ? countFor(r) : (r.demand_count || 0)), 0), [tree, countFor])
  const toggle = (slug) => setExpanded(prev => ({ ...prev, [slug]: !prev[slug] }))

  return (
    <aside className="w-full bg-white rounded-lg shadow-sm flex-shrink-0 overflow-hidden font-sans" aria-label={ariaLabel}>
      {/* Başlık = "Tümü" seçimi (widget başlıklarıyla aynı: sarı ikon kutusu + başlık). */}
      <button
        type="button"
        onClick={() => onSelect("")}
        aria-pressed={!selected}
        className={`w-full min-h-[48px] flex items-center gap-2 px-3.5 text-left border-b border-gray-100 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-header/40 ${!selected ? "bg-brand-soft" : "hover:bg-gray-50"}`}
      >
        <span className="w-7 h-7 rounded-md bg-brand text-ink flex items-center justify-center shrink-0">
          <LayoutList size={14} strokeWidth={2.25} aria-hidden="true" />
        </span>
        <span className="text-emph font-semibold text-gray-900">{allLabel}</span>
        {total > 0 && (
          <span className={`ml-auto shrink-0 rounded-full px-2 py-px text-label font-bold tabular-nums ${!selected ? "bg-ink text-brand" : "bg-gray-100 text-gray-600"}`}>{total}</span>
        )}
      </button>

      {tree === null ? (
        <div className="p-3 space-y-2" aria-hidden="true">
          {[...Array(4)].map((_, i) => <div key={i} className="h-8 rounded bg-gray-100 animate-pulse" />)}
        </div>
      ) : tree.length === 0 ? (
        <p className="px-4 py-4 text-meta text-gray-500">Kategoriler yüklenemedi.</p>
      ) : (
        <ul className="py-1 divide-y divide-gray-100">
          {tree.map(root => (
            <Node key={root.id} node={root} level={0} rootSlug={root.slug} selected={selected}
                  onSelect={onSelect} expanded={expanded} onToggle={toggle} countFor={countFor} />
          ))}
        </ul>
      )}
    </aside>
  )
}
