// ─────────────────────────────────────────────────────────────
// GenericDemandPage.jsx
// Route: /demands/create/:categorySlug
//
// "vehicle" / "real_estate" DIŞINDAKİ tüm YAPRAK kategoriler (ör.
// Elektronik > Cep Telefonu, Klavye) buraya düşer. Kategorinin admin
// panelinde (Filament CategoryResource → "Form Alanları") tanımlanan
// form_schema'sı DynamicCategoryFields ile otomatik render edilir —
// böylece her yaprak kategori kendi özel alanlarını toplar.
//
// Aynı form_schema + aynı DynamicCategoryFields, portföy tarafında da
// (PortfolioCategoryPage.jsx) kullanılıyor — talep ile portföy aynı
// alanları topladığı için uzmanlar teklif verirken birebir kıyaslanabilir.
//
// Ortak state/submit akışı için _shared/useDemandForm.js kullanılır
// (aynı /buyer/demands endpoint'i, aynı budget/duration mantığı — sadece
// kategoriye özel alanlar burada dinamik).
//
// NOT: "Minimum Eşleşme Oranı" (talep sahibinin önceden bir minimum
// eşleşme yüzdesi belirlemesi) özelliği tamamen kaldırıldı — talep sahibi
// zaten gelen her teklifte gerçek eşleşme yüzdesini görüyor, ayrıca bir
// eşik istemek gereksiz bulundu (bkz. backend DynamicForm model
// dokümanı).
// ─────────────────────────────────────────────────────────────
import { fieldLimitError } from "@/lib/fieldLimits"
import { useState, useEffect, useMemo } from "react"
import { useParams, useNavigate, useSearchParams } from "react-router-dom"
import {
    Send, Loader2, AlertCircle, Info, ShieldCheck, Sparkles, ChevronRight, ArrowLeft, Tag,
} from "lucide-react"
import { findDealNode } from "@/components/widgets/IntentCategoryCard.jsx"
import { getCategories } from "@/lib/apiCache"
import { useDemandForm } from "@/pages/demands/_shared/useDemandForm"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import DemandSuccess from "@/pages/demands/_shared/DemandSuccess"
import SelectionSummary, { useSelectionPrefill } from "@/components/category/SelectionSummary"
import DynamicCategoryFields, { dynamicFieldHasValue, isSectionWizard, buildAutoTitleDescription, buildTitleFromTemplate, isFieldVisible } from "@/components/category/DynamicCategoryFields"
import FormWidgets from "@/components/category/FormWidgets"
import Header from "@/components/layout/Header"
import BuyIntentMenu from "@/components/home/BuyIntentMenu"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import DraftResumeWidget from "@/components/widgets/DraftResumeWidget.jsx"

// 2026-09-29, Gökay: "talep sayfasının tasarımı ana sayfadaki style yapısı
// ile uyumlu olsun — sol taraftaki butonlar, orta sayfadaki formlar, fontlar
// vs hepsi anasayfa ile bütünlük içinde olsun". Bu sayfada yapılanlar:
//   - Sol sütun: Anasayfa'nın sol üstündeki AYNI BuyIntentMenu (Talep
//     Oluştur + Vasıta/Gayrimenkul Arıyorum) + altında sadeleşmiş kategori
//     bilgi kartı (bg-white rounded-lg shadow-sm — Anasayfa kategori menüsü
//     kartıyla aynı; gri başlık şeridi + BÜYÜK HARF kaldırıldı).
//   - Form başlığı: 12px BÜYÜK HARF gri şerit kaldırıldı; aynı gün ikinci
//     turda görünür başlık tamamen kalktı, kart adım çubuğuyla başlıyor
//     (bkz. JSX'teki sr-only h1 notu).
//   - Gönder butonu: yeşil + BÜYÜK HARF → Anasayfa'daki "Talep Oluştur"
//     ile aynı purple-700 birincil buton; alttaki mor bilgi kutusu nötr gri.
//   - Özet (sağ panel) içeriği mor tonlardan nötr griye; form alanlarının
//     kendi stili DynamicCategoryFields.jsx'te (aynı gün) güncellendi.
function SectionHeader({ children }) {
    return <p className="text-body font-semibold text-gray-900 mb-3 pb-2 border-b border-gray-100">{children}</p>
}

// Kategori ağacında slug'a giden YOLU döner (kök → ... → hedef) ya da null.
function findCategoryPath(nodes, slug, trail = []) {
    for (const node of nodes || []) {
        const path = [...trail, node]
        if (node.slug === slug) return path
        const inChild = findCategoryPath(node.children, slug, path)
        if (inChild) return inChild
    }
    return null
}

