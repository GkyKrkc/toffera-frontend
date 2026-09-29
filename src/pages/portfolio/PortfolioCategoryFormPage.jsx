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
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { Package, CheckCircle, Loader2, AlertCircle, ShieldCheck, ChevronDown, ArrowLeft } from "lucide-react"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { useToast } from "@/components/ui/Toast"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import FormWidgets from "@/components/category/FormWidgets"
import DynamicCategoryFields, { dynamicFieldHasValue, isSectionWizard, isFieldVisible, findCategoryBySlug, flattenCascadeFeatures } from "@/components/category/DynamicCategoryFields"
import Header from "@/components/layout/Header"

// EİDS (Elektronik İlan Doğrulama Sistemi) — 2026-08-19, Gökay: "hazır
// modüller içine bunu eklememişsin". VehicleFormPage.jsx/RealEstateFormPage.jsx
// İLE AYNI karar: kod/doğrulama durumu form.features İÇİNDE DEĞİL, ayrı
// local state'te tutulur (yeni bir kayıt her açılışta sıfırdan doğrulanmalı,
// features gibi taslak olarak tutulmamalı). Sadece admin bu kategoriye
// "EİDS Yetki Doğrulama" (system_eids) modülünü eklemişse mergedValues/
// mergedOnChange köprüsü üzerinden DynamicCategoryFields'a bağlanır — bkz.
// aşağıdaki hasEidsField/mergedValues.

function SectionHeader({ children }) {
    return <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-3 pb-2 border-b border-gray-100">{children}</p>
}

function EmptyForm(categoryId) {
    return { category_id: categoryId, title: "", description: "", price: "", district: "", features: {} }
}

