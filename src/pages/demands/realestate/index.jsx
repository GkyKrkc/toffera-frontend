// ─────────────────────────────────────────────────────────────
// realestate/index.jsx
// Gayrimenkul talebi "beyni": tüm state ve iş mantığı burada.
//   - Ortak alanlar (condition, duration, submit...) useDemandForm hook'undan.
//   - Emlağa özel alanlar (İşlem Tipi, Kategori, Lokasyon, Yapısal
//     Özellikler, Tapu & Finansman) artık HARDCODED/useTurkiyeLocation
//     DEĞİL — admin panelinde "Gayrimenkul" kategorisine bağlı
//     DynamicForm'un customer_fields şeması (bkz. backend
//     2026_08_09_150000_seed_realestate_dynamic_form.php).
//   - Lokasyon (İl/İlçe/Mahalle) artık TEK bir "cascade" alanı
//     (features.konum = {il, ilce, mahalleler}) — eski useTurkiyeLocation
//     hook'u ve onun ID bazlı il/ilçe state'i TAMAMEN KALDIRILDI, şemanın
//     kendi kaskadı AYNI turkiyeapi.dev kaynağını value_key:"name" ile
//     kullanıyor (id değil düz isim), yani RegionDealerService/
//     DemandController'ın beklediği features.il/ilce/mahalleler ile
//     BİREBİR uyumlu — submit anında (buildFeatures) açılıp flatten ediliyor.
//   - "condition" (Sıfır Proje/2. El) — VASITA'DAN FARKLI OLARAK gerçek bir
//     şema alanı YAPILMADI: emlakta koşullu görünürlük kategori/işlem
//     tipine bağlı (bkz. arsaDisiKosul/satilikKosul migration'da), "sıfır
//     proje mi 2.el mi" hiçbir alanın visible_if'i için gerekmiyor — bu
//     yüzden eskisi gibi SADECE sayfa seviyesinde (RealEstateLeft) kalan
//     bağımsız bir durum.
//   - Otomatik başlık & açıklama artık GenericDemandPage.jsx/vehicle/index.jsx
//     ile AYNI jenerik üretici (buildAutoTitleDescription) — eski elle
//     yazılmış Türkçe cümle üreticisi (realEstateConfig.js
//     buildRealEstateTitle/buildRealEstateDescription) BİLEREK bırakıldı.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "react-router-dom"
import Header from "@/components/layout/Header"
import { getCategories } from "@/lib/apiCache"
import { useDemandForm } from "@/pages/demands/_shared/useDemandForm"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import DemandSuccess from "@/pages/demands/_shared/DemandSuccess"
import FormWidgets from "@/components/category/FormWidgets"
import { buildAutoTitleDescription, buildTitleFromTemplate } from "@/components/category/DynamicCategoryFields"
import { GAYRIMENKUL_KATEGORILERI, ISLEM_TIPLERI } from "./realEstateConfig"
import RealEstateLeft from "./left"
import RealEstateForm from "./form"
import RealEstateRight from "./right"

