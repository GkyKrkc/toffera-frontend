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
import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
    Tag, CheckCircle, Loader2, AlertCircle, Zap, ShieldCheck,
} from "lucide-react"
import api from "@/lib/axios.js"
import { useDemandForm } from "@/pages/demands/_shared/useDemandForm"
import { DURATION_PRESETS } from "@/pages/demands/_shared/demandFormUtils"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import DemandSuccess from "@/pages/demands/_shared/DemandSuccess"
import DynamicCategoryFields, { dynamicFieldHasValue, isSectionWizard, buildAutoTitleDescription, buildTitleFromTemplate, isFieldVisible, findCategoryBySlug } from "@/components/category/DynamicCategoryFields"
import FormWidgets from "@/components/category/FormWidgets"
import Header from "@/components/layout/Header"

function SectionHeader({ children }) {
    return <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-3 pb-2 border-b border-gray-100">{children}</p>
}

export default function GenericDemandPage() {
    const { categorySlug } = useParams()
    const navigate = useNavigate()

    const [category, setCategory] = useState(null)
    const [categoryLoading, setCategoryLoading] = useState(true)
    const [notFound, setNotFound] = useState(false)

    useEffect(() => {
        setCategoryLoading(true)
        setNotFound(false)
        api.get("/categories")
            .then(r => {
                const found = findCategoryBySlug(r.data || [], categorySlug)
                if (!found) { setNotFound(true); return }
                // Zengin formu olan kategoriler kendi özel sayfalarına aittir —
                // biri doğrudan bu URL'e gelirse doğru sayfaya yönlendir.
                if (found.form_component === "vehicle") { navigate("/demands/create/vehicle", { replace: true }); return }
                if (found.form_component === "real_estate") { navigate("/demands/create/realestate", { replace: true }); return }
                setCategory(found)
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
    // Bütçe/İlan Süresi — eskiden TÜM kategorilerde sabit, aynı
    // seçeneklerle gösterilen bloklardı. Artık formun (bkz.
    // backend DynamicForm::$budget_enabled vb.) "hazır modül" ayarlarına
    // göre kategori bazında açılıp kapanabiliyor / özelleştirilebiliyor —
    // form bağlı değilse (category.form_*  alanları yoksa) eski sabit
    // davranışla birebir aynı: hepsi açık, varsayılan süre listesi.
    const budgetEnabled = category?.budget_enabled !== false
    const budgetFormat = category?.budget_number_format === "decimal" ? "decimal" : "integer"
    const durationPresets = category?.duration_presets?.length ? category.duration_presets : DURATION_PRESETS
    // Admin artık Bütçe/Süre/Başlık/Açıklama'yı "Bütçe / Süre / Başlık"
    // hazır modülüyle GERÇEK form elemanı olarak (schema içine, istediği
    // adıma/genişlikte) ekleyebiliyor (bkz. admin fieldModules.js). Bu
    // durumda aşağıdaki eski SABİT bloklar gizlenir — aksi halde aynı alan
    // iki kez görünürdü. Modül kullanılmayan kategorilerde hiçbir şey
    // değişmez (eski davranış birebir korunur).
    const hasSystemBudget = schema.some(sf => sf.type === "system_budget")
    const hasSystemDuration = schema.some(sf => sf.type === "system_duration")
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

    const f = useDemandForm({
        categorySlug,
        initialDurationHours: 24,
        schema,
    })
    const {
        authLoading, features, setFeature,
        maxBudget, setMaxBudget, title, setTitle, desc, setDesc,
        duration, setDurationHours,
        errors, setErrors, submitting, submitted, result,
        submit, toast,
    } = f

    // DynamicCategoryFields generic "values[key] / onChange(key, val)"
    // sözleşmesiyle konuşur — Bütçe/Süre/Başlık/Açıklama için (bkz.
    // yukarıdaki hasSystemBudget vb.) bu köprü, rezerve anahtarları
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

    // Talep başlığı/açıklaması artık seçilen form elemanlarına göre OTOMATİK
    // üretilir (bkz. DynamicCategoryFields.jsx buildAutoTitleDescription) —
    // ama sadece kullanıcı o alana HİÇ elle dokunmadığı sürece; ilk elle
    // düzenlemeden sonra o alan için otomatik doldurma tamamen durur (akıllı
    // varsayılan, dayatma değil). handleTitleChange/handleDescChange hem
    // sistem alanı (system_title/system_description, mergedOnChange
    // üzerinden) hem de eski sabit input/textarea (hasSystemTitle false
    // olduğunda) için TEK ortak "elle değiştirildi" işaretleme noktası.
    const [titleTouched, setTitleTouched] = useState(false)
    const [descTouched, setDescTouched] = useState(false)
    const handleTitleChange = value => { setTitleTouched(true); setTitle(value) }
    const handleDescChange = value => { setDescTouched(true); setDesc(value) }

    useEffect(() => {
        if (titleTouched && descTouched) return
        const auto = buildAutoTitleDescription(category?.name, visibleStatSchema, mergedValues)
        // Admin "İlan Başlığı Şablonu"nda alan seçtiyse (bkz. admin
        // TitleTemplateEditor.jsx) ÖNCELİK ondadır — seçilen alanların
        // HİÇBİRİ henüz doldurulmadıysa (null döner) eski otomatik
        // davranışa (auto.title) düşülür, böylece kutu asla boş kalmaz.
        const templateTitle = buildTitleFromTemplate(category?.title_template, visibleStatSchema, mergedValues)
        const nextTitle = templateTitle || auto.title
        if (!titleTouched && nextTitle && nextTitle !== title) setTitle(nextTitle)
        if (!descTouched && auto.description !== desc) setDesc(auto.description)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(mergedValues), category?.name, titleTouched, descTouched])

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
            <div className="min-h-screen bg-gray-200 flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        )
    }

    if (notFound || !category) {
        return (
            <div className="min-h-screen bg-gray-200 flex flex-col">
                <Header />
                <div className="flex-1 flex items-center justify-center px-4">
                    <div className="max-w-sm w-full bg-white border border-gray-200 rounded-sm shadow-sm p-6 text-center">
                        <AlertCircle size={22} className="text-amber-500 mx-auto mb-2" />
                        <p className="text-sm font-bold text-gray-700">Kategori bulunamadı</p>
                        <p className="text-xs text-gray-400 mt-1">Bu kategori kaldırılmış ya da geçersiz olabilir.</p>
                        <button onClick={() => navigate("/")}
                                className="mt-4 inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-all">
                            Anasayfaya Dön
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (submitted) {
        return (
            <div className="min-h-screen bg-gray-200 flex flex-col">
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

    const filledDynamicCount = visibleStatSchema.filter(field => dynamicFieldHasValue(field, mergedValues[field.key])).length

    return (
        <DemandLayout
            breadcrumb={`${category.name} Talebi`}
            centerSpan={category.right_widgets?.length > 0 ? 8 : 12}
            left={
                <>
                    <div className="bg-white border border-gray-200 rounded-sm overflow-hidden shadow-sm">
                        <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                            <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">{category.name}</h2>
                            <p className="text-[10px] font-medium text-gray-500 mt-0.5 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                                Talep oluşturuyorsunuz
                            </p>
                        </div>
                        <div className="p-4 flex items-start gap-2.5">
                            <ShieldCheck size={16} className="text-purple-500 flex-shrink-0 mt-0.5" />
                            <p className="text-[11px] text-gray-500 leading-relaxed">
                                Talebiniz bu kategoride yetkili onaylı satıcılara iletilir; size uygun teklifleri buradan takip edebilirsiniz.
                            </p>
                        </div>
                    </div>
                    <FormWidgets widgets={category.left_widgets} />
                </>
            }
            form={
                <>
                    <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                        <h1 className="text-xs font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-purple-600" /> {category.name} Talebi
                        </h1>
                        <p className="text-[10px] font-medium text-gray-500 mt-0.5 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                            Aradığınız {category.name.toLowerCase()} için detayları girin
                        </p>
                    </div>

                    <div className={wizardActive ? "px-6 pb-6 space-y-5" : "p-6 space-y-5"}>
                        {schema.length > 0 && (
                            <div>
                                {!wizardActive && <SectionHeader>{category.name.toUpperCase()} ÖZELLİKLERİ</SectionHeader>}
                                <DynamicCategoryFields schema={schema} values={mergedValues} onChange={mergedOnChange} errors={errors} formId={category.form_id} useSteps={!!category.form_uses_steps} onStepChange={setWizardStepInfo} stepBarFullBleed />
                            </div>
                        )}

                        {budgetEnabled && !hasSystemBudget && (
                            <div>
                                <SectionHeader>BÜTÇE LİMİTİ</SectionHeader>
                                <div className="flex flex-col gap-1 text-left max-w-xs">
                                    <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{category.budget_label || "Maksimum Bütçe"} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        {/* budget_number_format "decimal" ise virgüllü/kuruşlu giriş
                                            serbest bırakılır — bu durumda binlik ayraçlı gösterim
                                            YAPILMAZ (yazarken imleç sıçraması/yanlış yuvarlama
                                            olmasın diye, bkz. DynamicCategoryFields.jsx number
                                            alanındaki AYNI "decimal ham, currency ayraçlı" ayrımı).
                                            Varsayılan "integer" formatta davranış eskisiyle BİREBİR
                                            AYNI. */}
                                        <input type="text" inputMode={budgetFormat === "decimal" ? "decimal" : "numeric"}
                                               value={budgetFormat === "decimal" ? (maxBudget || "") : (maxBudget ? Number(maxBudget).toLocaleString("tr-TR") : "")}
                                               onChange={e => {
                                                   const raw = budgetFormat === "decimal"
                                                       ? e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1")
                                                       : e.target.value.replace(/[^0-9]/g, "")
                                                   setMaxBudget(raw)
                                               }}
                                               placeholder={budgetFormat === "decimal" ? "ör. 15000.50" : "ör. 15.000"}
                                               className={`w-full px-3 py-2.5 pr-8 bg-gray-50 border text-xs font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 ${errors.maxBudget ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₺</span>
                                    </div>
                                    {errors.maxBudget && <p className="text-[10px] text-red-600 font-bold">{errors.maxBudget}</p>}
                                </div>
                            </div>
                        )}

                        {!hasSystemDuration && (
                            <div>
                                <SectionHeader>İLAN AKTİF KALMA SÜRESİ</SectionHeader>
                                <div className="flex gap-2">
                                    {durationPresets.map(({ label, hrs }) => {
                                        const sel = duration.duration_hours === hrs
                                        return (
                                            <button key={hrs} type="button" onClick={() => setDurationHours(hrs)}
                                                    className={`flex-1 py-1.5 rounded text-[10px] font-bold border transition-all ${sel ? "bg-purple-700 text-white border-purple-700 shadow-sm" : "bg-gray-50 text-gray-700 border-gray-200 hover:border-purple-300 hover:bg-purple-50"}`}>
                                                {label}
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        {!hasSystemTitle && (
                            <div>
                                <SectionHeader>TALEP BAŞLIĞI & AÇIKLAMA</SectionHeader>
                                <input type="text" value={title} onChange={e => handleTitleChange(e.target.value)}
                                       placeholder={`${category.name} arıyorum`}
                                       className={`w-full px-2.5 py-2 bg-gray-50 border text-[11px] font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 mb-1.5 ${errors.title ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                                {errors.title && <p className="text-[10px] text-red-600 font-bold mb-1.5">{errors.title}</p>}
                                <textarea value={desc} onChange={e => handleDescChange(e.target.value)} rows={4}
                                          placeholder="Aradığınız ürün/hizmet hakkında ek detay ekleyin (opsiyonel)..."
                                          className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none resize-none transition-all placeholder:text-gray-400 leading-relaxed" />
                            </div>
                        )}

                        <FormWidgets widgets={category.middle_widgets} />

                        {isLastWizardStep && (
                            <div className="pt-4 border-t border-gray-100">
                                <button type="button" onClick={validateAndSubmit} disabled={submitting}
                                        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm">
                                    {submitting
                                        ? <><Loader2 size={15} className="animate-spin" /> Talep Gönderiliyor...</>
                                        : <><CheckCircle size={15} /> Talebi Onaylı Satıcılara Gönder</>}
                                </button>
                                <div className="flex items-start gap-2.5 mt-3.5 bg-purple-50/50 border border-purple-100 rounded p-3">
                                    <AlertCircle size={14} className="text-purple-600 mt-0.5 flex-shrink-0" />
                                    <p className="text-[10px] text-purple-800 font-semibold leading-relaxed">
                                        Talep yayınlandığında, kriterlerinize uyan onaylı satıcılara anlık bildirim gönderilerek teklif sunmaları sağlanır.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            }
            right={
                category.right_widgets?.length > 0 &&
                <FormWidgets
                    widgets={category.right_widgets}
                    contextValues={{
                        summaryTitle: "Talep Özeti",
                        // "Talep Özeti" + "Form Tamamlanma Oranı" paneli artık
                        // hardcoded değil — bir "hazır widget" (form_progress_summary,
                        // bkz. FormWidgets.jsx). İçeriği sayfaya özgü olduğu için
                        // (schema/başlık/bütçe burada hesaplanıyor) contextValues
                        // ile besleniyor, tıpkı fiyat kıyaslama widget'larının
                        // contextValues.marka/model beklemesi gibi. Admin bu
                        // widget'ı kategoriden kaldırırsa panel görünmez.
                        summary: (
                            <>
                                <p className="text-xs font-bold text-purple-950 truncate">{title || `${category.name} Talebi`}</p>
                                <p className="text-[10px] text-purple-700 font-medium">
                                    {maxBudget ? `Bütçe: en fazla ${Number(maxBudget).toLocaleString("tr-TR")} ₺` : "Bütçe belirtilmedi"}
                                </p>
                                {visibleStatSchema.length > 0 && (
                                    <p className="text-[10px] text-purple-700 font-medium">{filledDynamicCount}/{visibleStatSchema.length} özellik dolduruldu</p>
                                )}
                            </>
                        ),
                        checks: [
                            { ok: !!title.trim(), label: "Başlık girildi", warn: "Başlık girilmedi" },
                            { ok: !!maxBudget && Number(maxBudget) > 0, label: "Bütçe belirtildi", warn: "Bütçe belirtilmedi" },
                            { ok: !!duration.expires_at, label: "Yayın süresi seçildi", warn: "Yayın süresi seçilmedi" },
                            ...visibleStatSchema.filter(sf => sf.required).map(sf => ({
                                ok: dynamicFieldHasValue(sf, mergedValues[sf.key]),
                                label: `${sf.label} dolduruldu`,
                                warn: `${sf.label} dolduruldu`,
                            })),
                        ],
                        tips: [
                            { icon: <Zap size={13} />, color: "text-amber-400", bg: "border-gray-800", text: "Ne kadar çok alan doldurursanız, size o kadar isabetli teklifler gelir." },
                        ],
                    }}
                />
            }
        />
    )
}
