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
//
// Revizyon 3 (2026-09-29, Gökay: "sol üstteki vasıta arıyorum, gayrimenkul
//   arıyorum butonlarını da tasarıma uygun ve şık bir şekilde yeniden
//   tasarla") — talepler bölümünün yeni sade/kurumsal diliyle (bkz.
//   DemandRow.jsx ve HomePage.jsx sekmeleri, aynı gün) eşleştirildi:
//   - İki ayrı renkli (indigo/sarı) kart yerine, hemen altındaki kategori
//     menüsü kartıyla (CategoryAccordionSidebar.jsx: bg-white rounded-lg
//     shadow-sm, border yok) AYNI tek kart; satırlar ince ayraçla ayrılıyor.
//   - Üstte küçük "TALEP OLUŞTUR" başlığı eklenmişti — aynı gün Gökay:
//     "Talep Oluştur başlığını kaldır" ile görünür başlık kaldırıldı;
//     ekran okuyucular için sadece nav'ın aria-label'ı kaldı.
//   - Aynı gün Gökay: "butonların ana rengi tam beyaz olsun" — gri tonlar
//     kaldırıldı: ikon kutusu bg-gray-100 → beyaz + ince gri çerçeve, satırın
//     hover:bg-gray-50'si kaldırıldı (satır hep bg-white). Hover artık sadece
//     ikon kutusunun mora dolması + okun koyulaşıp kaymasıyla belli oluyor.
//   - Aynı gün Gökay: "tam beyaz olmasın, harita grisi ile aynı renk
//     yapalım" — kart + satırlar CityDemandMap.jsx'teki harita paneliyle
//     AYNI `bg-gray-200`; gri zeminde gölge gereksiz kaldığı için kartın
//     shadow-sm'i kaldırıldı. Ayraç gray-300/70'e, alt yazı gray-600'e, ok
//     gray-400'e koyulaştırıldı (gray-200 zeminde okunur kalsın diye).
//     İkon kutusu beyaz kaldı (çerçevesiz, shadow-sm) — gri zeminde öne çıkıyor.
//   - İkon kutusu nötr gri (bg-gray-100/text-gray-700), ikonlar sol menüyle
//     aynı paket (CategoryIcon.jsx: Emlak ev, Vasıta FA araba). Sitenin mor
//     vurgusu SADECE hover'da: ikon kutusu mora dolar, ok sağa kayar.
//   - scale-110 büyüme efekti kaldırıldı; klavye için focus-visible halkası.
//   - "Gayrimenkul Arıyorum" canlıda kırıktı (bkz. ITEMS içindeki resolve notu).
// Revizyon 4 (2026-09-29, Gökay: "Vasıta ve Gayrimenkul arıyorum
//   butonlarının üstüne daha güzel ve şık şekilde Talep Oluştur diye
//   tasarıma uygun bir buton yap" — tıklama davranışı olarak "kategori
//   listesi açılsın" seçildi) — CreateDemandButton: sitenin mor vurgusunda
//   (purple-700, sekmelerin aktif çizgisi / "Teklif Ver" ile aynı ton) dolu
//   birincil buton. Tıklanınca altında açılan menü GET /categories'teki TÜM
//   kök kategorileri listeler (Emlak, Vasıta, ileride eklenenler — kod
//   değişmeden) ve /demands/create/{slug}'a gider (GenericDemandPage,
//   form_component'e göre özel sayfaya kendisi yönlendiriyor). Alttaki iki
//   kısayol butonu olduğu gibi duruyor.
import { Suspense, useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ChevronDown, ChevronRight, Plus, Tag, Sparkles, Key, Palmtree, Car, Home, Building2, Trees } from "lucide-react"
import CategoryIcon, { isRealEstateSlug, isVehicleSlug } from "@/components/category/CategoryIcon.jsx"
import { getCategories } from "@/lib/apiCache"
import CarIcon from "@/components/ui/CarIcon.jsx"
import api from "@/lib/axios"
import { useAuth } from "@/store/AuthContext"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"