export default function PortfolioCategoryFormPage() {
    const { categorySlug, id } = useParams()
    const navigate = useNavigate()
    const toast = useToast()
    const isEdit = !!id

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

    const [form, setForm] = useState(EmptyForm(null))
    const [errors, setErrors] = useState({})
    const [saving, setSaving] = useState(false)

    // Fotoğraf/Belge Galerisi widget'ı için (bkz. dosya başı notu) — sadece
    // edit modunda (kayıt zaten var) anlamlı, create modunda item.id henüz
    // yok.
    const [images, setImages] = useState([])
    const [documents, setDocuments] = useState([])
    const [moderationStatus, setModerationStatus] = useState(null)
    const [moderationNote, setModerationNote] = useState(null)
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
            const node = findCategoryBySlug(tree || [], categorySlug)
            if (node?.children?.length) {
                // Kök/grup kategori — alt kategoriyi SAYFA İÇİNDE seçtir.
                const childIds = new Set(node.children.map(c => c.id))
                const opts = avail.filter(c => childIds.has(c.parent_id))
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
                    features: item.features || {},
                })
                setImages(item.images || [])
                setDocuments(item.documents || [])
                setModerationStatus(item.moderation_status || null)
                setModerationNote(item.moderation_note || null)
                setOwnershipVerifiedAt(item.ownership_verified_at || null)
                setEidsCode(item.eids_code || "")
                setEidsVerified(!!item.eids_verified)
            })
            .catch(() => setNotFound(true))
            .finally(() => setItemLoading(false))
    }, [isEdit, id])

    const schema = category?.form_schema || []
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
        if (key === "title") { setForm(f => ({ ...f, title: value })); return }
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
    const wizardActive = isSectionWizard(schema, category?.form_uses_steps)
    const limitReached = category && category.limit !== null && category.current >= category.limit && !isEdit

    const [wizardStepInfo, setWizardStepInfo] = useState({ isWizard: false, currentStep: 1, totalSteps: 1 })
    const isLastWizardStep = !wizardStepInfo.isWizard || wizardStepInfo.currentStep >= wizardStepInfo.totalSteps

    const setFeature = (key, value) => setForm(f => ({ ...f, features: { ...f.features, [key]: value } }))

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
        if (!hasSystemTitle && !form.title.trim()) e.title = "Başlık boş bırakılamaz."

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
                await api.put(`/my-portfolio/${id}`, payload)
                toast({ message: "Güncellendi." })
            } else {
                // DİKKAT: "/portfolio" DEĞİL — kayıtlı route "/my-portfolio"
                // (bkz. routes/api.php Route::prefix('my-portfolio'), aynı
                // desen aşağıdaki isEdit dalında ve yukarıdaki available-
                // categories çağrısında zaten kullanılıyordu). Düz "/portfolio"
                // hiç tanımlı bir endpoint değildi — "The route api/portfolio
                // could not be found" hatasının kaynağı buydu.
                await api.post("/my-portfolio", payload)
                toast({ message: "Portföy kalemi eklendi." })
            }
            navigate(`/portfolio/${categorySlug}`)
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
                    <div className="max-w-sm w-full bg-white border border-gray-200 rounded-sm shadow-sm p-6 text-center">
                        <AlertCircle size={22} className="text-amber-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-gray-700">Kayıt bulunamadı</p>
                        <p className="text-xs text-gray-400 mt-1">Bu kategori/kayıt kaldırılmış ya da erişiminiz olmayabilir.</p>
                        <button onClick={() => navigate("/portfolio")}
                                className="mt-4 inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-all">
                            Portföye Dön
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    const filledDynamicCount = visibleStatSchema.filter(field => dynamicFieldHasValue(field, mergedValues[field.key])).length

    return (
        <DemandLayout
            breadcrumb={`${category.name} — ${isEdit ? "Düzenle" : "Yeni Ekle"}`}
            panelLabel="Portföy"
            panelHref="/portfolio"
            centerSpan={category.right_widgets?.length > 0 ? 8 : 12}
            left={
                <>
                    <div className="bg-white border border-gray-200 rounded-sm overflow-hidden shadow-sm">
                        <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                            <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">{category.name}</h2>
                            <p className="text-[10px] font-medium text-gray-500 mt-0.5 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                                {isEdit ? "Kaydı düzenliyorsunuz" : "Portföyünüze ekliyorsunuz"}
                            </p>
                        </div>
                        <div className="p-4 flex items-start gap-2.5">
                            <ShieldCheck size={16} className="text-purple-500 flex-shrink-0 mt-0.5" />
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                Bu kayıt portföyünüze eklenir; kriterlerine uyan taleplerde otomatik olarak alıcılara gösterilir.
                            </p>
                        </div>
                        {category.limit !== null && (
                            <div className="px-4 pb-4 -mt-1">
                                <p className="text-[10px] font-bold text-gray-400">{category.current}/{category.limit} kullanıldı.</p>
                            </div>
                        )}
                    </div>
                    <FormWidgets widgets={category.left_widgets} categoryId={category.id} contextValues={{ portfolioMedia: portfolioMediaContext }} />
                </>
            }
            form={
                <>
                    <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                        <h1 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5 text-purple-600" /> {category.name} {isEdit ? "— Düzenle" : "— Yeni Ekle"}
                        </h1>
                        <p className="text-[10px] font-medium text-gray-500 mt-0.5 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                            Portföy kaydının detaylarını girin
                        </p>
                    </div>

                    <div className={wizardActive ? "px-6 pb-6 space-y-5" : "p-6 space-y-5"}>
                        {limitReached && (
                            <div className="bg-amber-50 border border-amber-200 rounded-sm p-4 flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                    Bu kategoride portföy limitinize ({category.limit}) ulaştınız. Kaydetmek için mevcut bir kaydı silmeniz ya da üyelik planınızı yükseltmeniz gerekir.
                                </p>
                            </div>
                        )}

                        {/* Faz 2 — bkz. dosya başı not: sadece :categorySlug bir
                            kök/grup kategoriyse görünür (bugün platformda yok,
                            Faz 3 hazırlığı). VehicleFormPage.jsx'teki "Araç
                            Kategorisi" seçiciyle AYNI görsel desen. */}
                        {subcategories.length > 0 && (
                            <div>
                                <SectionHeader>{groupNode?.name?.toUpperCase() || "KATEGORİ"}</SectionHeader>
                                <div className="mb-1">
                                    <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500 block mb-1.5">
                                        Alt Kategori <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative w-full max-w-lg">
                                        <select
                                            value={category?.id || ""}
                                            disabled={isEdit}
                                            onChange={e => selectSubcategory(e.target.value)}
                                            className="w-full appearance-none px-3 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 focus:border-purple-400 text-xs font-medium text-gray-700 rounded outline-none cursor-pointer transition-all focus:bg-white focus:ring-1 focus:ring-purple-400 disabled:opacity-60 disabled:cursor-not-allowed">
                                            {subcategories.map(cat => {
                                                const full = cat.limit !== null && cat.current >= cat.limit && category?.id !== cat.id
                                                return (
                                                    <option key={cat.id} value={cat.id} disabled={full}>
                                                        {cat.name}{cat.limit !== null ? ` (${cat.current}/${cat.limit})` : ""}{full ? " — limit doldu" : ""}
                                                    </option>
                                                )
                                            })}
                                        </select>
                                        <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {schema.length > 0 && (
                            <div>
                                {!wizardActive && <SectionHeader>{category.name.toUpperCase()} ÖZELLİKLERİ</SectionHeader>}
                                <DynamicCategoryFields schema={schema} values={mergedValues} onChange={mergedOnChange} errors={errors} formId={category.form_id} useSteps={!!category.form_uses_steps} onStepChange={setWizardStepInfo} stepBarFullBleed />
                            </div>
                        )}

                        <FormWidgets widgets={category.middle_widgets} categoryId={category.id} contextValues={{ portfolioMedia: portfolioMediaContext }} />

                        {/* Başlık/Açıklama — bilerek EN SONDA (kullanıcı isteği):
                            eskiden sihirbazın ÜSTÜNDE, hep sabit görünüyordu;
                            bespoke VehicleFormPage.jsx'teki eski akışta bu alanlar SON
                            adımdaydı (bkz. o dosyanın "Adım 3: Fiyat & Yayın" notu) —
                            burada da aynı desene dönüldü: sihirbazsız (tek sayfa)
                            kategorilerde isLastWizardStep zaten hep true olduğu için
                            sadece EN ALTA taşınmış olur, çok adımlı sihirbazlarda ise
                            SADECE son adımda görünür.
                            NOT (2026-08-14): burada eskiden sabit bir "FİYAT & KONUM"
                            (Fiyat TL + İlçe) bölümü de vardı — Gökay'ın isteğiyle
                            kaldırıldı, çünkü bu jenerik (dinamik şemalı) kategorilerde
                            fiyat/konum zaten kategoriye özgü dinamik alanlarla (bkz.
                            schema, DynamicCategoryFields) karşılanıyor, sabit alan
                            gereksiz tekrar yaratıyordu. `form.price`/`form.district`
                            state'te ve payload'da BİLEREK bırakıldı (geriye dönük
                            uyumluluk — eski kayıtların değeri düzenlerken kaybolmasın),
                            sadece giriş alanları kaldırıldı. */}
                        {isLastWizardStep && (
                            <>
                                {/* Sabit Başlık & Açıklama bloğu KALDIRILDI (2026-08-14,
                                    Gökay'ın ikinci isteği — "kaldır demiştim, dinamik olarak
                                    adminden eklenebilsin", eski koşullu fallback YETERSİZ
                                    bulundu). Artık BAŞLIK/AÇIKLAMA girişi SADECE admin bu
                                    kategori formuna "Başlık & Açıklama" hazır modülünü (bkz.
                                    admin fieldModules.js "title_description") eklediyse
                                    mümkün — o zaman aynı alanlar DynamicCategoryFields
                                    içinde, admin'in belirlediği konum/genişlikte GERÇEK form
                                    elemanı olarak render edilir (bkz. yukarıdaki
                                    mergedValues/mergedOnChange köprüsü). Admin modülü henüz
                                    eklemediyse form.title/form.description boş kalır ve
                                    validateAndSubmit aşağıdaki "Başlık boş bırakılamaz"
                                    hatasını verir — kategori sahibi admin'den modülü eklemesini
                                    istemeli (bilerek fallback YOK, kullanıcının isteği bu). */}

                                {/* Geri + Portföye Ekle — Gökay'ın ekran görüntüsündeki
                                    yerleşim (2026-08-14): iki buton yan yana, Geri sol/dar/
                                    outline, kaydet sağ/geniş/yeşil — eskiden tek başına tam
                                    genişlikte olan kaydet butonunun yanına eklendi. "Geri"
                                    kategori listesine döner (navigate hedefi, başarılı
                                    kayıttaki YÖNLENDİRMEYLE AYNI: /portfolio/:categorySlug) —
                                    kaydedilmemiş değişiklik uyarısı YOK (bilerek basit
                                    tutuldu, diğer sayfalarda da böyle bir onay yok). */}
                                <div className="pt-4 border-t border-gray-100 flex items-center gap-3">
                                    <button type="button" onClick={() => navigate(`/portfolio/${categorySlug}`)}
                                            className="flex-shrink-0 flex items-center justify-center gap-1.5 border border-gray-200 hover:border-gray-300 text-gray-600 hover:text-gray-900 px-5 py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        <ArrowLeft size={15} /> Geri
                                    </button>
                                    <button type="button" onClick={validateAndSubmit} disabled={saving || limitReached || (hasEidsField && !isEdit && !eidsVerified)}
                                            className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm">
                                        {saving
                                            ? <><Loader2 size={15} className="animate-spin" /> Kaydediliyor...</>
                                            : <><CheckCircle size={15} /> {isEdit ? "Değişiklikleri Kaydet" : "Portföye Ekle"}</>}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </>
            }
            right={
                category.right_widgets?.length > 0 &&
                <FormWidgets
                    widgets={category.right_widgets}
                    categoryId={category.id}
                    contextValues={{
                        // bkz. GenericDemandPage.jsx'teki AYNI dönüşüm notu —
                        // "Kayıt Özeti" + "Form Tamamlanma Oranı" paneli artık
                        // form_progress_summary hazır widget'ı, contextValues
                        // ile besleniyor.
                        portfolioMedia: portfolioMediaContext,
                        summaryTitle: "Kayıt Özeti",
                        summary: (
                            <>
                                <p className="text-xs font-bold text-purple-950 truncate">{form.title || `${category.name} Kaydı`}</p>
                                <p className="text-[10px] text-purple-700 font-medium">
                                    {form.price ? `Fiyat: ${Number(form.price).toLocaleString("tr-TR")} ₺` : "Fiyat belirtilmedi"}
                                </p>
                                {visibleStatSchema.length > 0 && (
                                    <p className="text-[10px] text-purple-700 font-medium">{filledDynamicCount}/{visibleStatSchema.length} özellik dolduruldu</p>
                                )}
                            </>
                        ),
                        checks: [
                            { ok: !!form.title.trim(), label: "Başlık girildi", warn: "Başlık girilmedi" },
                            ...visibleStatSchema.filter(sf => sf.required).map(sf => ({
                                ok: dynamicFieldHasValue(sf, mergedValues[sf.key]),
                                label: `${sf.label} dolduruldu`,
                                warn: `${sf.label} dolduruldu`,
                            })),
                        ],
                    }}
                />
            }
        />
    )
}