export default function RealEstateDemandPage() {
    const [searchParams] = useSearchParams()

    // "Gayrimenkul" kök kategorisinin hazır widget verisi + ARTIK şema/form
    // bilgisi de (form_schema, form_id) — vehicle/index.jsx ile AYNI desen.
    const [pageCategory, setPageCategory] = useState(null)
    useEffect(() => {
        getCategories()
            .then(data => setPageCategory((data || []).find(c => c.slug === "gayrimenkul") || null))
            .catch(() => {})
    }, [])
    const rightWidgets = pageCategory?.right_widgets || []
    const leftWidgets = pageCategory?.left_widgets || []
    const schema = pageCategory?.form_schema || []
    // "info_text" — divider gibi değer taşımayan salt görsel/bilgi alanı
    // (bkz. admin fieldModules.js "Açıklayıcı Metin", 2026-08-14).
    const statSchema = schema.filter(f => f.type !== "divider" && f.type !== "info_text")
    // Adım 1/Adım 2/Adım 3 ayrımı hâlâ VAR (bkz. FormShell step pill'leri,
    // form.jsx) — section adına göre şemadan FİLTRELENİYOR.
    //
    // 2026-08-30, Gökay isteği (vehicle/index.jsx'teki AYNI bug/fix — bkz.
    // oradaki uzun not): section adları SABİT/HARDCODED string karşılaştırma
    // yerine, şemadaki İLK ÜÇ "içerik" section'ının SIRASINA göre
    // eşleştiriliyor — admin "Tanımlı Adımlar" pilinden section adını
    // yeniden adlandırınca (ör. "Lokasyon & Mülk Tipi" → "Konum & Tip")
    // alanlar artık KAYBOLMUYOR. "system_budget/system_duration" gibi
    // SADECE sistem tipli alanlardan oluşan section'lar (bkz.
    // budgetDurationSchema, form.jsx'te tip bazlı ayrı render ediliyor) bu
    // sayıma DAHİL EDİLMEZ.
    const SYSTEM_ONLY_TYPES = ["system_budget", "system_duration", "system_title", "system_description", "system_price", "system_eids"]
    const contentSectionOrder = [...new Set(schema.map(f => (f.section || "").trim()).filter(Boolean))]
        .filter(name => !schema.filter(f => (f.section || "").trim() === name).every(f => SYSTEM_ONLY_TYPES.includes(f.type)))
    const step1Schema = schema.filter(f => (f.section || "").trim() === contentSectionOrder[0])
    const step2Schema = schema.filter(f => (f.section || "").trim() === contentSectionOrder[1])
    const step3Schema = schema.filter(f => (f.section || "").trim() === contentSectionOrder[2])
    // Bütçe (system_budget) / Süre (system_duration) — 2026-08-30, Gökay
    // isteği: eskiden Adım 3'te SABİT gösterilen bütçe/süre artık SADECE
    // admin "Bütçe / Süre (Müşteri)" modülünü Gayrimenkul formuna gerçek
    // bir alan olarak eklerse görünür (bkz. form.jsx budgetDurationSchema
    // render'ı, vehicle/index.jsx'teki AYNI desen). Modül eklenmediyse
    // aşağıdaki validateStep bunu YUMUŞAK (hasSystemBudget şartıyla) ele
    // alır — canlı trafiği olan bu kategoriyi habersiz kilitlememek için.
    const budgetEnabled = pageCategory?.budget_enabled !== false
    const budgetDurationSchema = schema.filter(f => f.type === "system_budget" || f.type === "system_duration")
    const hasSystemBudget = budgetDurationSchema.some(f => f.type === "system_budget")

    const f = useDemandForm({
        categorySlug: "gayrimenkul",
        initialCondition: "ikinci_el",
        initialDurationHours: 168,
        validateBeforeSubmit: () => validateStep(3),
        // "konum" şemada TEK bir cascade alanı ({il,ilce,mahalleler}) olarak
        // tutuluyor — DemandController/RegionDealerService hâlâ DÜZ
        // features.il/ilce/mahalleler okuyor, bu yüzden submit anında açılıp
        // flatten ediliyor (vasıta'daki marka_model_donanim ile AYNI köprü).
        buildFeatures: ({ uploadUrl }) => {
            const src = featuresRef.current
            const { konum, ...rest } = src
            return {
                ...rest,
                il: konum?.il || null,
                ilce: konum?.ilce || null,
                mahalleler: konum?.mahalleler || [],
                ...(uploadUrl ? { belgedosya_url: uploadUrl } : {}),
            }
        },
    })

    const {
        authLoading, condition, setCondition, features, setFeature,
        maxBudget, setMaxBudget, title, setTitle, desc, setDesc,
        uploadFile, setUploadFile, duration, setDurationHours,
        errors, setErrors, currentStep, submitting, submitted, result,
        resetForm, nextStep, prevStep, submit,
        generatingAi, generateAiText,
    } = f

    const featuresRef = useRef(features); featuresRef.current = features

    // URL param → durum + eski kısa kod (?islem=satilik&kategori=konut) ->
    // şemanın LABEL tabanlı değerine çevirir (bkz. vehicle/index.jsx'teki
    // AYNI ARAC_KATEGORILERI köprüsü).
    useEffect(() => {
        const path = window.location.pathname
        const islem = searchParams.get("islem")
        const kat = searchParams.get("kategori")
        const c = searchParams.get("condition")
            || (path.includes("new-property") ? "sifir" : null)
            || (path.includes("used-property") ? "ikinci_el" : null)
        const islemMatch = islem && ISLEM_TIPLERI.find(x => x.value === islem)
        const katMatch = kat && GAYRIMENKUL_KATEGORILERI.find(x => x.value === kat)
        if (islemMatch) setFeature("islem_tipi", islemMatch.label)
        if (katMatch) setFeature("kategori", katMatch.label)
        if (c === "sifir" || c === "ikinci_el") setCondition(c)
    }, [])

    const changeCondition = (newCondition) => {
        resetForm()
        setCondition(newCondition)
        window.history.replaceState(null, "",
            "/demands/create/realestate?condition=" + newCondition)
    }

    // Otomatik başlık & açıklama — vehicle/index.jsx'teki AYNI jenerik
    // üretici + "elle değiştirdiyse durma" deseni.
    const [titleTouched, setTitleTouched] = useState(false)
    const [descTouched, setDescTouched] = useState(false)
    const handleTitleChange = value => { setTitleTouched(true); setTitle(value) }
    const handleDescChange = value => { setDescTouched(true); setDesc(value) }

    // "Başlık ve Açıklamayı AI ile Oluştur" — 2026-08-26, Gökay isteği
    // (bkz. vehicle/index.jsx AYNI desen).
    const handleAiGenerate = async () => {
        await generateAiText("Gayrimenkul", statSchema)
        setTitleTouched(true)
        setDescTouched(true)
    }

    useEffect(() => {
        if (titleTouched && descTouched) return
        const auto = buildAutoTitleDescription("Gayrimenkul", statSchema, features)
        // Admin Başlık Şablonu seçtiyse (bkz. vehicle/index.jsx AYNI desen)
        // öncelik ondadır, seçilen alanlar henüz boşsa auto.title'a düşülür.
        const templateTitle = buildTitleFromTemplate(pageCategory?.title_template, statSchema, features)
        const nextTitle = templateTitle || auto.title
        if (!titleTouched && nextTitle && nextTitle !== title) setTitle(nextTitle)
        if (!descTouched && auto.description !== desc) setDesc(auto.description)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(features), titleTouched, descTouched])

    const validateStep = (step) => {
        const e = {}
        if (step === 1) {
            if (!features.islem_tipi) e.islem_tipi = "İşlem tipini seçiniz."
            if (!features.kategori) e.kategori = "Kategori seçiniz."
            if (!features.konum?.il) e.konum = "Şehir seçimi yapınız."
            else if (!features.konum?.ilce) e.konum = "İlçe seçimi yapınız."
        }
        if (step === 2) {
            if (features.kategori !== "Arsa & Arazi" && !features.oda_sayisi) e.oda_sayisi = "Oda sayısı zorunludur."
            if (!features.metrekare) e.metrekare = "Metrekare belirtmelisiniz."
        }
        if (step === 3) {
            if (budgetEnabled && hasSystemBudget && (!maxBudget || Number(maxBudget) <= 0)) { e.maxBudget = "Maksimum bütçe girilmelidir."; e.max_budget = "Maksimum bütçe girilmelidir." }
            if (!title.trim()) e.title = "Talep başlığı boş bırakılamaz."
        }
        setErrors(e)
        if (Object.keys(e).length > 0) {
            f.toast({ message: Object.values(e)[0], type: "error" })
            return false
        }
        return true
    }

    if (authLoading) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    // Talep gönderildi → başarı ekranı
    if (submitted) {
        const konum = features.konum || {}
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <DemandSuccess
                    categoryLabel="Gayrimenkul talebiniz"
                    demandNo={result?.demandNo}
                    title={title}
                    info={[
                        { label: "İşlem", value: features.islem_tipi || "—" },
                        { label: "Lokasyon", value: konum.il ? `${konum.il}${konum.ilce ? " / " + konum.ilce : ""}` : "—" },
                        { label: "Oda / m²", value: [features.oda_sayisi, features.metrekare ? features.metrekare + " m²" : null].filter(Boolean).join(" · ") || "—" },
                        { label: "Maks. Bütçe", value: maxBudget ? Number(maxBudget).toLocaleString("tr-TR") + " ₺" : "—" },
                    ]}
                    redirectTo="/"
                    redirectSeconds={5}
                />
            </div>
        )
    }

    return (
        <DemandLayout
            breadcrumb="Gayrimenkul Talebi"
            centerSpan={rightWidgets.length > 0 ? 8 : 12}
            left={
                <>
                    <RealEstateLeft condition={condition} onConditionChange={changeCondition} />
                    <FormWidgets widgets={leftWidgets} />
                </>
            }
            form={
                <RealEstateForm
                    condition={condition}
                    step1Schema={step1Schema}
                    step2Schema={step2Schema}
                    step3Schema={step3Schema}
                    budgetDurationSchema={budgetDurationSchema}
                    formId={pageCategory?.form_id}
                    features={features} setFeature={setFeature}
                    maxBudget={maxBudget} setMaxBudget={setMaxBudget}
                    title={title} setTitle={handleTitleChange}
                    desc={desc} setDesc={handleDescChange}
                    duration={duration} setDurationHours={setDurationHours}
                    uploadFile={uploadFile} setUploadFile={setUploadFile}
                    errors={errors}
                    currentStep={currentStep}
                    onPrev={prevStep}
                    onNext={() => nextStep(validateStep)}
                    submitting={submitting}
                    onSubmit={submit}
                    generatingAi={generatingAi}
                    onAiGenerate={handleAiGenerate}
                />
            }
            right={
                rightWidgets.length > 0 &&
                <RealEstateRight
                    condition={condition}
                    maxBudget={maxBudget}
                    duration={duration}
                    features={features}
                    uploadFile={uploadFile}
                    rightWidgets={rightWidgets}
                />
            }
        />
    )
}