const ITEMS = [

  {
    id: "vehicle",
    title: "Vasıta Arıyorum",
    subtitle: "Sıfır, 2. El, Kiralık vb.",
    // Yedek adres: kategori listesi alınamazsa (alt seçenekler de olmaz) satır
    // doğrudan buraya gider.
    to: "/demands/create/vasita",
    iconSlug: "vasita",
  },
  {
    id: "realestate",
    title: "Gayrimenkul Arıyorum",
    subtitle: "Satılık, Kiralık, Devremülk vb.",
    // 2026-09-06 notu (özet): Emlak kök slug'ı kodda "gayrimenkul" varsayılıyor
    // ama canlıda admin'den "emlak" yapılmış. 2026-09-29'dan beri gerçek kök
    // slug GET /categories'ten bulunuyor (isRealEstateSlug — ikisini de tanır);
    // bu sabit adres sadece kategori listesi alınamazsa yedek.
    to: "/demands/create/gayrimenkul",
    iconSlug: "emlak",
  }
]

// Revizyon 5 (2026-09-29, Gökay: "Vasıta Arıyorum, Gayrimenkul Arıyorum
//   butonlarına tıklandığında altında Sıfır Araç, 2. El Araç, Kiralık Araç
//   gibi seçenekler açılsın, Emlak içinde Satılık, Kiralık, Devremülk gibi
//   seçenekler ekle") — satırlar artık doğrudan gitmiyor, altlarında
//   seçenek listesi açılıyor (aynı anda tek satır açık). Seçenekler SABİT
//   değil, GET /categories'ten üretiliyor:
//   - Vasıta: kök formdaki "Araç Durumu" alanının (key "durum") KENDİ
//     seçenekleri (Sıfır / 2. El / Kiralık — admin'de eklenen yeni seçenek
//     burada da görünür). Seçilince /demands/create/vasita?durum=<değer> —
//     GenericDemandPage bu alanı ön-seçili açar (bkz. o dosyadaki
//     "URL ön-doldurma" notu).
//   - Emlak: kategori ağacındaki "Satılık", "Kiralık" ve "Devremülk" (ada
//     göre aranır, slug'a bağlı değil) → /demands/create/<o kategorinin
//     slug'ı>. Satılık/Kiralık'ın kendi formu yok; GenericDemandPage
//     formu olmayan kategoride en yakın üst kategorinin formunu kullanır.
//   Ağaçta karşılığı bulunmayan seçenek sessizce atlanır; hiç seçenek
//   yoksa satır eskisi gibi doğrudan köke gider.
const REAL_ESTATE_OPTION_NAMES = ["Satılık", "Kiralık", "Devremülk"]

// Revizyon 6 (aynı gün, Gökay: "alt tarafta açılan kategorilerde aynı
//   gözüksün, başında ikon ve sağ tarafında adet sayısı") — seçenek satırları
//   Anasayfa kategori menüsündeki (CategoryAccordionSidebar.jsx) 2. seviye
//   satırlarla aynı düzende: başta ikon, sağda "(adet)".
//   - İkon: kategori admin'de ikon seçildiyse o (fieldIconComponent), yoksa
//     ada göre OPTION_ICONS; Vasıta "2. El" için sol menüdeki gibi FA araba.
//   - Adet: Emlak seçenekleri gerçek kategori → GET /categories'in
//     demand_count'u. Vasıta seçenekleri bir form alanı DEĞERİ → her biri için
//     GET /demands?category=<kök>&filters[<alan>]=<değer>&per_page=1 → total
//     (alan admin'de "Filtrelerde göster" işaretli olmalı — değilse backend
//     filtreyi yok sayar ve TÜM vasıta taleplerini sayardı; bu yüzden alan
//     filterable DEĞİLSE sayı hiç gösterilmez).
//   - Vasıta alanı artık key'e ("durum") göre değil, seçenekleri arasında
//     "Sıfır" geçen ilk select/radio alanı olarak bulunuyor — aynı gün admin'de
//     alanın key'i "durum" → "arac_kateg" yapılınca menü seçenekleri
//     kaybolmuştu.
const OPTION_ICONS = [
  [/sıfır/, Sparkles],
  [/2\.?\s*el/, "fa-car"],
  [/kiral/, Key],
  [/satıl/, Tag],
  [/devre/, Palmtree],
  [/arsa|tarla/, Trees],
  [/iş yeri|işyeri/, Building2],
  [/daire|ev/, Home],
  [/otomobil|araç/, Car],
]
function optionIconFor(label, adminIcon) {
  const Admin = adminIcon ? fieldIconComponent(adminIcon) : null
  if (Admin) return Admin
  const n = normName(label)
  const hit = OPTION_ICONS.find(([re]) => re.test(n))
  return hit ? hit[1] : Tag
}

