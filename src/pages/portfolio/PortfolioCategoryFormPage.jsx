// ─────────────────────────────────────────────────────────────
// PortfolioCategoryFormPage.jsx
// Route: /portfolio/:categorySlug/add  |  /portfolio/:categorySlug/:id/edit
//
// "vehicle" / "real_estate" DIŞINDAKİ (kendi özel VehicleFormPage/
// RealEstateFormPage'i olmayan) jenerik portföy kategorilerinde
// "Yeni Ekle" / "Düzenle" — ESKİDEN PortfolioCategoryPage.jsx içinde
// dar bir MODAL'dı, artık talep tarafındaki (GenericDemandPage.jsx)
// TAM SAYFA, 3 sütunlu (DemandLayout) yapının birebir aynısı.
//
// Bilerek DemandLayout paylaşılıyor (ayrı bir "PortfolioLayout" DEĞİL) —
// sol/sağ widget paneli (bkz. FormWidgets.jsx) hem talep hem portföy
// tarafında AYNI yerleşim koduna bağlı kalıyor, iki taraf birbirinden
// sapmıyor. FormWidgets'a categoryId geçiliyor ki "portfolio_stats" tipi
// (canlı stok özeti) widget'lar doğru kategoriye göre hesaplansın.
//
// Talep formundan FARKLI olan noktalar (bilerek):
//   - Bütçe/İlan Süresi YOK — bunlar talebe özel (demands.max_budget/
//     duration_hours), portföy kaydının hiç böyle bir kavramı yok.
//   - Başlık/Açıklama OTOMATİK ÜRETİLMİYOR (bkz. GenericDemandPage.jsx
//     buildAutoTitleDescription) — o metinler "X arıyorum" diliyle
//     ALICI ağzından kurulu, satıcı/portföy tarafında anlamsız kalırdı.
//     Elle giriliyor, eskisiyle birebir aynı.
//   - Fiyat (TL) / İlçe alanları var — talep formunda yok, portföy
//     kaydının kendi sabit alanları (bkz. backend PortfolioController).
//
// Faz 2 (dinamik mimari yol haritası — backend/docs/DINAMIK_MIMARI_YOL_
// HARITASI.md): route'taki :categorySlug bir YAPRAK değil KÖK/GRUP
// kategoriyse (ör. ileride "Vasıta" gibi çok alt kategorili zengin bir
// kategori jenerik motora taşınırsa), VehicleFormPage.jsx'teki AYNI desenle
// — alt kategori sayfa İÇİNDE bir <select> ile seçtiriliyor, URL sabit tek
// bir yaprağa bağlı KALMIYOR. Bkz. aşağıdaki subcategories/selectedLeaf
// state'i ve resolveCategory(). Bugün platformda böyle bir jenerik kök
// kategori YOK (Vasıta/Emlak hâlâ kendi bespoke sayfalarında) — bu, Faz 3
// öncesi altyapıyı hazırlıyor; mevcut (yaprak) jenerik kategorilerin
// davranışı BİREBİR AYNI kalıyor (dallanma sadece kök kategori tespit
// edilirse devreye girer).
//
// Fotoğraf/Belge Galerisi: bu sayfanın eskiden HİÇ moderasyonlu foto/belge
// yükleme yeteneği yoktu (bkz. Explore araştırması) — VehicleFormPage/
// RealEstateFormPage'deki gibi SABİT bir kart olarak DEĞİL, doğrudan
// "hazır widget" (portfolio_media_upload, bkz. PortfolioMediaWidget.jsx/
// FormWidgets.jsx) olarak ekleniyor: admin bu kategoriye Widget
// Kütüphanesi'nden bu widget'ı sol/orta/sağ panele eklerse görünür, hiçbir
// şey eklenmediyse eskisi gibi hiç görünmez (kullanıcının "tüm
// kategorilerde eklenebilir olsun" isteğiyle birebir — SABİT değil,
// TAMAMEN admin'in tercihine bağlı).
//
// 2026-10-15, Gökay: "Tasarım A" — sade, ortalanmış tek kart: sol/sağ sütun
// yok; üstte kategori + ilan hakkı + ilerleme çubuğu; adımlarda sadece
// zorunlu alanlar açık (isteğe bağlılar "Daha fazla detay ekle" altında,
// DynamicCategoryFields collapseOptional); başlık seçimlerden otomatik
// (satıcı dili, "Arıyorum" yok); son adımda ilan önizlemesi + EİDS
// açıklaması; kayıttan sonra "şu an ilanınıza uyan N talep" ekranı ve
// "Benzerini ekle" (aynı özelliklerle yeni form).
// ─────────────────────────────────────────────────────────────
import { fieldLimitError } from "@/lib/fieldLimits"
import DepositFields from "@/components/market/DepositFields.jsx"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import RightPanel from "@/pages/demands/_shared/RightPanel"
import BuyIntentMenu from "@/components/home/BuyIntentMenu.jsx"
import { useState, useEffect, useRef, useMemo } from "react"
import { Link, useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom"
import { CheckCircle, ShieldCheck, Loader2, AlertCircle, ChevronDown, ArrowLeft, Image as ImageIcon, Sparkle, Copy, Plus } from "lucide-react"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { useToast } from "@/components/ui/Toast"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { stripButtonClass } from "@/components/layout/PageStrip.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import FormWidgets from "@/components/category/FormWidgets"
import SelectionSummary, { useSelectionPrefill } from "@/components/category/SelectionSummary"
import DynamicCategoryFields, { dynamicFieldHasValue, isSectionWizard, isFieldVisible, findCategoryBySlug, flattenCascadeFeatures, buildSmartTitle, buildFeatureParts } from "@/components/category/DynamicCategoryFields"
import Header from "@/components/layout/Header"
import { useAuth } from "@/store/AuthContext"
import ListingLocationField from "@/components/map/ListingLocationField"
import ParcelLookupWidget from "@/components/widgets/ParcelLookupWidget.jsx"

// EİDS (Elektronik İlan Doğrulama Sistemi) — 2026-08-19, Gökay: "hazır
// modüller içine bunu eklememişsin". VehicleFormPage.jsx/RealEstateFormPage.jsx
// İLE AYNI karar: kod/doğrulama durumu form.features İÇİNDE DEĞİL, ayrı
// local state'te tutulur (yeni bir kayıt her açılışta sıfırdan doğrulanmalı,
// features gibi taslak olarak tutulmamalı). Sadece admin bu kategoriye
// "EİDS Yetki Doğrulama" (system_eids) modülünü eklemişse mergedValues/
// mergedOnChange köprüsü üzerinden DynamicCategoryFields'a bağlanır — bkz.
// aşağıdaki hasEidsField/mergedValues.

function EmptyForm(categoryId) {
    return { category_id: categoryId, title: "", description: "", price: "", district: "", features: {}, lat: null, lng: null, option_days: null, deposit_amount: null }
}

export default function PortfolioCategoryFormPage() {
    const { categorySlug, id } = useParams()
    const navigate = useNavigate()
    const toast = useToast()
    const isEdit = !!id
    const { isAgent, user } = useAuth()
    const location = useLocation()
    // "Benzerini ekle": kaydedilen ilanın özellikleri yeni forma taşınır (başlık/fiyat/EİDS/foto hariç).
    const copyFrom = !isEdit ? location.state?.copyFrom : null
    const [created, setCreated] = useState(null) // { item, matching }
    const [titleTouched, setTitleTouched] = useState(isEdit)
    const [catPathNames, setCatPathNames] = useState([])

    const [category, setCategory] = useState(null)
    const [categoryLoading, setCategoryLoading] = useState(true)
    const [itemLoading, setItemLoading] = useState(isEdit)
    const [notFound, setNotFound] = useState(false)
    // Faz 2 — bkz. dosya başı not: :categorySlug bir kök/grup kategoriyse
    // (children'ı varsa) alt kategori seçenekleri burada tutulur, seçim
    // sayfa İÇİNDE yapılır (VehicleFormPage.jsx ile aynı desen). Yaprak
    // kategorilerde bu liste her zaman boş kalır, UI hiç görünmez.
    const [subcategories, setSubcategories] = useState([])
    const [groupNode, setGroupNode] = useState(null)

    const [form, setForm] = useState(() => ({ ...EmptyForm(null), features: copyFrom ? { ...copyFrom } : {} }))
    const [errors, setErrors] = useState({})
    const [saving, setSaving] = useState(false)
    // Hesap geneli toplam aktif ilan limiti (bkz. backend CategoryAccessService::totalPortfolioLimit).
    const [totalQuota, setTotalQuota] = useState(null)

    // Fotoğraf/Belge Galerisi widget'ı için (bkz. dosya başı notu) — sadece
    // edit modunda (kayıt zaten var) anlamlı, create modunda item.id henüz
    // yok.
    const [images, setImages] = useState([])
    const [documents, setDocuments] = useState([])
    const [moderationStatus, setModerationStatus] = useState(null)
    const [moderationNote, setModerationNote] = useState(null)
    // 2026-11-27: onaylı ilandaki değişiklik taslağı / onay bekleyen fotoğraflar / son reddin sebebi
    const [review, setReview] = useState({ pending: false, images: 0, note: null })
    const [ownershipVerifiedAt, setOwnershipVerifiedAt] = useState(null)

    // EİDS — bkz. dosya başı notu. Edit modunda kaydın MEVCUT değerleriyle
    // (varsa) önceden dolu gelir (bkz. aşağıdaki isEdit useEffect) — yeni
    // kayıtta boş başlar.
    const [eidsCode, setEidsCode] = useState("")
    const [eidsVerified, setEidsVerified] = useState(false)

    // Kategori bilgisi (schema/form_id/limit) — liste sayfasıyla AYNI
    // endpoint, tek doğru kaynak. Faz 2: ayrıca kategori AĞACINA bakılıyor —
    // :categorySlug bir kök/grup kategoriyse (children'ı varsa) yaprak
    // seçimi sayfa İÇİNDE yapılır, ilk uygun alt kategori otomatik seçilir
    // (bkz. VehicleFormPage.jsx aynı desen). Edit modunda alt kategori
    // değiştirilemez (kayıt zaten belirli bir kategoriye bağlı — bkz.
    // aşağıdaki <select disabled={isEdit}>).
    useEffect(() => {
        setCategoryLoading(true)
        setNotFound(false)
        setGroupNode(null)
        setSubcategories([])
        Promise.all([
            getCategories(),
            // page_context=form — bkz. PortfolioCategoryPage.jsx'teki AYNI
            // 2026-08-12 notu (list vs form widget ayrımı). Bu sayfa hem
            // "Yeni Ekle" hem "Düzenle" için kullanıldığından ikisinde de
            // "form" — liste sayfasından ayrı, tek kayıt bağlamlı widget'lar
            // (ör. Fotoğraf & Belge Galerisi) SADECE burada görünür.
            api.get("/my-portfolio/available-categories", { params: { page_context: "form" } }),
        ]).then(([tree, availRes]) => {
            const avail = availRes.data.data || []
            setTotalQuota(availRes.data.total || null)
            const node = findCategoryBySlug(tree || [], categorySlug)
            const pathTo = (nodes, slug, trail = []) => { for (const n of nodes || []) { const t = [...trail, n.name]; if (n.slug === slug) return t; const r = pathTo(n.children, slug, t); if (r) return r } return null }
            setCatPathNames(pathTo(tree || [], categorySlug) || [])
            if (node?.children?.length) {
                // Kök/grup kategori — alt kategoriyi SAYFA İÇİNDE seçtir.
                // Tüm alt ağaç (Emlak › Satılık › Konut › Daire gibi 3+ seviye):
                // eskiden sadece doğrudan çocukların altındakiler seçilebiliyordu.
                // Etiket tam yol: aynı ad (ör. "Daire") hem Satılık hem Kiralık altında var.
                const pathOf = new Map()
                const walk = (n, trail) => (n.children || []).forEach(ch => { const t = [...trail, ch.name]; pathOf.set(ch.id, t.join(" › ")); walk(ch, t) })
                walk(node, [])
                const opts = avail.filter(c => pathOf.has(c.id)).map(c => ({ ...c, label: pathOf.get(c.id) }))
                    .sort((a, b) => a.label.localeCompare(b.label, "tr"))
                if (!opts.length) { setNotFound(true); return }
                setGroupNode(node)
                setSubcategories(opts)
                setCategory(opts[0])
                setForm(f => ({ ...f, category_id: opts[0].id }))
            } else {
                const cat = avail.find(c => c.slug === categorySlug)
                if (!cat) { setNotFound(true); return }
                setCategory(cat)
                setForm(f => ({ ...f, category_id: cat.id }))
            }
        }).catch(() => setNotFound(true))
            .finally(() => setCategoryLoading(false))
    }, [categorySlug])

    const selectSubcategory = (nextId) => {
        const next = subcategories.find(c => c.id === Number(nextId))
        if (!next) return
        setCategory(next)
        // bkz. VehicleFormPage.jsx aynı desen — alt kategori değişince
        // form.features BİLEREK sıfırlanmıyor (kullanıcı zaten girdiği
        // ortak alanları kaybetmesin diye).
        setForm(f => ({ ...f, category_id: next.id }))
    }

    // Düzenleme modundaysa kaydın mevcut değerlerini çek.
    useEffect(() => {
        if (!isEdit) return
        setItemLoading(true)
        api.get(`/my-portfolio/${id}`)
            .then(res => {
                const item = res.data.data
                setForm({
                    category_id: item.category_id,
                    title: item.title || "", description: item.description || "",
                    price: item.price || "", district: item.district || "",
                    option_days: item.option_days ?? null, deposit_amount: item.deposit_amount != null ? Number(item.deposit_amount) : null,
                    features: item.features || {},
                    lat: item.lat ?? null, lng: item.lng ?? null,
                })
                setImages(item.images || [])
                setDocuments(item.documents || [])
                setModerationStatus(item.moderation_status || null)
                setModerationNote(item.moderation_note || null)
                setReview({ pending: !!item.has_pending_revision, images: item.pending_images_count || 0, note: item.revision_note || null })
                setOwnershipVerifiedAt(item.ownership_verified_at || null)
                setEidsCode(item.eids_code || "")
                setEidsVerified(!!item.eids_verified)
            })
            .catch(() => setNotFound(true))
            .finally(() => setItemLoading(false))
    }, [isEdit, id])

    // 2026-11-28, Gökay: sıfır araç ilanını yalnızca yetkili bayi/plazalar girer — yetkisi olmayana
    // "Satış Tipi"nde "Sıfır Araç" seçeneği gösterilmez (sunucu da ayrıca engeller; bkz. User::canSellNewVehicles).
    // Düzenlenen mevcut ilan zaten sıfırsa seçenek korunur.
    const canSellNew = !!user?.can_sell_new_vehicles
    const schema = useMemo(() => (category?.form_schema || []).map(f => (
        f.key === "arac_kateg" && !canSellNew && Array.isArray(f.options) && !(isEdit && form.features?.arac_kateg === "sifir_arac")
            ? { ...f, options: f.options.filter(o => (typeof o === "object" ? o.value : o) !== "sifir_arac") }
            : f
    )), [category?.form_schema, canSellNew, isEdit, form.features?.arac_kateg])
    // "info_text" — divider gibi değer taşımayan salt görsel/bilgi alanı
    // (bkz. admin fieldModules.js "Açıklayıcı Metin", 2026-08-14) — dahil
    // edilirse zorunluluk/tamamlanma sayaçları hiç "dolamayacağı" bir alanı
    // paydaya katıp yanlış oran gösterirdi (bkz. DynamicCategoryFields.jsx
    // dynamicFieldHasValue, bu tip için hep false döner).
    const statSchema = schema.filter(f => f.type !== "divider" && f.type !== "info_text")

    // "Başlık & Açıklama" hazır modülü (bkz. admin fieldModules.js
    // "title_description", 2026-08-14) — GenericDemandPage.jsx'teki AYNI
    // köprü deseni: admin bu modülü şemaya eklerse system_title/
    // system_description alanı GERÇEK bir form elemanı olarak (konumu,
    // genişliği admin'in kontrolünde) görünür, değeri yine form.title/
    // form.description'a (ve dolayısıyla payload'daki ilk sınıf title/
    // description kolonlarına) yazılır — DynamicCategoryFields'ın genel
    // values[key]/onChange(key,val) sözleşmesi bu rezerve anahtarları
    // burada yakalayıp yönlendiriyor. Modül eklenmemişse (hasSystemTitle
    // false) eskisi gibi sayfanın en altındaki sabit Başlık/Açıklama bloğu
    // görünür — geriye dönük tam uyumlu.
    const hasSystemTitle = schema.some(sf => sf.type === "system_title")

    // "price" — system_price köprüsü (2026-08-16, "Portföy Fiyatı & Hazır
    // Mesaj" modülü, bkz. admin fieldModules.js) — title/description İLE
    // AYNI desen: admin bu modülü eklerse system_price alanı GERÇEK bir
    // form elemanı olarak (konumu/genişliği admin'in kontrolünde) görünür,
    // değeri yine form.price'a (portfolio_items.price ilk sınıf kolonu)
    // yazılır. Modül eklenmemiş kategorilerde form.price zaten hiç
    // gösterilmiyordu (bkz. dosya başı "Fiyat (TL) / İlçe alanları" notu,
    // 2026-08-14'te sabit girdi kaldırılmıştı) — bu köprü o boşluğu kapatan
    // TEK giriş yolu.
    // eids_code/eids_verified — EİDS köprüsü (2026-08-19) — price İLE AYNI
    // desen, tek fark iki reserved key birden kullanması (kod + doğrulama
    // durumu, bkz. DynamicCategoryFields.jsx system_eids render'ı). eids_type
    // ise değiştirilmeyen, SADECE OKUNAN üçüncü bir reserved key — bu
    // kategorinin kök tipini (vasita/gayrimenkul) EidsVerificationField'a
    // taşır (bkz. backend PortfolioController::availableCategories()
    // root_slug alanı).
    const mergedValues = { ...form.features, title: form.title, description: form.description, price: form.price, eids_code: eidsCode, eids_verified: eidsVerified, eids_type: category?.root_slug }
    const mergedOnChange = (key, value) => {
        if (key === "title") { setTitleTouched(true); setForm(f => ({ ...f, title: value })); return }
        if (key === "description") { setForm(f => ({ ...f, description: value })); return }
        if (key === "price") { setForm(f => ({ ...f, price: value })); return }
        if (key === "eids_code") { setEidsCode(value); return }
        if (key === "eids_verified") { setEidsVerified(value); return }
        setFeature(key, value)
    }

    // Admin bu kategoriye "EİDS Yetki Doğrulama" modülünü eklediyse (bkz.
    // admin fieldModules.js "eids_verification") — sadece YENİ kayıtta
    // zorunlu (VehicleFormPage.jsx/RealEstateFormPage.jsx İLE AYNI karar,
    // bkz. handleSubmit/validateAndSubmit gate aşağıda).
    const hasEidsField = schema.some(sf => sf.type === "system_eids")

    // Varsayılan Değer tohumlama (2026-08-16, "Portföy Fiyatı & Hazır
    // Mesaj" modülü isteği: "içinde sonradan düzenlenebilir default olarak
    // hazır mesaj bulunsun") — SADECE yeni kayıt oluşturulurken (isEdit
    // false), şema yüklendiğinde BİR KEZ: text/textarea tipli, henüz boş
    // olan ve admin'in default_value belirlediği alanlar form.features'a
    // GERÇEKTEN yazılır (placeholder değil — kullanıcı hiç dokunmasa bile
    // kaydedilecek gerçek bir başlangıç metni). Kullanıcı üzerine yazarsa
    // artık kendi metni kalır, bu efekt tekrar çalışmaz (seededRef ile bir
    // kez).
    const [defaultsSeeded, setDefaultsSeeded] = useState(false)
    useEffect(() => {
        if (isEdit || defaultsSeeded || !schema.length) return
        const seeds = {}
        schema.forEach(f => {
            if ((f.type === "text" || f.type === "textarea") && f.default_value && !form.features?.[f.key]) {
                seeds[f.key] = f.default_value
            }
        })
        if (Object.keys(seeds).length) {
            setForm(f => ({ ...f, features: { ...f.features, ...seeds } }))
        }
        setDefaultsSeeded(true)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEdit, defaultsSeeded, schema])

    // bkz. GenericDemandPage.jsx'teki AYNI not — visible_if koşulu
    // sağlanmayan (şu an ekranda olmayan) alanlar zorunluluk/tamamlanma
    // sayaçlarına dahil edilmemeli.
    const visibleStatSchema = statSchema.filter(f => isFieldVisible(f, mergedValues))

    // 2026-11-28, Gökay: ilan başlığı/açıklaması için "AI ile Oluştur / Düzenle" — talep formundakiyle aynı
    // düğme. Girilen özelliklerden (plaka gibi kişisel/ayırt edici bilgiler hariç) metin üretir; başlık ya
    // da açıklama yazılmışsa onları temel alıp düzenler. Sunucu: POST /my-portfolio/ai-generate-text.
    const [generatingAi, setGeneratingAi] = useState(false)
    const handleAiGenerate = async () => {
        setGeneratingAi(true)
        try {
            const parts = buildFeatureParts(visibleStatSchema.filter(f => !/plaka|eids|tapu/i.test(f.key)), form.features)
            const res = await api.post("/my-portfolio/ai-generate-text", {
                category_name: category?.name || "",
                parts,
                title: form.title?.trim() || undefined,
                description: form.description?.trim() || undefined,
            })
            setTitleTouched(true)
            setForm(f => ({ ...f, title: res.data?.title || f.title, description: res.data?.description || f.description }))
            toast({ message: "Başlık ve açıklama yapay zeka ile hazırlandı — dilerseniz düzenleyebilirsiniz." })
        } catch (err) {
            toast({ message: err?.response?.data?.message || "Yapay zeka şu an yanıt veremedi; lütfen biraz sonra tekrar deneyin.", type: "error" })
        } finally {
            setGeneratingAi(false)
        }
    }
    const wizardActive = isSectionWizard(schema, category?.form_uses_steps)
    const totalFull = !isEdit && !!totalQuota?.full
    const limitReached = !isEdit && !!category && (category.can_add === false || totalFull)

    const [wizardStepInfo, setWizardStepInfo] = useState({ isWizard: false, currentStep: 1, totalSteps: 1 })
    const [jumpTo, setJumpTo] = useState(null)
    const isLastWizardStep = !wizardStepInfo.isWizard || wizardStepInfo.currentStep >= wizardStepInfo.totalSteps

    // Adım değişince formun başına kay (uzun adımdan sonra yeni adım üstten başlasın).
    const firstStepRender = useRef(true)
    useEffect(() => {
        if (firstStepRender.current) { firstStepRender.current = false; return }
        window.scrollTo({ top: 0, behavior: "smooth" })
    }, [wizardStepInfo.currentStep])

    // Otomatik başlık (satıcı dili): kullanıcı başlığa dokunana kadar seçimlerden güncellenir.
    useEffect(() => {
        if (isEdit || titleTouched || !category) return
        const t = buildSmartTitle(category.name, schema, { ...form.features, ...flattenCascadeFeatures(schema, form.features) }, catPathNames, { suffix: "" })
        if (t && t !== form.title) setForm(f => ({ ...f, title: t }))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(form.features), category?.id, titleTouched, catPathNames.join("|")])

    // "Benzerini ekle": aynı adrese yeni state ile gelindiğinde formu sıfırla, özellikleri taşı.
    const firstLocation = useRef(location.key)
    useEffect(() => {
        if (firstLocation.current === location.key || isEdit || !location.state?.copyFrom) return
        setCreated(null)
        setForm(f => ({ ...EmptyForm(f.category_id), features: { ...location.state.copyFrom } }))
        setTitleTouched(false)
        setEidsCode(""); setEidsVerified(false); setErrors({})
        window.scrollTo({ top: 0 })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.key])

    const setFeature = (key, value) => setForm(f => ({ ...f, features: { ...f.features, [key]: value } }))

    // 2026-11-16 (W70 Tapu bilgisiyle getir): TKGM sonucu ilana aktarılır — features.tapu_bilgisi
    // (herkese gösterilmez, bkz. PortfolioItem::visibleFeatures), konum parsel merkezine, ve
    // formda uyan alanlar doldurulur: alan/metrekare sayı alanı (min_/max_ hariç) ve seçenekleri
    // arasında nitelikle aynı adı taşıyan seçim alanı (ör. "Tarla").
    const isRealEstate = ["emlak", "gayrimenkul"].includes(category?.root_slug)
    // 2026-11-25 (Gökay): ada/parsel sorgusu yalnızca parselin kendisinin önemli olduğu
    // kategorilerde (arsa, arazi, tarla, bağ/bahçe, zeytinlik) — daire/işyeri gibi kat
    // mülkiyetli ilanlarda gösterilmez. Kategori adı ya da slug'ına bakılır.
    const PARCEL_CATS = /(arsa|arazi|tarla|bag|bağ|bahce|bahçe|zeytin)/i
    const showParcel = isRealEstate && PARCEL_CATS.test(`${category?.slug || ""} ${category?.name || ""}`)
    const applyParcel = r => {
        const n = s => String(s || "").toLocaleLowerCase("tr-TR").trim()
        const filled = []
        const patch = { tapu_bilgisi: { il: r.il, ilce: r.ilce, mahalle: r.mahalle, mahalle_id: r.mahalle_id, ada: r.ada, parsel: r.parsel, alan_m2: r.alan_m2, nitelik: r.nitelik, mevkii: r.mevkii, pafta: r.pafta, center: r.center, polygon: r.polygon } }
        ;(schema || []).forEach(f => {
            if (!f.key || form.features?.[f.key] != null && form.features?.[f.key] !== "") return
            const k = n(`${f.key} ${f.label}`)
            if (f.type === "number" && r.alan_m2 && /metrekare|m²|m2|alan/.test(k) && !/(^|_)(min|max)_/.test(f.key)) { patch[f.key] = Math.round(r.alan_m2); filled.push(f.label) }
            if ((f.type === "select" || f.type === "radio") && r.nitelik) {
                const o = (f.options || []).find(x => n(x && typeof x === "object" ? x.label : x) === n(r.nitelik))
                if (o) { patch[f.key] = o && typeof o === "object" ? (o.value ?? o.label) : o; filled.push(f.label) }
            }
        })
        setForm(f => ({ ...f, features: { ...f.features, ...patch }, ...(r.center ? { lat: r.center[0], lng: r.center[1] } : {}) }))
        toast({ message: `Tapu bilgisi eklendi${r.center ? ", konum parsele yerleştirildi" : ""}${filled.length ? ` · doldurulan: ${filled.join(", ")}` : ""}.` })
    }

    // Seçim sayfasından gelen değerler (2026-10-15, lib/selectionSteps.js) —
    // GenericDemandPage'deki AYNI URL ön-doldurma: alan key'i = sorgu adı,
    // kademeli alan JSON. Sadece yeni kayıtta.
    const [searchParams] = useSearchParams()
    useEffect(() => {
        if (isEdit || !category) return
        ;(category.form_schema || []).forEach(field => {
            if (!field.key || String(field.type || "").startsWith("system_") || !searchParams.has(field.key)) return
            const raw = searchParams.get(field.key)
            if (field.type === "cascade") {
                try { const obj = JSON.parse(raw); if (obj && typeof obj === "object" && !Array.isArray(obj)) setFeature(field.key, obj) } catch { /* yok say */ }
                return
            }
            if (field.type === "select" || field.type === "radio") {
                const allowed = (field.options || []).map(o => String(o && typeof o === "object" ? (o.value ?? o.label) : o))
                if (!allowed.includes(raw)) return
            }
            setFeature(field.key, raw)
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [category?.id, searchParams.toString()])
    // Seçim ekranında cevaplanan alanlar formda tekrar sorulmaz (SelectionSummary).
    const selection = useSelectionPrefill(category?.form_schema, searchParams, !isEdit && !!category)

    // bkz. dosya başı "Fotoğraf/Belge Galerisi" notu — sadece
    // portfolio_media_upload widget'ı eklenmişse (contextValues üzerinden)
    // kullanılır, create modunda itemId olmadığı için widget kendisi
    // "önce kaydedin" gibi bir uyarı gösterebilir (bkz. PortfolioMediaWidget
    // isEdit prop'u).
    const portfolioMediaContext = {
        itemId: id, itemTitle: form.title, isEdit,
        images, documents, onImagesChange: setImages, onDocumentsChange: setDocuments,
        moderationStatus, moderationNote, ownershipVerifiedAt,
        // Bu jenerik form /my-portfolio kayıtları üzerinde çalışıyor (bkz.
        // PortfolioCategoryPage.jsx'teki aynı basePath="/my-portfolio"
        // deseni) — agent.approved korumalı /agent/portfolio varsayılanı
        // buradaki onaysız/bireysel kullanıcılar için 403'e yol açardı.
        basePath: "/my-portfolio",
    }

    const validateAndSubmit = async () => {
        const e = {}
        visibleStatSchema.forEach(field => {
            if (!field.required) return
            if (!dynamicFieldHasValue(field, mergedValues[field.key])) e[field.key] = `${field.label} zorunludur.`
        })
        // 2026-12-03: sınır/biçim (eksi km, geçersiz plaka, m² aralığı…)
        visibleStatSchema.forEach(field => { const le = !e[field.key] && fieldLimitError(field, mergedValues[field.key], mergedValues); if (le) e[field.key] = le })
        if (!hasSystemTitle && !form.title.trim()) e.title = "Başlık boş bırakılamaz."
        // 2026-12-03, Gökay: kapora zorunlu
        if (!(Number(form.deposit_amount) > 0)) e.deposit_amount = "Opsiyon kaporası zorunludur."

        setErrors(e)
        if (Object.keys(e).length > 0) {
            toast({ message: Object.values(e)[0], type: "error" })
            return
        }

        // EİDS — kod girilmiş olması yetmez, "Doğrula"ya basılıp sunucudan
        // verified: true dönmüş olması gerekir (bkz. yukarıdaki required
        // kontrolü sadece BOŞ olup olmadığına bakar). VehicleFormPage.jsx/
        // RealEstateFormPage.jsx İLE AYNI karar: sadece YENİ kayıtta zorunlu.
        if (hasEidsField && !isEdit && !eidsVerified) {
            toast({ message: "İlanı yayınlamadan önce EİDS yetki kodunu doğrulamanız gerekiyor.", type: "error" })
            return
        }

        setSaving(true)
        try {
            // bkz. _shared/useDemandForm.js submit() — talep (müşteri) tarafı
            // cascade alanlarını (marka/model/donanım, il/ilçe vb.) GÖNDERMEDEN
            // ÖNCE flatten_key'e göre düz "features" anahtarlarına da açıyordu
            // (flattenCascadeFeatures), bu sayfa (galeri/uzman portföy formu)
            // BUNU HİÇ YAPMIYORDU — PortfolioMatcher (pf['marka']/pf['model']/
            // pf['yil']) ve fiyat benchmark endpoint'leri (features->marka,
            // features->il vb.) DÜZ anahtar bekliyor; cascade değeri sadece
            // nested obje olarak kalınca (features.marka_model_donanim.marka)
            // bu okumalar sessizce boş dönüyordu — eşleştirme/benchmark hiç
            // çalışmıyordu. Gökay'ın "Yıl"ı cascade'e taşıma isteği üzerine
            // (2026-08-12) fark edildi, burada düzeltildi.
            const payload = {
                ...form,
                features: { ...form.features, ...flattenCascadeFeatures(schema, form.features) },
                // EİDS — backend PortfolioController::store() bu kodu SUNUCU
                // TARAFINDA yeniden doğruluyor (client'taki "doğrulandı"
                // bilgisine güvenilmez), update() bu alanı hiç kullanmıyor.
                ...(hasEidsField && !isEdit ? { eids_code: eidsCode } : {}),
            }
            if (isEdit) {
                const res = await api.put(`/my-portfolio/${id}`, payload)
                toast({ message: res.data?.message || "Güncellendi." })
                navigate(`/portfolio/${categorySlug}`)
                return
            } else {
                // DİKKAT: "/portfolio" DEĞİL — kayıtlı route "/my-portfolio"
                // (bkz. routes/api.php Route::prefix('my-portfolio'), aynı
                // desen aşağıdaki isEdit dalında ve yukarıdaki available-
                // categories çağrısında zaten kullanılıyordu). Düz "/portfolio"
                // hiç tanımlı bir endpoint değildi — "The route api/portfolio
                // could not be found" hatasının kaynağı buydu.
                const res = await api.post("/my-portfolio", payload)
                setCreated({ item: res.data?.data, matching: res.data?.matching_demands ?? null })
                window.scrollTo({ top: 0, behavior: "smooth" })
            }
        } catch (err) {
            const msg = err.response?.data?.message ||
                Object.values(err.response?.data?.errors || {})[0]?.[0] ||
                "İşlem başarısız."
            toast({ message: msg, type: "error" })
        } finally {
            setSaving(false)
        }
    }

    if (categoryLoading || itemLoading) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    if (notFound || !category) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex-1 flex items-center justify-center px-4">
                    <div className="max-w-sm w-full bg-white rounded-lg shadow-sm p-6 text-center">
                        <AlertCircle size={22} className="text-amber-500 mx-auto mb-2" />
                        <p className="text-emph font-bold text-gray-700">Kayıt bulunamadı</p>
                        <p className="text-meta text-gray-500 mt-1">Bu kategori/kayıt kaldırılmış ya da erişiminiz olmayabilir.</p>
                        <button onClick={() => navigate("/portfolio")}
                                className="mt-4 inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-ink px-4 py-2 rounded-lg text-meta font-semibold transition-all">
                            Portföye Dön
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    const requiredVisible = visibleStatSchema.filter(f => f.required)
    const requiredDone = requiredVisible.filter(f => dynamicFieldHasValue(f, mergedValues[f.key])).length
    const progress = requiredVisible.length ? Math.round(requiredDone / requiredVisible.length * 100) : 100
    const quotaText = isEdit ? null
        : category.root_limit != null ? `${category.root_name} hakkınız: ${category.root_used}/${category.root_limit}`
        : category.limit != null ? `${category.name}: ${category.current}/${category.limit} ilan`
        : null
    // Admin'in eklediği ek widget'lar (ör. fotoğraf/belge galerisi) — sol/sağ sütun kalktığı için formun altında.
    const extraWidgets = [...(category.left_widgets || []), ...(category.right_widgets || [])].filter(w => w.type !== "form_progress_summary")
    const cover = form.features?.fotograflar?.[0]?.url || images?.[0]?.url

    if (created) {
        const rootSlug = category.root_slug === "gayrimenkul" ? "emlak" : category.root_slug
        return (
            <div className="min-h-screen font-sans text-gray-800 flex flex-col">
                <Header />
                <main className={`max-w-[640px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                    <section className="bg-white rounded-lg shadow-sm p-6 sm:p-8 text-center">
                        <div className="w-14 h-14 rounded-full bg-green-50 text-green-600 flex items-center justify-center mx-auto"><CheckCircle size={28} /></div>
                        <h1 className="text-[20px] font-bold text-gray-900 mt-4">İlanınız kaydedildi</h1>
                        <p className="text-body text-gray-600 mt-1">“{created.item?.title || form.title}”{created.item?.moderation_status === "pending" ? " — kısa bir kontrolden sonra yayına alınır." : " portföyünüzde."}</p>
                        {created.matching != null && (
                            <div className={`mt-6 rounded-lg p-4 text-left flex items-center gap-3 ${created.matching > 0 ? "bg-purple-50" : "bg-gray-50"}`}>
                                <span className="w-10 h-10 rounded-lg bg-white text-purple-700 flex items-center justify-center shrink-0"><Sparkle size={18} /></span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-emph font-semibold text-gray-900">
                                        {created.matching > 0 ? `Şu an ilanınıza uyan ${created.matching} talep var` : "Şu an uyan bir talep yok"}
                                    </span>
                                    <span className="block text-meta text-gray-600">
                                        {created.matching > 0 ? "Alıcılara hemen teklif verebilirsiniz." : "Uyan bir talep açıldığında size bildirim gelir."}
                                    </span>
                                </span>
                                {created.matching > 0 && (
                                    <Link to={`/market?kategori=${rootSlug}`} className="shrink-0 h-9 inline-flex items-center px-3 rounded-md bg-brand hover:bg-brand-hover !text-ink text-meta font-semibold">Talepleri gör</Link>
                                )}
                            </div>
                        )}
                        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <Link to={`/portfolio/${categorySlug}`} className="h-10 inline-flex items-center justify-center rounded-lg border border-gray-300 hover:border-gray-400 text-body font-semibold text-gray-700">Portföyüme dön</Link>
                            <button type="button" onClick={() => navigate(`/portfolio/${categorySlug}/add`, { replace: true, state: { copyFrom: form.features && Object.fromEntries(Object.entries(form.features).filter(([k]) => !/foto|eksper_raporu_dosya|plaka/i.test(k))) } })}
                                    className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 hover:border-gray-400 text-body font-semibold text-gray-700"><Copy size={14} /> Benzerini ekle</button>
                            <Link to="/ilan-ver" className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover !text-ink text-body font-semibold"><Plus size={14} /> Yeni ilan</Link>
                        </div>
                    </section>
                </main>
                <Footer />
            </div>
        )
    }

    // 2026-11-28, Gökay: ilan formu da talep formu gibi 3 sütunlu (DemandLayout): solda ilan menüsü,
    // ortada form, sağda "İlanınızı tamamlayın" + canlı önizleme. Üst şeritte ilan hakkı + kategori değiştir.
    const checks = requiredVisible.map(f => ({
        ok: dynamicFieldHasValue(f, mergedValues[f.key]),
        label: `${f.label} girildi`,
        warn: `${f.label} bekleniyor`,
    }))
    const priceText = form.price ? `${Number(String(form.price).replace(/\D/g, "")).toLocaleString("tr-TR")} ₺` : "Fiyat girilmedi"

    return (
        <DemandLayout
            breadcrumb={`${category.name} ${isEdit ? "ilanını düzenle" : "ilanı ekle"}`}
            onBack={() => navigate(`/portfolio/${categorySlug}`)}
            stripBackLabel="Portföyüm"
            stripActions={<>
                {quotaText && <span className="text-meta font-medium text-gray-700 bg-white rounded-md border border-gray-300 px-2.5 h-9 inline-flex items-center">{quotaText}</span>}
                {!isEdit && <Link to="/ilan-ver" className={stripButtonClass}>Kategori değiştir</Link>}
            </>}
            centerSpan={8}
            left={
                <>
                    <BuyIntentMenu />
                    <div className="bg-white rounded-lg shadow-sm p-4">
                        <div className="flex items-start gap-3">
                            <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
                                <ShieldCheck size={16} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-body font-semibold text-gray-900">Uygun alıcılarla eşleşir</p>
                                <p className="text-meta text-gray-600 leading-relaxed mt-0.5">
                                    İlanınız onaylandıktan sonra vitrinde yayınlanır ve {category.name} arayan alıcıların taleplerine bu ilanla teklif verebilirsiniz.
                                </p>
                            </div>
                        </div>
                    </div>
                </>
            }
            form={
                <div className={wizardActive ? "px-6 pb-6 space-y-5" : "p-6 space-y-5"}>
                        {isEdit && moderationStatus && moderationStatus !== "approved" && (
                            <div className={`mt-4 rounded-lg p-3 text-body ${moderationStatus === "rejected" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
                                {moderationStatus === "rejected" ? <>Bu ilan reddedildi{moderationNote ? `: ${moderationNote}` : "."} Düzenleyip tekrar kaydedebilirsiniz.</> : "Bu ilan inceleniyor; onaylanınca yayına alınır."}
                            </div>
                        )}
                        {isEdit && moderationStatus === "approved" && (review.pending || review.images > 0) && (
                            <div className="mt-4 rounded-lg p-3 text-body bg-amber-50 text-amber-900" role="status">
                                <strong>Değişiklikleriniz onay bekliyor.</strong> Onaylanana kadar ilanınızın önceki hali yayında kalır ve bu ilanla yeni teklif veremezsiniz.
                                {review.images > 0 && <> Onay bekleyen fotoğraf: {review.images}.</>} Aşağıda gördüğünüz, onaya gönderdiğiniz haldir.
                            </div>
                        )}
                        {isEdit && moderationStatus === "approved" && !review.pending && review.images === 0 && review.note && (
                            <div className="mt-4 rounded-lg p-3 text-body bg-red-50 text-red-800" role="status">
                                Son yaptığınız değişiklik onaylanmadı: {review.note}. İlanınız önceki haliyle yayında.
                            </div>
                        )}
                        {isEdit && moderationStatus === "approved" && !review.pending && review.images === 0 && !review.note && (
                            <p className="mt-4 text-meta text-gray-500">Yayındaki ilanda başlık, açıklama veya özellik değişiklikleri onaydan sonra yayına girer; fiyat ve durum değişiklikleri hemen uygulanır.</p>
                        )}
                        {limitReached && (
                            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-2.5" role="status">
                                <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                                <p className="text-body text-amber-900 leading-relaxed">
                                    {category.root_limit != null && category.root_used >= category.root_limit
                                        ? <>Bireysel hesapla <strong>{category.root_name}</strong> kategorisinde {category.root_limit} aktif ilanınız olabilir. Yeni ilan için mevcut ilanınızı kaldırın ya da satıldı olarak işaretleyin.</>
                                        : totalFull
                                            ? <>Hesabınızda en fazla <strong>{totalQuota.limit}</strong> aktif ilan olabilir ({totalQuota.used}/{totalQuota.limit}).</>
                                            : <>Bu kategoride ilan hakkınız ({category.limit}) doldu. Bir ilanınızı kaldırın, satıldı olarak işaretleyin ya da <Link to="/abonelik" className="underline font-semibold">paketinizi yükseltin</Link>.</>}
                                </p>
                            </div>
                        )}

                        {subcategories.length > 0 && (
                            <div className="pt-5">
                                <label htmlFor="pf-subcategory" className="text-meta font-medium text-gray-700 block mb-1.5">
                                    Kategori <span className="text-red-500">*</span>
                                </label>
                                <div className="relative w-full">
                                    <select id="pf-subcategory" value={category?.id || ""} disabled={isEdit} onChange={e => selectSubcategory(e.target.value)}
                                            className="w-full appearance-none min-h-[40px] px-3 pr-8 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-500 text-body text-gray-900 rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-purple-200 disabled:bg-gray-50 disabled:text-gray-500">
                                        {subcategories.map(cat => (
                                            <option key={cat.id} value={cat.id} disabled={cat.can_add === false && category?.id !== cat.id}>
                                                {cat.label || cat.name}{cat.can_add === false && category?.id !== cat.id ? " — hak dolu" : ""}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>
                        )}

                        {showParcel && (!wizardStepInfo.isWizard || wizardStepInfo.currentStep === 1) && (
                            <ParcelLookupWidget onApply={applyParcel} applied={form.features?.tapu_bilgisi || null}
                                                province={form.features?.il || form.features?.konum?.il} />
                        )}

                        {schema.length > 0 && (
                            <div className={wizardActive ? "" : "pt-1"}>
                                <DynamicCategoryFields header={selection.items.length > 0 ? <SelectionSummary items={selection.items} onChange={selection.showAll} /> : null} schema={selection.filterSchema(schema)} values={mergedValues} onChange={mergedOnChange} errors={errors} formId={category.form_id}
                                                       useSteps={!!category.form_uses_steps} onStepChange={setWizardStepInfo} stepBarFullBleed collapseOptional stickyNav
                                                       hideNavOnLastStep jumpToStep={jumpTo} onAiGenerate={handleAiGenerate} generatingAi={generatingAi} />
                            </div>
                        )}

                        <FormWidgets widgets={category.middle_widgets} categoryId={category.id} contextValues={{ portfolioMedia: portfolioMediaContext }} />

                        {isLastWizardStep && (
                            <>
                                <FormWidgets widgets={extraWidgets} categoryId={category.id} contextValues={{ portfolioMedia: portfolioMediaContext }} />

                                {/* 2026-11-28: konum uyarıları tek kutuda (bkz. ListingLocationField · StoreLocationNotice);
                                    bireysel satıcıda "mağaza" ifadesi kullanılmaz. */}
                                <ListingLocationField
                                    mode={category?.location_mode}
                                    isAgent={isAgent}
                                    value={form.lat != null ? { lat: form.lat, lng: form.lng } : null}
                                    onChange={v => setForm(f => ({ ...f, lat: v?.lat ?? null, lng: v?.lng ?? null }))}
                                    province={form.features?.il || form.features?.konum?.il}
                                />

                                {/* 2026-11-27: varsayılan opsiyon günü + kapora (teklif verirken otomatik gelir) */}
                                <DepositFields optionDays={form.option_days} depositAmount={form.deposit_amount} price={form.price}
                                               hint="Bu ilanla teklif verirken varsayılan olarak gelir; her teklifte değiştirebilirsiniz. Kapora zorunludur."
                                               required error={errors.deposit_amount}
                                               onChange={v => { setForm(f => ({ ...f, ...v })); if (errors.deposit_amount) setErrors(p => { const n = { ...p }; delete n.deposit_amount; return n }) }} />

                                <div className="pt-4 border-t border-gray-100 flex items-center gap-3">
                                    {/* Son adımda tek düğme satırı: Geri (önceki adım) | Yayınla */}
                                    <button type="button" onClick={() => wizardStepInfo.isWizard && wizardStepInfo.currentStep > 1 ? setJumpTo({ step: wizardStepInfo.currentStep - 1 }) : navigate(`/portfolio/${categorySlug}`)}
                                            className="flex-shrink-0 flex items-center justify-center gap-1.5 border border-gray-300 hover:border-gray-400 text-gray-700 px-5 min-h-[44px] rounded-lg text-body font-semibold">
                                        <ArrowLeft size={14} /> {wizardStepInfo.isWizard && wizardStepInfo.currentStep > 1 ? "Geri" : "Vazgeç"}
                                    </button>
                                    <button type="button" onClick={validateAndSubmit} disabled={saving || limitReached || (hasEidsField && !isEdit && !eidsVerified)}
                                            className="flex-1 flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover disabled:opacity-50 text-ink min-h-[44px] rounded-lg text-body font-semibold shadow-sm">
                                        {saving
                                            ? <><Loader2 size={15} className="animate-spin" /> Kaydediliyor...</>
                                            : <><CheckCircle size={15} /> {isEdit ? "Değişiklikleri kaydet" : "İlanı yayınla"}</>}
                                    </button>
                                </div>
                                {hasEidsField && !isEdit && !eidsVerified && (
                                    <p className="text-meta text-gray-500 -mt-2 text-center">Yayınlamak için EİDS kodunu doğrulayın.</p>
                                )}
                            </>
                        )}
                </div>
            }
            right={
                <RightPanel
                    completeTitle="İlanınızı tamamlayın" readyTitle="İlanınız hazır" readyText="Tüm zorunlu bilgiler girildi, yayınlayabilirsiniz."
                    pendingText="Zorunlu alanlar tamamlanınca ilanınızı yayınlayabilirsiniz."
                    summaryTitle="İlan önizleme"
                    checks={checks}
                    summary={(
                        <div className="flex items-center gap-3">
                            <span className="w-16 h-16 rounded-md bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                                {cover ? <img src={cover} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={18} className="text-gray-400" aria-hidden="true" />}
                            </span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-body font-semibold text-gray-900 truncate">{form.title || `${category.name} ilanı`}</span>
                                <span className="block text-body text-gray-900 font-bold tabular-nums mt-0.5">{priceText}</span>
                                <span className="block text-meta text-gray-600">{category.name}</span>
                            </span>
                        </div>
                    )}
                    tipsTitle="İpuçları"
                    tips={[
                        { icon: <Sparkle size={14} />, text: "Gerçek fotoğraflar ve eksiksiz özellikler, ilanınızın daha çok talep ile eşleşmesini sağlar." },
                    ]}
                />
            }
        />
    )
}
