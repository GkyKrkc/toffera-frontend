// ─────────────────────────────────────────────────────────────
// vehicle/index.jsx
// Araç talebi "beyni": tüm state ve iş mantığı burada toplanır.
//   - Ortak alanlar (condition, duration, submit...) useDemandForm hook'undan.
//   - Araca özel alanlar artık HARDCODED DEĞİL — admin panelinde "Vasıta"
//     kategorisine bağlı DynamicForm'un customer_fields şeması, tıpkı
//     GenericDemandPage.jsx'teki jenerik kategoriler gibi (bkz. backend
//     2026_08_09_140000_seed_vehicle_dynamic_form.php). Marka/model/donanım
//     TEK bir "cascade" alanı (features.marka_model_donanim = {marka,model,
//     donanim}) — PortfolioMatcher.php hâlâ DÜZ marka/model/versiyon
//     bekliyor, bu yüzden submit anında (buildFeatures) açılıp flatten
//     ediliyor, aşağıdaki notlara bkz.
//   - "durum" (Sıfır/2. El) artık GERÇEK bir şema alanı — useDemandForm'un
//     kendi "condition" state'i (submit body'sinde ayrı gönderiliyor,
//     uzmanlık/route mantığı ona bağlı) features.durum'dan TÜRETİLİYOR
//     (aşağıdaki useEffect), tek yönlü senkron.
//   - Otomatik başlık & açıklama artık GenericDemandPage.jsx'teki AYNI
//     jenerik üretici (buildAutoTitleDescription) — eski elle yazılmış
//     Türkçe cümle üreticisi (vehicleConfig.js buildVehicleTitle/
//     buildVehicleDescription) BİLEREK bırakıldı, çünkü artık hangi
//     alanların var olduğunu admin belirliyor, kod önceden bilemez.
//   - Görünüm: DemandLayout içine left / form / right yerleştirilir.
//
// Formu değiştirmek → form.jsx | Sol widget → left.jsx | Sağ özet → right.jsx
// İş mantığı / API → burası ve _shared/useDemandForm.js
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "react-router-dom"
import Header from "@/components/layout/Header"
import api from "@/lib/axios.js"
import { UZMANLIK_MAP } from "@/pages/demands/_shared/demandFormUtils"
import { useDemandForm } from "@/pages/demands/_shared/useDemandForm"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import DemandSuccess from "@/pages/demands/_shared/DemandSuccess"
import FormWidgets from "@/components/category/FormWidgets"
import { dynamicFieldHasValue, isFieldVisible, buildAutoTitleDescription, buildTitleFromTemplate } from "@/components/category/DynamicCategoryFields"
import { ARAC_KATEGORILERI } from "./vehicleConfig"
import VehicleLeft from "./left"
import VehicleForm from "./form"
import VehicleRight from "./right"