// 2026-09-30: formlar artık yaprak kategorilerde (Vasıta › Otomobil ...), kök
// formsuz — alan kökte yoksa alt kategorilerin formlarında (ilk bulunan) aranır.
function findVehicleConditionField(node) {
  const own = (node.form_schema || []).find(f =>
    (f.type === "select" || f.type === "radio") &&
    optionPairs(f.options).some(o => /sıfır/.test(normName(o.label)))
  )
  if (own) return own
  for (const child of node.children || []) {
    const found = findVehicleConditionField(child)
    if (found) return found
  }
  return null
}

const normName = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim()

function findDescendantByName(root, name) {
  const target = normName(name)
  const queue = [...(root.children || [])]
  while (queue.length) {
    const node = queue.shift()
    if (normName(node.name) === target) return node
    queue.push(...(node.children || []))
  }
  return null
}

function optionPairs(options) {
  return (options || []).map(o => (o && typeof o === "object")
    ? { value: String(o.value ?? o.label), label: String(o.label ?? o.value) }
    : { value: String(o), label: String(o) })
}

// { vehicle: { rootPath, options: [{label,to}] }, realestate: {...} }
function buildIntentOptions(roots) {
  const out = {}
  const vehicleRoot = roots.find(c => isVehicleSlug(c.slug))
  if (vehicleRoot) {
    const field = findVehicleConditionField(vehicleRoot)
    out.vehicle = {
      rootPath: `/demands/create/${vehicleRoot.slug}`,
      options: field ? optionPairs(field.options).map(o => ({
        key: o.value,
        label: o.label,
        icon: optionIconFor(o.label),
        to: `/demands/create/${vehicleRoot.slug}?${field.key}=${encodeURIComponent(o.value)}`,
        count: null, // aşağıda (useEffect) GET /demands ile doldurulur
        countQuery: field.filterable
          ? { category: vehicleRoot.slug, filters: { [field.key]: o.value }, per_page: 1 }
          : null,
      })) : [],
    }
  }
  const realEstateRoot = roots.find(c => isRealEstateSlug(c.slug))
  if (realEstateRoot) {
    out.realestate = {
      rootPath: `/demands/create/${realEstateRoot.slug}`,
      options: REAL_ESTATE_OPTION_NAMES
        .map(name => findDescendantByName(realEstateRoot, name))
        .filter(Boolean)
        .map(node => ({
          key: node.slug,
          label: node.name,
          icon: optionIconFor(node.name, node.icon),
          to: `/demands/create/${node.slug}`,
          count: node.demand_count ?? 0,
          countQuery: null,
        })),
    }
  }
  return out
}