// 2026-09-29: Anasayfa "Gayrimenkul Arıyorum" menüsünden gelinen "Satılık"/
// "Kiralık" gibi ara kategorilerin KENDİ formu yok (form_id null, form_schema
// boş) — eskiden sayfa boş bir formla açılıyordu. Artık formu olmayan
// kategoride form (şema/adımlar/başlık şablonu) ve boş kalan widget
// bölgeleri EN YAKIN formu olan üst kategoriden alınıyor. Talep yine SEÇİLEN
// kategoriye (ör. "Satılık") kaydedilir — backend her kategori slug'ını kabul
// ediyor (DemandController::store).
function withInheritedForm(path) {
    const found = path[path.length - 1]
    if ((found.form_schema || []).length > 0) return found
    const donor = [...path].reverse().find(n => (n.form_schema || []).length > 0)
    if (!donor) return found
    const zone = key => ((found[key] || []).length > 0 ? found[key] : donor[key])
    return {
        ...found,
        form_id: donor.form_id,
        form_schema: donor.form_schema,
        form_uses_steps: donor.form_uses_steps,
        title_template: found.title_template || donor.title_template,
        icon: found.icon || donor.icon,
        left_widgets: zone("left_widgets"),
        middle_widgets: zone("middle_widgets"),
        right_widgets: zone("right_widgets"),
    }
}