export default function VehicleDemandPage() {
    const [searchParams] = useSearchParams()

    // "Vasıta" kök kategorisi — hem hazır widget verisini (right_widgets/
    // left_widgets) HEM ARTIK şema/form bilgisini (form_schema, form_id,
    // form_uses_steps) taşıyor — GenericDemandPage.jsx ile AYNI kaynak
    // (/api/categories → DemandController::categories()). "vasita" ÜST
    // DÜZEY kök kategori olduğu için düz .find() yeterli.
    const [pageCategory, setPageCategory] = useState(null)
    useEffect(() => {
        api.get("/categories")
            .then(r => setPageCategory((r.data || []).find(c => c.slug === "vasita") || null))
            .catch(() => {})
    }, [])
    const rightWidgets = pageCategory?.right_widgets || []
    const leftWidgets = pageCategory?.left_widgets || []
    // form_schema = shared_fields + customer_fields (bkz. DynamicForm::fieldsFor("customer"))
    const schema = pageCategory?.form_schema || []
    const statSchema = schema.filter(f => f.type !== "divider")
    // Adım 1/Adım 2 ayrımı hâlâ VAR (bkz. FormShell step pill'leri, form.jsx) —
    // ama artık section adına göre şemadan FİLTRELENİYOR, hardcoded JSX değil.
    // "durum" (Sıfır/2. El) BİLEREK render şemasından ÇIKARILDI — bu alan
    // hâlâ SOL panelden (VehicleLeft, bkz. changeCondition) seçiliyor, forma
    // İKİNCİ bir kontrol olarak tekrar basılmıyor; ama statSchema'da (aşağıda,
    // otomatik başlık/açıklama ve zorunlu alan sayacı için) KALIYOR çünkü
    // changeCondition her zaman bir değer atıyor ve "Sıfır/2. El" ibaresinin
    // otomatik başlığın en başında çıkması isteniyor (bkz. describeDynamicFieldValue).
    const step1Schema = schema.filter(f => f.section === "Model & Donanım" && f.key !== "durum")
    const step2Schema = schema.filter(f => f.section === "Kozmetik & Geçmiş")

    const f = useDemandForm({
        categorySlug: "vasita",
        initialCondition: "ikinci_el",
        initialDurationHours: 24,
        resolveUzmanlik: (condition) =>
            condition === "sifir" ? UZMANLIK_MAP["vasita-sifir"] : UZMANLIK_MAP["vasita-ikinci_el"],
        validateBeforeSubmit: () => validateStep(3),
        // marka/model/donanım şemada TEK bir cascade alanı (marka_model_donanim)
        // olarak tutuluyor — PortfolioMatcher.php ve liste/detay sayfaları
        // (VehicleListPage.jsx, DemandDetailPage.jsx) hâlâ DÜZ marka/model/
        // versiyon key'i okuyor, bu yüzden submit anında açılıp flatten
        // ediliyor. Takas için de AYNI kaskad (takas_marka_model) kullanıldı
        // — takas KAPALIYSA bu alanlar hiç gönderilmez (zaten boş kalırdı).
        buildFeatures: ({ uploadUrl }) => {
            const src = featuresRef.current
            const { marka_model_donanim, takas_marka_model, ...rest } = src
            return {
                ...rest,
                marka: marka_model_donanim?.marka || null,
                model: marka_model_donanim?.model || null,
                versiyon: marka_model_donanim?.donanim || null,
                ...(src.takas ? {
                    takas_marka: takas_marka_model?.marka || null,
                    takas_model: takas_marka_model?.model || null,
                    takas_versiyon: takas_marka_model?.donanim || null,
                } : {}),
                ...(uploadUrl ? { expertise_url: uploadUrl } : {}),
            }
        },
    })

    const {
        authLoading, condition, setCondition, features, setFeature,
        maxBudget, setMaxBudget, title, setTitle, desc, setDesc,
        uploadFile, setUploadFile, duration, setDurationHours,
        errors, setErrors, currentStep, submitting, submitted, result,
        resetForm, nextStep, prevStep, submit,
    } = f

    const featuresRef = useRef(features); featuresRef.current = features

    // useDemandForm'un KENDİ "condition" state'i (submit body'sine ayrı
    // gönderiliyor, resolveUzmanlik ona bağlı — bkz. useDemandForm.js) hâlâ
    // var, ama artık TEK yönlü olarak features.durum'dan TÜRETİLİYOR — kaynak
    // artık şema alanı, "durum" değişince bu efekt hook'un iç state'ini
    // senkronda tutuyor. features.durum henüz seçilmemişse (ilk yüklemede)
    // varsayılan "2. El" kabul edilir — initialCondition="ikinci_el" ile
    // BİREBİR AYNI eski varsayılan.
    useEffect(() => {
        const derived = features.durum === "Sıfır" ? "sifir" : "ikinci_el"
        if (derived !== condition) setCondition(derived)
    }, [features.durum])

    // URL param → durum & araç kategorisi (eski selectbox VALUE'larını,
    // ör. "otomobil", yeni şemanın LABEL tabanlı arac_tipi değerine çevirir
    // — bkz. ARAC_KATEGORILERI hâlâ value/label çifti taşıyor, sadece
    // artık şema tarafında value=label aynı string).
    useEffect(() => {
        const path = window.location.pathname
        const c = searchParams.get("condition")
            || (path.includes("new-vehicle") ? "sifir" : null)
            || (path.includes("used-vehicle") ? "ikinci_el" : null)
        const k = searchParams.get("kategori")
        if (c === "sifir" || c === "ikinci_el") setFeature("durum", c === "sifir" ? "Sıfır" : "2. El")
        const katMatch = k && ARAC_KATEGORILERI.find(x => x.value === k)
        if (katMatch) setFeature("arac_tipi", katMatch.label)
    }, [])

    const changeCondition = (newCondition) => {
        resetForm()
        setFeature("durum", newCondition === "sifir" ? "Sıfır" : "2. El")
        window.history.replaceState(null, "",
            "/demands/create/vehicle?condition=" + newCondition)
    }

    // Otomatik başlık & açıklama — GenericDemandPage.jsx'teki AYNI jenerik
    // üretici + "elle değiştirdiyse durma" deseni (titleTouched/descTouched).
    const [titleTouched, setTitleTouched] = useState(false)
    const [descTouched, setDescTouched] = useState(false)
    const handleTitleChange = value => { setTitleTouched(true); setTitle(value) }
    const handleDescChange = value => { setDescTouched(true); setDesc(value) }
    useEffect(() => {
        if (titleTouched && descTouched) return
        const auto = buildAutoTitleDescription("Araç", statSchema, features)
        // Admin Başlık Şablonu seçtiyse (bkz. GenericDemandPage.jsx AYNI
        // desen) öncelik ondadır, seçilen alanlar henüz boşsa auto.title'a
        // düşülür.
        const templateTitle = buildTitleFromTemplate(pageCategory?.title_template, statSchema, features)
        const nextTitle = templateTitle || auto.title
        if (!titleTouched && nextTitle && nextTitle !== title) setTitle(nextTitle)
        if (!descTouched && auto.description !== desc) setDesc(auto.description)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(features), titleTouched, descTouched])

    const validateStep = (step) => {
        const e = {}
        if (step === 1) {
            step1Schema.filter(field => field.required && isFieldVisible(field, features)).forEach(field => {
                if (!dynamicFieldHasValue(field, features[field.key])) e[field.key] = `${field.label} zorunludur.`
            })
        }
        if (step === 3) {
            if (!maxBudget || Number(maxBudget) <= 0) e.maxBudget = "Maksimum bütçe girilmelidir."
            if (!duration.expires_at) e.duration = "İlan süresi seçiniz."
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
            <div className="min-h-screen bg-gray-200 flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    // Talep gönderildi → başarı ekranı
    if (submitted) {
        const durumLbl = condition === "sifir" ? "Sıfır" : "2. El"
        const cascadeVal = features.marka_model_donanim || {}
        return (
            <div className="min-h-screen bg-gray-200 flex flex-col">
                <Header />
                <DemandSuccess
                    categoryLabel="Araç talebiniz"
                    demandNo={result?.demandNo}
                    title={title}
                    info={[
                        { label: "Araç", value: [durumLbl, cascadeVal.marka, cascadeVal.model].filter(Boolean).join(" ") || "—" },
                        { label: "Maks. Bütçe", value: maxBudget ? Number(maxBudget).toLocaleString("tr-TR") + " ₺" : "—" },
                        { label: "Model Yılı", value: features.yil || "—" },
                        { label: "Yayın Süresi", value: duration.duration_hours ? duration.duration_hours / 24 + " Gün" : "—" },
                    ]}
                    redirectTo="/"
                    redirectSeconds={5}
                />
            </div>
        )
    }

    return (
        <DemandLayout
            breadcrumb="Araç Talebi"
            centerSpan={rightWidgets.length > 0 ? 8 : 12}
            left={
                <>
                    <VehicleLeft condition={condition} onConditionChange={changeCondition} />
                    <FormWidgets widgets={leftWidgets} />
                </>
            }
            form={
                <VehicleForm
                    condition={condition}
                    step1Schema={step1Schema}
                    step2Schema={step2Schema}
                    formId={pageCategory?.form_id}
                    features={features} setFeature={setFeature}
                    maxBudget={maxBudget} setMaxBudget={setMaxBudget}
                    budgetEnabled={pageCategory?.budget_enabled !== false}
                    budgetLabel={pageCategory?.budget_label}
                    budgetFormat={pageCategory?.budget_number_format}
                    durationPresets={pageCategory?.duration_presets?.length ? pageCategory.duration_presets : undefined}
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
                />
            }
            right={
                rightWidgets.length > 0 &&
                <VehicleRight
                    condition={condition}
                    maxBudget={maxBudget}
                    duration={duration}
                    features={features}
                    rightWidgets={rightWidgets}
                />
            }
        />
    )
}