// Tüm KÖK kategorileri listeleyen açılır menülü "Talep Oluştur" butonu —
// bkz. dosya başı Revizyon 4 notu.
// Dışa açık — Panelim (DashboardPage.jsx) sol sütununda da aynı buton kullanılıyor.
// Uzman hesabı talep oluşturmaz (2026-10-15) — aynı yerde, aynı görünümde
// "Portföye İlan Ekle" düğmesi (Gökay: "uzman için portföy girişi yap gibi bir şey yazsın").
export function CreateDemandButton(props) {
  const { isAgent } = useAuth()
  return isAgent ? <AddPortfolioButton /> : <CreateDemandButtonInner {...props} />
}

export function AddPortfolioButton() {
  return (
    <Link
      to="/ilan-ver"
      className="w-full h-[60px] flex items-center gap-3 px-4 rounded-lg bg-brand hover:bg-brand-hover !text-ink text-left shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-purple-500"
    >
      <span className="w-9 h-9 rounded-md bg-black/10 flex items-center justify-center shrink-0">
        <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-emph font-semibold leading-tight truncate">Portföye İlan Ekle</span>
        <span className="block text-label text-ink/70 leading-snug mt-0.5 truncate">Eşleşen talepleri yakalayın</span>
      </span>
      <ChevronRight size={16} className="text-ink/70 shrink-0" aria-hidden="true" />
    </Link>
  )
}