// 2026-09-30, kategori/form yapılandırması (TaxonomySeeder): formlar artık
// YAPRAK kategorilerde (Otomobil, Satılık › Konut › Daire ...). Alt kategorisi
// olan bir düğüme (Vasıta, Satılık, Konut) gelinince form yerine alt kategori
// seçtirilir; adresteki sorgu (ör. ?arac_kateg=sifir_arac — Anasayfa menüsü)
// seçilen alt kategoriye TAŞINIR, oradaki form o alanı ön-seçili açar.
function SubcategoryPicker({ category, path, search }) {
    const navigate = useNavigate()
    const parent = path.length > 1 ? path[path.length - 2] : null
    const go = slug => navigate(`/demands/create/${slug}${search ? `?${search}` : ""}`)
    const children = category.children || []

    return (
        <div className="p-6">
            {parent && (
                <button type="button" onClick={() => go(parent.slug)}
                        className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-500 hover:text-gray-900 mb-3 transition-colors">
                    <ArrowLeft size={14} /> {parent.name}
                </button>
            )}
            {/* 2026-11-10, Gökay: anasayfadaki "Ne arıyorsunuz?" kutucuklarıyla aynı görünüm (çerçeveli, ortalı başlık). */}
            <h2 className="text-title font-semibold text-gray-900 text-center">{category.name}: ne arıyorsunuz?</h2>
            <p className="text-body text-gray-500 mt-1 text-center">Talebinizi doğru satıcılara iletebilmemiz için bir kategori seçin.</p>
            <ul className={`grid grid-cols-1 sm:grid-cols-2 ${children.length > 2 && children.length !== 4 ? "lg:grid-cols-3" : ""} gap-3 mt-5`}>
                {children.map(ch => {
                    const sub = (ch.children || []).map(c => c.name)
                    return (
                        <li key={ch.id}>
                            <button type="button" onClick={() => go(ch.slug)}
                                    className="w-full h-full min-h-[64px] flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 text-left hover:border-purple-300 hover:bg-purple-50/40 transition-colors group outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40">
                                <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-700 group-hover:bg-brand group-hover:text-ink flex items-center justify-center shrink-0 transition-colors">
                                    <CategoryIcon slug={ch.slug} icon={ch.icon} size={16} fallback={Tag} />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-body font-semibold text-gray-900 truncate">{ch.name}</span>
                                    <span className="block text-label text-gray-500 truncate">
                                        {sub.length ? sub.join(", ") : "Talep formunu doldurun"}
                                    </span>
                                </span>
                                {ch.demand_count > 0 && (
                                    <span className="text-label font-medium text-gray-500 tabular-nums shrink-0">({ch.demand_count})</span>
                                )}
                                <ChevronRight size={16} className="text-gray-300 group-hover:text-gray-700 shrink-0 transition-colors" aria-hidden="true" />
                            </button>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

// Sol sütundaki BuyIntentMenu ile bu sayfadayken başka bir kategoriye
// geçilebiliyor (/demands/create/vasita → /emlak). React Router aynı route
// elemanını yeniden kullandığı için useDemandForm'un state'i (features,
// başlık, bütçe...) önceki kategoriden TAŞINIYORDU — slug'ı key yaparak her
// kategori için sayfa sıfırdan kuruluyor.
export default function GenericDemandPage() {
    const { categorySlug } = useParams()
    return <GenericDemandPageInner key={categorySlug} />
}

function GenericDemandPageInner() {
    const { categorySlug } = useParams()
    const navigate = useNavigate()

    const [category, setCategory] = useState(null)
    const [categoryPath, setCategoryPath] = useState([])
    const [categoryLoading, setCategoryLoading] = useState(true)
    const [notFound, setNotFound] = useState(false)
    // 2026-11-25, Gökay: eski ara sayfadaki işlem seçimi (Satılık / Kiralık …) burada, ilk adımın üstünde.
    // Yalnızca aynı türün farklı işlem kategorileri varsa (ör. Satılık Müstakil Ev ↔ Kiralık Müstakil Ev).
    const [dealNode, setDealNode] = useState(null)

    useEffect(() => {
        setCategoryLoading(true)
        setNotFound(false)
        getCategories()
            .then(data => {
                // Emlak kökünün slug'ı "emlak" ya da "gayrimenkul" olabilir (bkz.
                // backend Category::BUCKET_ALIASES) — adres hangisiyle gelirse
                // gelsin diğeri de denenir.
                const aliases = { emlak: "gayrimenkul", gayrimenkul: "emlak" }
                const path = findCategoryPath(data || [], categorySlug)
                    || (aliases[categorySlug] && findCategoryPath(data || [], aliases[categorySlug]))
                if (!path) { setNotFound(true); return }
                const found = withInheritedForm(path)
                // 2026-09-29: eskiden form_component "vehicle"/"real_estate" olan
                // kategoriler özel sayfalara yönlendiriliyordu; o sayfalar
                // kaldırıldı (bkz. App.jsx), her kategori bu genel formu kullanır.
                setCategory(found)
                setCategoryPath(path)
                const dn = findDealNode(data || [], found.slug, "buy")?.node
                setDealNode(dn && new Set((dn.deals || []).map(d => d.slug)).size > 1 ? dn : null)
            })
            .catch(() => setNotFound(true))
            .finally(() => setCategoryLoading(false))
    }, [categorySlug])

    const schema = category?.form_schema || []
    // "divider" (ayırıcı çizgi) gerçek bir alan değil, salt görsel bir
    // öğe — zorunlu/doldurulma sayaçlarına ASLA dahil edilmemeli (payda
    // şişip "X/Y özellik dolduruldu" yanlış görünür). Render için hâlâ
    // TAM schema kullanılıyor (bkz. <DynamicCategoryFields schema={schema}
    // .../>), sadece istatistik/doğrulama burada filtrelenmiş schema
    // (statSchema) kullanıyor.
    // "info_text" — divider gibi değer taşımayan salt görsel/bilgi alanı
    // (bkz. admin fieldModules.js "Açıklayıcı Metin", 2026-08-14) — dahil
    // edilirse zorunluluk/tamamlanma sayaçları hiç "dolamayacağı" bir alanı
    // paydaya katıp yanlış oran gösterirdi (bkz. DynamicCategoryFields.jsx
    // dynamicFieldHasValue, bu tip için hep false döner).
    const statSchema = schema.filter(f => f.type !== "divider" && f.type !== "info_text")
    // Sihirbaz aktifken adım çubuğu zaten hangi bölümde olunduğunu
    // gösteriyor — "{kategori} ÖZELLİKLERİ" üst başlığı bu durumda
    // tekrarlı/gereksiz görünüyordu, sadece o zaman gizleniyor.
    const wizardActive = isSectionWizard(schema, category?.form_uses_steps)
    // Bütçe — category.budget_enabled bazı kategorilerde bütçeyi tamamen
    // KAPATABİLİYOR (bkz. admin DemandSettingsEditor.jsx) — bu, "modül
    // eklendi mi" sorusundan AYRI bir anahtar, o yüzden hâlâ okunuyor
    // (validateBeforeSubmit'te kullanılıyor). 2026-08-26, Gökay isteği
    // ("kaldıralım, admin panelden eklenecek"): Bütçe Limiti ve İlan Aktif
    // Kalma Süresi'nin eski SABİT yedek blokları (system_budget/
    // system_duration modülü eklenmediğinde gösterilen) TAMAMEN kaldırıldı
    // — bkz. aşağıdaki JSX notu. Artık bütçe/süre SADECE admin'in "Bütçe /
    // Süre (Müşteri)" modülünü forma gerçek bir alan olarak eklemesiyle
    // toplanabiliyor.
    const budgetEnabled = category?.budget_enabled !== false
    const hasSystemTitle = schema.some(sf => sf.type === "system_title")
    // Sihirbaz (wizard) aktifken gönder butonu her adımda görünüyordu —
    // DynamicCategoryFields kendi adım state'ini KENDİ İÇİNDE tuttuğu için
    // (dışarıdan currentStep prop'u yok), bu bileşenin dışında kalan gönder
    // butonunun "şu an son adımdayız" bilgisine ihtiyacı var — bkz.
    // DynamicCategoryFields.jsx onStepChange notu. Wizard değilken (ya da
    // schema/section yokken) her zaman son adımdaymış gibi davranılır —
    // eski (buton her zaman görünür) davranış birebir korunur.
    const [wizardStepInfo, setWizardStepInfo] = useState({ isWizard: false, currentStep: 1, totalSteps: 1 })
    const isLastWizardStep = !wizardStepInfo.isWizard || wizardStepInfo.currentStep >= wizardStepInfo.totalSteps
    // 2026-11-25, Gökay: işlem (Satılık / Kiralık …) adım çubuğunun altında, il/konum seçimleriyle
    // aynı görünümde açılır liste — yalnızca ilk adımda. Seçim değişince o işlemin formu açılır.
    const dealSelect = dealNode && category && (!isSectionWizard(schema, category?.form_uses_steps) || wizardStepInfo.currentStep === 1) ? (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-4 gap-y-5 mb-1">
            <div className="flex flex-col gap-1.5 sm:col-span-12">
                <label htmlFor="deal-select" className="flex items-center gap-1.5 text-meta font-semibold text-gray-700">İşlem türü</label>
                <div className="relative">
                    <select id="deal-select" value={category.slug} onChange={e => navigate(`/demands/create/${e.target.value}`, { replace: true })}
                            className="appearance-none cursor-pointer w-full min-h-[40px] px-3 py-2.5 bg-white border text-meta text-gray-900 rounded-md outline-none transition-colors border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20">
                        {dealNode.deals.map(d => <option key={d.slug} value={d.slug}>{d.label} {dealNode.name}</option>)}
                    </select>
                    <ChevronRight size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 text-gray-400 pointer-events-none" aria-hidden="true" />
                </div>
            </div>
        </div>
    ) : null

    // Başlık/açıklama elle (ya da AI ile) düzenlendi mi — bkz. aşağıdaki
    // otomatik başlık efekti. Taslakla birlikte saklandığı için hook'tan önce.
    const [titleTouched, setTitleTouched] = useState(false)
    const [descTouched, setDescTouched] = useState(false)
    // 2026-10-07: taslakla birlikte sihirbaz adımı ve "elle düzenlendi"
    // bayrakları da saklanır — "devam et"te kullanıcı kaldığı adıma döner,
    // geri yüklenen başlığın üzerine otomatik başlık yazılmaz.
    const draftExtra = useMemo(() => ({ step: wizardStepInfo.currentStep, titleTouched, descTouched }),
        [wizardStepInfo.currentStep, titleTouched, descTouched])
    const [jumpToStep, setJumpToStep] = useState(null)
    const [aiAfterRestore, setAiAfterRestore] = useState(false)

    const f = useDemandForm({
        // Adresteki slug takma ad olabilir (emlak/gayrimenkul) — gönderimde
        // ağaçta GERÇEKTEN bulunan kategorinin slug'ı kullanılır.
        categorySlug: category?.slug || categorySlug,
        initialDurationHours: 24,
        schema,
        draftExtra,
    })
    const {
        authLoading, features, setFeature,
        maxBudget, setMaxBudget, title, setTitle, desc, setDesc,
        duration, setDurationHours,
        errors, setErrors, submitting, submitted, result,
        submit, toast, generatingAi, generateAiText,
        isAuthenticated, pendingDraft, restoreDraft, discardDraft,
    } = f

    // URL ön-doldurma (2026-09-29): Anasayfa "Vasıta Arıyorum" menüsü
    // /demands/create/vasita?durum=sifir_arac gibi gelir — sorgu
    // parametresinin adı bir form alanının key'iyle eşleşirse o alan ön-seçili
    // açılır. Sadece şemada GERÇEKTEN olan, sistem dışı alanlar; seçenekli
    // alanlarda (select/radio) değer seçenekler arasında değilse yok sayılır.
    // Aynı sayfadayken menüden başka bir seçenek seçilirse (slug aynı, sorgu
    // farklı — sayfa yeniden kurulmaz) alan yeni değere güncellenir.
    const [searchParams] = useSearchParams()
    useEffect(() => {
        if (!category) return
        ;(category.form_schema || []).forEach(field => {
            if (!field.key || String(field.type || "").startsWith("system_")) return
            if (!searchParams.has(field.key)) return
            const raw = searchParams.get(field.key)
            // Kademeli alan (Marka/Model/Yıl/Donanım) — kategori seçim sayfasından JSON gelir (2026-10-15).
            if (field.type === "cascade") {
                try {
                    const obj = JSON.parse(raw)
                    if (obj && typeof obj === "object" && !Array.isArray(obj)) setFeature(field.key, obj)
                } catch { /* geçersiz — yok say */ }
                return
            }
            if (field.type === "select" || field.type === "radio") {
                const allowed = (field.options || []).map(o => String(o && typeof o === "object" ? (o.value ?? o.label) : o))
                if (!allowed.includes(raw)) return
            }
            setFeature(field.key, raw)
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [category, searchParams.toString()])

    // DynamicCategoryFields generic "values[key] / onChange(key, val)"
    // sözleşmesiyle konuşur — Bütçe/Süre/Başlık/Açıklama modül alanları
    // (system_budget/system_duration/system_title/system_description) için
    // bu köprü, rezerve anahtarları
    // (max_budget, duration_hours, title, description) "features" yerine
    // bu sayfanın kendi ilgili state/setter'ına yönlendirir — veri hâlâ
    // demands tablosunun ilk sınıf kolonlarına gidiyor, sadece NEREDE
    // render edildiği (schema içinde, herhangi bir adımda) artık admin'in
    // elinde. Modül kullanılmayan kategorilerde bu objede fazladan birkaç
    // anahtar olması hiçbir şeyi etkilemez.
    const mergedValues = {
        ...features,
        max_budget: maxBudget,
        duration_hours: duration.duration_hours,
        title,
        description: desc,
    }

    // Koşullu görünürlüğe (visible_if) göre şu an EKRANDA olan alanlar —
    // gizli bir alan hem zorunlu/tamamlanma sayaçlarına hem otomatik
    // başlık/açıklama üretimine dahil edilmemeli, aksi halde kullanıcı
    // hiç görmediği bir alan yüzünden gönderim engellenir ya da açıklamada
    // görmediği bir değer belirir (bkz. DynamicCategoryFields.jsx
    // isFieldVisible dokümanı).
    const visibleStatSchema = statSchema.filter(f => isFieldVisible(f, mergedValues))
    // Seçim ekranında cevaplanan alanlar formda tekrar sorulmaz (2026-10-15, SelectionSummary).
    const selection = useSelectionPrefill(schema, searchParams, !!category)

    // Talep başlığı/açıklaması artık seçilen form elemanlarına göre OTOMATİK
    // üretilir (bkz. DynamicCategoryFields.jsx buildAutoTitleDescription) —
    // ama sadece kullanıcı o alana HİÇ elle dokunmadığı sürece; ilk elle
    // düzenlemeden sonra o alan için otomatik doldurma tamamen durur (akıllı
    // varsayılan, dayatma değil). handleTitleChange/handleDescChange hem
    // sistem alanı (system_title/system_description, mergedOnChange
    // üzerinden) hem de eski sabit input/textarea (hasSystemTitle false
    // olduğunda) için TEK ortak "elle değiştirildi" işaretleme noktası.
    const handleTitleChange = value => { setTitleTouched(true); setTitle(value) }
    const handleDescChange = value => { setDescTouched(true); setDesc(value) }

    // "Başlık ve Açıklamayı AI ile Oluştur" — 2026-08-26, Gökay isteği.
    // Üretilen metin de "elle düzenlenmiş" sayılır (titleTouched/descTouched
    // true) — aksi halde bir sonraki alan değişikliğinde yukarıdaki şablon-
    // tabanlı useEffect AI'ın ürettiği metnin üzerine sessizce yazardı.
    const handleAiGenerate = async () => {
        await generateAiText(category?.name, visibleStatSchema)
        setTitleTouched(true)
        setDescTouched(true)
    }

    // "Kaldığım yerden devam et" (bkz. useDemandForm restoreDraft).
    const handleContinueDraft = () => {
        const d = restoreDraft()
        if (!d) return
        setTitleTouched(!!d.extra?.titleTouched)
        setDescTouched(!!d.extra?.descTouched)
        if (d.extra?.step > 1) setJumpToStep({ step: d.extra.step })
        // Misafirken "AI ile Oluştur"a basıp girişe gitmişse: giriş yaptıysa
        // metin şimdi üretilir (geri yüklenen değerlerle, bir sonraki render'da).
        if (d.pendingAction === "ai" && isAuthenticated) setAiAfterRestore(true)
        else toast({ message: "Kaldığınız yerden devam ediyorsunuz." })
    }
    useEffect(() => {
        if (!aiAfterRestore) return
        setAiAfterRestore(false)
        handleAiGenerate()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aiAfterRestore])

    // BUG (2026-08-26, Gökay: "modül olarak eklenmediği zaman hazır bir
    // şablon mı devreye giriyor") — bu efekt eskiden hasSystemTitle'a hiç
    // bakmadan çalışıyordu: admin "Başlık & Açıklama" modülünü forma HİÇ
    // eklemese bile, title/desc state'i (ki submit() BUNU gönderiyor, bkz.
    // useDemandForm.js) sessizce buildAutoTitleDescription/
    // buildTitleFromTemplate ile dolduruluyor ve talep OLUŞTURULUYORDU —
    // aşağıdaki `!hasSystemTitle` bloğu görünür olduğu için kullanıcı bunu
    // GÖRÜP DÜZENLEYEBİLİYORDU aslında, ama admin'in isteği net: başlık/
    // açıklama SADECE gerçek modülden gelmeli, "arka planda hazır bir
    // şablon" fikri tamamen iptal. `hasSystemTitle` false iken artık bu
    // efekt HİÇ ÇALIŞMIYOR — kutu boş başlar, kullanıcı kendi yazmadıkça
    // hiçbir otomatik/şablon metin ATANMAZ (tıpkı uzman/portföy tarafında
    // zaten böyle olduğu gibi, bkz. PortfolioCategoryFormPage.jsx). Modül
    // GERÇEKTEN eklenmişse (hasSystemTitle true) akıllı ön-doldurma
    // (auto/template) AYNEN eskisi gibi çalışmaya devam eder — bu davranış
    // Gökay'ın şikayetinin KONUSU değil, sadece modül HİÇ yokken sessizce
    // veri üretilmesi iptal edildi.
    useEffect(() => {
        if (!hasSystemTitle) return
        if (titleTouched && descTouched) return
        const auto = buildAutoTitleDescription(category?.name, visibleStatSchema, mergedValues, categoryPath?.map(c => c.name))
        // Admin "İlan Başlığı Şablonu"nda alan seçtiyse (bkz. admin
        // TitleTemplateEditor.jsx) ÖNCELİK ondadır — seçilen alanların
        // HİÇBİRİ henüz doldurulmadıysa (null döner) eski otomatik
        // davranışa (auto.title) düşülür, böylece kutu asla boş kalmaz.
        const templateTitle = buildTitleFromTemplate(category?.title_template, visibleStatSchema, mergedValues)
        const nextTitle = templateTitle || auto.title
        if (!titleTouched && nextTitle && nextTitle !== title) setTitle(nextTitle)
        if (!descTouched && auto.description !== desc) setDesc(auto.description)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(mergedValues), category?.name, categoryPath, titleTouched, descTouched, hasSystemTitle])

    const mergedOnChange = (key, value) => {
        if (key === "max_budget") { setMaxBudget(value); return }
        if (key === "duration_hours") { setDurationHours(value); return }
        if (key === "title") { handleTitleChange(value); return }
        if (key === "description") { handleDescChange(value); return }
        setFeature(key, value)
    }

    const validateAndSubmit = () => {
        const e = {}
        visibleStatSchema.forEach(field => {
            if (!field.required) return
            const val = mergedValues[field.key]
            const empty = !dynamicFieldHasValue(field, val)
            if (empty) e[field.key] = `${field.label} zorunludur.`
        })
        // 2026-12-03: sınır/biçim
        visibleStatSchema.forEach(field => { const le = !e[field.key] && fieldLimitError(field, mergedValues[field.key], mergedValues); if (le) e[field.key] = le })
        if (!title.trim()) e.title = "Talep başlığı boş bırakılamaz."
        if (budgetEnabled && (!maxBudget || Number(maxBudget) <= 0)) { e.maxBudget = "Maksimum bütçe girilmelidir."; e.max_budget = "Maksimum bütçe girilmelidir." }
        if (!duration.expires_at) e.duration = "İlan süresi seçiniz."

        setErrors(e)
        if (Object.keys(e).length > 0) {
            toast({ message: Object.values(e)[0], type: "error" })
            return
        }
        submit()
    }

    if (authLoading || categoryLoading) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-700 border-t-transparent rounded-full animate-spin" role="status" aria-label="Yükleniyor" />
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
                        <AlertCircle size={22} className="text-gray-400 mx-auto mb-2" />
                        <p className="text-emph font-semibold text-gray-900">Kategori bulunamadı</p>
                        <p className="text-body text-gray-500 mt-1">Bu kategori kaldırılmış ya da geçersiz olabilir.</p>
                        <button onClick={() => navigate("/")}
                                className="mt-4 inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-ink px-4 py-2.5 rounded-lg text-body font-semibold shadow-sm transition-colors">
                            Anasayfaya Dön
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if ((category.children || []).length > 0) {
        return (
            <DemandLayout
                breadcrumb={category.name}
                showBreadcrumb={false}
                centerSpan={12}
                left={<BuyIntentMenu />}
                form={<SubcategoryPicker category={category} path={categoryPath} search={searchParams.toString()} />}
                right={null}
            />
        )
    }

    if (submitted) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <DemandSuccess
                    categoryLabel={`${category.name} talebiniz`}
                    demandNo={result?.demandNo}
                    title={title}
                    info={[
                        { label: "Kategori", value: category.name },
                        { label: "Maks. Bütçe", value: maxBudget ? Number(maxBudget).toLocaleString("tr-TR") + " ₺" : "—" },
                        { label: "Yayın Süresi", value: duration.duration_hours ? duration.duration_hours / 24 + " Gün" : "—" },
                    ]}
                    redirectTo="/"
                    redirectSeconds={5}
                />
            </div>
        )
    }

    // 2026-09-30: özet kartındaki "x/y özellik dolduruldu" sayacı sistem
    // alanlarını (süre — varsayılan seçili, başlık — otomatik) da sayıyordu;
    // hiçbir şey doldurulmamışken "2/12" yazıyordu. Sadece kategori özellikleri.
    const featureSchema = visibleStatSchema.filter(f => !String(f.type || "").startsWith("system_"))
    const filledDynamicCount = featureSchema.filter(field => dynamicFieldHasValue(field, mergedValues[field.key])).length

    // Form tamamlanma kontrolleri (sağ paneldeki dairesel grafik). BUG
    // (2026-09-29, ekran görüntüsünde "Başlık girildi" + "Başlık dolduruldu"
    // iki kez görünüyordu): başlık/bütçe/süre yukarıdaki SABİT kontrollerle
    // zaten sayılıyor — admin bu modülleri (system_title/system_budget/
    // system_duration/system_description) zorunlu işaretlediğinde AYNI şey
    // bir daha sayılıp yüzdeyi şişiriyordu. system_* alanları artık dinamik
    // listeye girmiyor. Uyarı metni de "... dolduruldu" yerine "... bekleniyor".
    //
    // 2026-09-30, Gökay: "dairesel yüzde neden sıfırdan başlamıyor, zorunlu
    // alanlar dolduruldukça %100 olması gerekmiyor mu" — HAKLI. Yüzde artık
    // SADECE kullanıcının gerçekten doldurması gereken maddelerden hesaplanıyor:
    //  - "Yayın süresi" SAYILMIYOR: form 24 saati varsayılan seçili açıyor,
    //    kullanıcı hiçbir şey yapmadan "tamam" görünüyordu.
    //  - "Başlık" sadece otomatik üretilmiyorsa (başlık modülü yoksa, kullanıcı
    //    elle yazıyorsa) sayılıyor — modül varken başlık alanlar boşken bile
    //    otomatik doluyordu.
    //  - "Bütçe" sadece kategoride bütçe AÇIKSA (budgetEnabled) sayılıyor —
    //    kapalıyken (ör. Vasıta) bütçe girmeyen kullanıcı hiç %100 olamıyordu.
    // Bu maddelerin gönderim kontrolü (validateAndSubmit) DEĞİŞMEDİ.
    const checks = [
        ...(!hasSystemTitle ? [{ ok: !!title.trim(), label: "Başlık girildi", warn: "Başlık girilmedi" }] : []),
        ...(budgetEnabled ? [{ ok: !!maxBudget && Number(maxBudget) > 0, label: "Bütçe belirtildi", warn: "Bütçe belirtilmedi" }] : []),
        ...visibleStatSchema.filter(sf => sf.required && !String(sf.type || "").startsWith("system_")).map(sf => ({
            ok: dynamicFieldHasValue(sf, mergedValues[sf.key]),
            label: `${sf.label} dolduruldu`,
            warn: `${sf.label} bekleniyor`,
        })),
    ]

    return (
        <DemandLayout
            breadcrumb={`${category.name} Talebi`}
            // 2026-09-29, Gökay: "en üstteki breadcrumb linklerini de kaldır" —
            // sol sütun ve form kartı böylece aynı hizadan başlıyor (Talep
            // Oluştur butonu ile adım çubuğu yan yana, ikisi de 60px).
            showBreadcrumb={false}
            centerSpan={category.right_widgets?.length > 0 ? 8 : 12}
            left={
                <>
                    <BuyIntentMenu />
                    <div className="bg-white rounded-lg shadow-sm p-4">
                        <div className="flex items-start gap-3">
                            <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
                                <ShieldCheck size={16} aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-body font-semibold text-gray-900">Onaylı satıcılara iletilir</p>
                                <p className="text-meta text-gray-500 leading-relaxed mt-0.5">
                                    Talebiniz {category.name} kategorisindeki onaylı satıcılara gönderilir, gelen teklifleri panelinizden takip edersiniz.
                                </p>
                            </div>
                        </div>
                    </div>
                    <FormWidgets widgets={category.left_widgets} />
                </>
            }
            form={
                <>
                    {/* 2026-09-29, Gökay: "orta bölümdeki title alanını kaldıralım,
                        en üstte step bar olsun" — görünür başlık kaldırıldı; sayfa
                        başlığı ekran okuyucular/SEO için sr-only h1 olarak duruyor.
                        Adım çubuğu artık kartın en üstünde (bkz. DynamicCategoryFields
                        StepBar); form tamamlanma yüzdesi sağ paneldeki dairesel
                        grafikte (RightPanel.jsx). */}

                    {/* 2026-10-07, Gökay: yarım kalan talep taslağı (bkz. lib/demandDraft.js) —
                        giriş/kayıt sonrası ya da sayfaya sonradan dönülünce. */}
                    {/* 2026-11-16, Gökay: yarım kalan taslak artık ilan önizlemeli bir widget
                        (W67, DraftResumeWidget). Geniş ekranda sağ panelin en üstünde; sağ panel
                        formun altına düştüğü ekranlarda (xl altı) burada, kısa haliyle. */}
                    {pendingDraft && (
                        <div className="px-6 pt-5 xl:hidden">
                            <DraftResumeWidget compact draft={pendingDraft} schema={schema} category={category}
                                               onContinue={handleContinueDraft} onDiscard={discardDraft} />
                        </div>
                    )}

                    <div className={wizardActive ? "px-6 pb-6 space-y-6" : "p-6 space-y-6"}>
                        {schema.length > 0 && (
                            <div>
                                {!wizardActive && <SectionHeader>{category.name.toUpperCase()} ÖZELLİKLERİ</SectionHeader>}
                                <DynamicCategoryFields header={(dealSelect || selection.items.length > 0) ? <>{dealSelect}{selection.items.length > 0 ? <SelectionSummary items={selection.items} onChange={selection.showAll} /> : null}</> : null} schema={selection.filterSchema(schema)} values={mergedValues} onChange={mergedOnChange} errors={errors} formId={category.form_id} useSteps={!!category.form_uses_steps} onStepChange={setWizardStepInfo} stepBarFullBleed hideNavOnLastStep onAiGenerate={handleAiGenerate} generatingAi={generatingAi} jumpToStep={jumpToStep} />
                            </div>
                        )}

                        {/* BÜTÇE LİMİTİ ve İLAN AKTİF KALMA SÜRESİ — 2026-08-26, Gökay
                            isteği: "kaldıralım, admin panelden eklenecek". Eskiden
                            system_budget/system_duration modülü forma eklenmediyse
                            burada SABİT bir yedek blok gösteriliyordu (aynen Başlık
                            & Açıklama'nın eski davranışı gibi). O yedek bloklar
                            TAMAMEN kaldırıldı — bütçe/süre artık SADECE admin'in
                            "Bütçe / Süre (Müşteri)" modülünü (bkz. fieldModules.js
                            "demand_settings") forma GERÇEK bir alan olarak eklemesiyle
                            görünür. Modül eklenmezse (ve budgetEnabled/duration için
                            bir kaçış yolu yoksa) validateBeforeSubmit'teki zorunluluk
                            kontrolleri (maxBudget/duration.expires_at) her zaman
                            başarısız olur — bu BİLEREK böyle: admin'in modülü unutup
                            unutmadığını DynamicFormBuilderPage.jsx'teki uyarı bandı
                            (bkz. customerHasBudgetModule/customerHasDurationModule)
                            yayına almadan ÖNCE yakalasın diye. */}

                        {!hasSystemTitle && (
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                                    <p className="text-body font-semibold text-gray-900">Talep Başlığı ve Açıklama</p>
                                    <button type="button" onClick={handleAiGenerate} disabled={generatingAi}
                                            className="flex items-center gap-1 text-meta font-semibold text-purple-700 hover:text-purple-800 disabled:opacity-50 transition-colors">
                                        {generatingAi ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                        AI ile Oluştur
                                    </button>
                                </div>
                                <input type="text" value={title} onChange={e => handleTitleChange(e.target.value)}
                                       placeholder={`${category.name} arıyorum`}
                                       aria-label="Talep başlığı"
                                       className={`w-full min-h-[40px] px-3 py-2.5 bg-white border text-meta text-gray-900 rounded-md outline-none transition-colors placeholder:text-gray-400 mb-2 ${errors.title ? "border-red-400 focus:ring-2 focus:ring-red-500/20" : "border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"}`} />
                                {errors.title && <p className="text-meta text-red-600 font-medium mb-2">{errors.title}</p>}
                                <textarea value={desc} onChange={e => handleDescChange(e.target.value)} rows={4}
                                          placeholder="Aradığınız ürün/hizmet hakkında ek detay ekleyin (opsiyonel)..."
                                          aria-label="Talep açıklaması"
                                          className="w-full px-3 py-2.5 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 text-meta text-gray-900 rounded-md outline-none resize-none transition-colors placeholder:text-gray-400 leading-relaxed" />
                            </div>
                        )}

                        <FormWidgets widgets={category.middle_widgets} />

                        {isLastWizardStep && (
                            <div className="pt-5 border-t border-gray-100">
                                {/* 2026-11-28: ilan formuyla aynı son adım satırı — Geri | Gönder */}
                                <div className="flex items-center gap-3">
                                    {wizardStepInfo.isWizard && wizardStepInfo.currentStep > 1 && (
                                        <button type="button" onClick={() => setJumpToStep({ step: wizardStepInfo.currentStep - 1, t: Date.now() })}
                                                className="flex-shrink-0 flex items-center justify-center gap-1.5 border border-gray-300 hover:border-gray-400 text-gray-700 px-5 min-h-[44px] rounded-lg text-body font-semibold">
                                            <ArrowLeft size={14} aria-hidden="true" /> Geri
                                        </button>
                                    )}
                                    <button type="button" onClick={validateAndSubmit} disabled={submitting}
                                            className="flex-1 flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed text-ink min-h-[44px] rounded-lg text-body font-semibold shadow-sm transition-colors">
                                        {submitting
                                            ? <><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Talep gönderiliyor...</>
                                            : <><Send size={15} aria-hidden="true" /> Talebi Onaylı Satıcılara Gönder</>}
                                    </button>
                                </div>
                                <div className="flex items-start gap-2.5 mt-3 bg-gray-50 border border-gray-200 rounded-md p-3">
                                    <Info size={14} className="text-gray-500 mt-0.5 flex-shrink-0" />
                                    <p className="text-meta text-gray-600 leading-relaxed">
                                        Talep yayınlandığında, kriterlerinize uyan onaylı satıcılara anlık bildirim gönderilerek teklif sunmaları sağlanır.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            }
            right={
                (pendingDraft || category.right_widgets?.length > 0) && <>
                {pendingDraft && (
                    <div className="hidden xl:block">
                        <DraftResumeWidget draft={pendingDraft} schema={schema} category={category}
                                           onContinue={handleContinueDraft} onDiscard={discardDraft} />
                    </div>
                )}
                {category.right_widgets?.length > 0 &&
                <FormWidgets
                    widgets={category.right_widgets}
                    contextValues={{
                        summaryTitle: "Talep özeti",
                        // "Talep özeti" + "Form Tamamlanma Oranı" paneli artık
                        // hardcoded değil — bir "hazır widget" (form_progress_summary,
                        // bkz. FormWidgets.jsx). İçeriği sayfaya özgü olduğu için
                        // (schema/başlık/bütçe burada hesaplanıyor) contextValues
                        // ile besleniyor, tıpkı fiyat kıyaslama widget'larının
                        // contextValues.marka/model beklemesi gibi. Admin bu
                        // widget'ı kategoriden kaldırırsa panel görünmez.
                        summary: (
                            <>
                                <p className="text-body font-semibold text-gray-900 truncate">{title || `${category.name} Talebi`}</p>
                                <p className="text-meta text-gray-600">
                                    {maxBudget ? `Bütçe: en fazla ${Number(maxBudget).toLocaleString("tr-TR")} ₺` : "Bütçe belirtilmedi"}
                                </p>
                                {featureSchema.length > 0 && (
                                    <p className="text-meta text-gray-600">{filledDynamicCount}/{featureSchema.length} özellik dolduruldu</p>
                                )}
                            </>
                        ),
                        checks,
                        tips: [
                            { icon: <Sparkles size={14} />, text: "Ne kadar çok alan doldurursanız, size o kadar isabetli teklifler gelir." },
                        ],
                    }}
                />}
                </>
            }
        />
    )
}