function CreateDemandButtonInner() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [roots, setRoots] = useState(null) // null = yükleniyor
  const [failed, setFailed] = useState(false)
  const wrapRef = useRef(null)
  const buttonRef = useRef(null)

  // Liste ilk açılışta çekiliyor (getCategories önbellekli — sayfadaki diğer
  // bileşenler zaten çektiyse ağ isteği atılmaz).
  useEffect(() => {
    if (!open || roots) return
    getCategories()
      .then(data => setRoots(data || []))
      .catch(() => { setFailed(true); setRoots([]) })
  }, [open, roots])

  // Dışarı tıklayınca / Esc ile kapanır; Esc odağı butona geri verir.
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus() } }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const go = (slug) => {
    setOpen(false)
    navigate(`/demands/create/${slug}`)
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="create-demand-menu"
        onClick={() => setOpen(o => !o)}
        // 2026-09-29, Gökay: "talep oluştur butonunu harita içindeki sarı renk
        // ile aynı arka alanda yapalım" — zemin purple-700 → CityDemandMap.jsx
        // MAP_HOVER_COLOR ile AYNI #facc15 (hover'da bir ton koyu yellow-500).
        // İlk sürümde okunurluk için yazı/ikonlar koyu griydi; aynı gün Gökay:
        // "buton içindeki yazı beyaz olsun" — yazı, alt yazı, "+" ve ok beyaz.
        // Aynı gün "turuncu linear buton yapalım" denendi (amber→orange), sonra
        // Gökay: "ilk rengine al bunları sevmedim, ya da daha güzel bir öneri
        // varsa dene" — ilk renk olan mora dönüldü, düz purple-700 yerine
        // Header'ın (Header.jsx: indigo-950 → purple-900 → purple-700) mor
        // ailesinden hafif bir indigo-700 → purple-700 geçiş: sitenin tek
        // vurgu rengiyle (sekme çizgisi, "Teklif Ver", adım çubuğu) aynı
        // ailede kalıp header'la bütünleşiyor. Düz mora tam dönüş için:
        // "bg-brand hover:bg-brand-hover".
        className="w-full h-[60px] flex items-center gap-3 px-4 rounded-lg bg-brand hover:bg-brand-hover text-ink text-left shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-purple-500"
      >
        <span className="w-9 h-9 rounded-md bg-black/10 flex items-center justify-center shrink-0">
          <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span className="flex-1 min-w-0">
          {/* 2026-09-29, Gökay: "Ücretsiz Talep Oluştur yazsın" */}
          <span className="block text-emph font-semibold leading-tight truncate">Ücretsiz Talep Oluştur</span>
          <span className="block text-label text-ink/70 leading-snug mt-0.5 truncate">Ne aradığınızı yazın, teklifler gelsin</span>
        </span>
        <ChevronDown
          size={16}
          className={`text-ink/70 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <div
        id="create-demand-menu"
        role="menu"
        aria-label="Kategori seçin"
        className={`absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden origin-top transition-all duration-150 ${
          open ? "opacity-100 scale-100 visible" : "opacity-0 scale-95 invisible pointer-events-none"
        }`}
      >
        <p className="px-4 pt-2.5 pb-1.5 text-label font-medium text-gray-500">Hangi kategoride arıyorsunuz?</p>
        {roots === null ? (
          <div className="px-4 pb-3 space-y-2" aria-hidden="true">
            <div className="h-8 bg-gray-100 rounded animate-pulse" />
            <div className="h-8 bg-gray-100 rounded animate-pulse" />
          </div>
        ) : failed || roots.length === 0 ? (
          <p className="px-4 pb-3 text-meta text-gray-500">Kategoriler şu an yüklenemedi, lütfen tekrar deneyin.</p>
        ) : (
          <ul className="pb-1.5">
            {roots.map(cat => (
              <li key={cat.id}>
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={open ? 0 : -1}
                  onClick={() => go(cat.slug)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50 focus-visible:bg-gray-50 outline-none group transition-colors"
                >
                  <span className="w-7 h-7 rounded-md bg-gray-100 text-gray-700 group-hover:bg-brand group-hover:text-ink flex items-center justify-center transition-colors shrink-0">
                    <CategoryIcon slug={cat.slug} icon={cat.icon} size={13} fallback={Tag} />
                  </span>
                  <span className="flex-1 min-w-0 text-body font-medium text-gray-800 truncate">{cat.name}</span>
                  <ChevronRight size={14} className="text-gray-300 group-hover:text-gray-700 transition-colors shrink-0" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* 2026-10-09: tüm kategoriler — adım adım seçim sayfası (CategorySelectPage) */}
        <button type="button" role="menuitem" onClick={() => { setOpen(false); navigate("/talep-olustur") }}
                className="w-full flex items-center justify-between gap-2 px-4 min-h-[42px] border-t border-gray-100 text-body font-semibold text-purple-700 hover:bg-purple-50 transition-colors">
          Tüm kategoriler · adım adım seç <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

// Seçenek ikonu — lucide bileşeni, admin'in dinamik ikonu (lazy, Suspense)
// ya da "fa-car" (sol menüyle aynı Font Awesome araba) olabilir.
export function OptionIcon({ icon: Icon }) {
  const cls = "text-gray-500 group-hover/opt:text-purple-700 transition-colors shrink-0"
  if (Icon === "fa-car") return <CarIcon size={14} className={cls} />
  if (!Icon) return null
  return (
    <Suspense fallback={<span className="w-[14px] h-[14px] shrink-0" />}>
      <Icon size={14} strokeWidth={2.25} className={cls} aria-hidden="true" />
    </Suspense>
  )
}

// 2026-10-15, Gökay: "uzman girişi olduğunda Arıyorum butonları gözükmesin,
// uzmanların hiçbirinde bireysel talep olsun istemiyorum" — uzmanda menü yok.
export default function BuyIntentMenu() {
  const { isAgent } = useAuth()
  return isAgent ? <AddPortfolioButton /> : <BuyIntentMenuInner />
}

// Talep kısayollarının alt seçenekleri (Vasıta: Sıfır/2. El/Kiralık …,
// Gayrimenkul: Satılık/Kiralık/Devremülk) ve talep sayıları — eski menü ile
// anasayfa IntentCard.jsx aynı veriyi kullansın diye ortak (2026-11-11).
export function useIntentOptions() {
  const [intentOptions, setIntentOptions] = useState({})

  useEffect(() => {
    let alive = true
    getCategories()
      .then(data => {
        if (!alive) return
        const built = buildIntentOptions(data || [])
        setIntentOptions(built)
        // Vasıta seçenekleri için adetler (Emlak'ınkiler kategori verisinde hazır).
        Object.entries(built).forEach(([itemId, group]) => {
          group.options.forEach(opt => {
            if (!opt.countQuery) return
            api.get("/demands", { params: opt.countQuery })
              .then(r => {
                const total = r.data?.total
                if (!alive || typeof total !== "number") return
                setIntentOptions(prev => ({
                  ...prev,
                  [itemId]: {
                    ...prev[itemId],
                    options: prev[itemId].options.map(o => (o.key === opt.key ? { ...o, count: total } : o)),
                  },
                }))
              })
              .catch(() => {})
          })
        })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  return intentOptions
}

function BuyIntentMenuInner() {
  const navigate = useNavigate()
  const intentOptions = useIntentOptions()
  const [openId, setOpenId] = useState(null)

  const handleRowClick = (item) => {
    const opts = intentOptions[item.id]?.options || []
    if (opts.length === 0) {
      // Seçenek yoksa (liste alınamadı / ağaçta karşılık yok) eskisi gibi köke git.
      navigate(intentOptions[item.id]?.rootPath || item.to)
      return
    }
    setOpenId(id => (id === item.id ? null : item.id))
  }

  return (
    <div className="flex flex-col gap-2">
      <CreateDemandButton />
      <nav aria-label="Hızlı talep kısayolları" className="w-full bg-white rounded-lg shadow-sm overflow-hidden">
        <ul>
          {ITEMS.map(item => {
            const opts = intentOptions[item.id]?.options || []
            const isOpen = openId === item.id && opts.length > 0
            const panelId = `buy-intent-${item.id}`
            return (
              <li key={item.id} className="border-t border-gray-100 first:border-t-0">
                <button
                  type="button"
                  onClick={() => handleRowClick(item)}
                  aria-expanded={opts.length > 0 ? isOpen : undefined}
                  aria-controls={opts.length > 0 ? panelId : undefined}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left bg-white hover:bg-gray-50 transition-colors group outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/40"
                >
                  <span className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                    isOpen ? "bg-brand text-ink" : "bg-gray-100 text-gray-700 group-hover:bg-brand group-hover:text-ink"
                  }`}>
                    <CategoryIcon slug={item.iconSlug} size={15} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body font-semibold text-gray-900 leading-tight">{item.title}</span>
                    <span className="block text-label text-gray-600 leading-snug mt-0.5 truncate">{item.subtitle}</span>
                  </span>
                  <ChevronRight
                    size={16}
                    className={`shrink-0 transition-all duration-200 ${isOpen ? "rotate-90 text-gray-800" : "text-gray-400 group-hover:text-gray-800"}`}
                    aria-hidden="true"
                  />
                </button>

                {opts.length > 0 && (
                  <div
                    id={panelId}
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                  >
                    <ul className="overflow-hidden" aria-label={`${item.title} seçenekleri`}>
                      <li aria-hidden="true" className="h-0.5" />
                      {opts.map(opt => (
                        <li key={opt.key}>
                          <button
                            type="button"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => navigate(opt.to)}
                            className="w-full flex items-center gap-2.5 pl-[64px] pr-4 py-2 text-left hover:bg-gray-50 transition-colors group/opt outline-none focus-visible:bg-gray-50"
                          >
                            <OptionIcon icon={opt.icon} />
                            <span className="flex-1 min-w-0 truncate text-meta font-medium text-gray-700 group-hover/opt:text-gray-900 transition-colors">{opt.label}</span>
                            {opt.count != null && (
                              <span className="text-label font-medium text-gray-500 tabular-nums shrink-0" aria-label={`${opt.count} talep`}>({opt.count})</span>
                            )}
                          </button>
                        </li>
                      ))}
                      <li aria-hidden="true" className="h-2" />
                    </ul>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
