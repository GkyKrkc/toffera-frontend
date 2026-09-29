// ─────────────────────────────────────────────────────────────
// useDemandForm.js
// Tüm talep (demand) kategorilerinin PAYLAŞTIĞI state ve iş mantığı.
// Kategoriye özel alanlar (features, kaskad seçimler) index.jsx'te kalır;
// burada yalnızca her kategoride tekrar eden ortak alanlar yönetilir:
//   condition, features, maxBudget, title, desc, duration, errors, submit
//   akışı, dosya yükleme.
//
// NOT: "matchPercent" (Minimum Eşleşme Oranı) buradan tamamen kaldırıldı —
// özellik tümüyle silindi, talep sahibi zaten gelen her teklifte gerçek
// eşleşme yüzdesini görüyor (bkz. GenericDemandPage.jsx üstündeki not).
//
// Kategoriye özel index.jsx bu hook'u çağırır, dönen değerleri form/left/right'a
// props olarak dağıtır. Ortak bir davranışı değiştirmek gerektiğinde (ör. submit
// endpoint'i, süre mantığı) yalnızca bu dosya düzenlenir.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback, useRef } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { useAuth } from "@/store/AuthContext.jsx"
import { useToast } from "@/components/ui/Toast.jsx"
import api from "@/lib/axios.js"
import { flattenCascadeFeatures, buildFeatureParts } from "@/components/category/DynamicCategoryFields"

const DEFAULT_HOURS = 24

// 2026-08-21, Gökay: UX incelemesi (rapor 1.3) — "misafir kullanıcı bir
// kategori seçer seçmez, HİÇBİR formu görmeden /login'e atılıyordu". Artık
// misafirler formu BAŞTAN SONA doldurabiliyor; giriş SADECE "Gönder"
// butonuna basıldığında, en son adımda isteniyor. Doldurulan bilgiler
// (dosya yüklemesi HARİÇ — File nesneleri sessionStorage'a yazılamaz)
// sessionStorage'a kaydedilip login/kayıt sonrası aynı sayfaya (bkz.
// AuthPage.jsx redirectAfterLogin → location.state.from) dönüldüğünde geri
// yükleniyor. Anahtar kategoriye özel — aynı anda birden fazla kategori
// için bekleyen taslak biriktirmeye gerek yok, sadece SON denenen saklanır.
const PENDING_KEY = "toffera_pending_demand"

function savePendingDemand(snapshot) {
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(snapshot)) } catch { /* sessionStorage yoksa sessizce vazgeç */ }
}
function readPendingDemand() {
    try {
        const raw = sessionStorage.getItem(PENDING_KEY)
        return raw ? JSON.parse(raw) : null
    } catch { return null }
}
function clearPendingDemand() {
    try { sessionStorage.removeItem(PENDING_KEY) } catch { /* yoksay */ }
}

export function useDemandForm({
                                  categorySlug,          // "vasita" | "gayrimenkul" | ...
                                  initialCondition = "ikinci_el",
                                  initialDurationHours = DEFAULT_HOURS,
                                  schema,                // opsiyonel: form şeması — VERİLİRSE, cascade alanlarının
                                                          // flatten_key'i olan kademeleri buildFeatures OVERRIDE
                                                          // EDİLMEDİYSE otomatik düz "features" anahtarı olarak da
                                                          // yazılır (bkz. DynamicCategoryFields.jsx
                                                          // flattenCascadeFeatures notu). buildFeatures verilmişse
                                                          // (ör. vehicle/index.jsx'in kendi özel akışı) bu ADIM
                                                          // ATLANIR — o zaman flatten sorumluluğu tamamen
                                                          // buildFeatures'ta kalır, karışıklık olmasın diye.
                                  buildFeatures,         // () => kategoriye özel features nesnesi (index'te tanımlanır)
                                  validateBeforeSubmit,  // () => boolean; false ise submit iptal
                                  onSubmitted,           // opsiyonel: başarı sonrası çağrılır
                              } = {}) {
    const { isAuthenticated, loading: authLoading } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const toast = useToast()

    // ── Ortak state ──
    const [condition, setCondition] = useState(initialCondition)
    const [features, setFeatures] = useState({})
    const [maxBudget, setMaxBudget] = useState("")
    const [title, setTitle] = useState("")
    const [desc, setDesc] = useState("")
    const [uploadFile, setUploadFile] = useState(null)   // ekspertiz / tapu / fatura vb.
    const [duration, setDuration] = useState({
        mode: "preset",
        duration_hours: initialDurationHours,
        expires_at: new Date(Date.now() + initialDurationHours * 3600000).toISOString(),
    })
    const [errors, setErrors] = useState({})
    const [currentStep, setCurrentStep] = useState(1)
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)   // başarı ekranı bayrağı
    const [result, setResult] = useState(null)          // backend'den dönen talep verisi (no vb.)
    const [generatingAi, setGeneratingAi] = useState(false)

    const setFeature = useCallback((k, v) => setFeatures(f => ({ ...f, [k]: v })), [])
    const setError = useCallback((k, v) => setErrors(e => ({ ...e, [k]: v })), [])
    const clearError = useCallback((k) => setErrors(e => ({ ...e, [k]: "" })), [])

    // Süre seçimi (preset buton -> saat)
    const setDurationHours = useCallback((hrs) => {
        setDuration({
            mode: "preset",
            duration_hours: hrs,
            expires_at: new Date(Date.now() + hrs * 3600000).toISOString(),
        })
    }, [])

    // Formu tamamen sıfırla (ör. condition değişince)
    const resetForm = useCallback(() => {
        setFeatures({})
        setMaxBudget("")
        setTitle("")
        setDesc("")
        setUploadFile(null)
        setErrors({})
        setCurrentStep(1)
    }, [])

    // 2026-08-21, Gökay: UX incelemesi (rapor 1.3) — ESKİDEN burada
    // "!isAuthenticated ise anasayfaya at" guard'ı vardı, misafirler formu
    // hiç görmeden geri atılıyordu. Artık misafirler SERBEST — bu guard
    // TAMAMEN KALDIRILDI. Bunun yerine: giriş yapılınca (isAuthenticated
    // true olunca) sessionStorage'da BU kategoriye ait bekleyen bir taslak
    // varsa (bkz. PENDING_KEY) geri yüklenir — kullanıcı /login'den
    // döndüğünde kaldığı yerden devam edebilsin diye (bkz. submit()
    // içindeki kaydetme noktası). Sadece BİR KERE geri yükleniyor
    // (restoredRef) — aksi halde her render'da tekrar tekrar üzerine
    // yazardı.
    const restoredRef = useRef(false)
    useEffect(() => {
        if (authLoading || !isAuthenticated || restoredRef.current) return
        const pending = readPendingDemand()
        if (!pending || pending.categorySlug !== categorySlug) return
        restoredRef.current = true
        setCondition(pending.condition ?? initialCondition)
        setFeatures(pending.features ?? {})
        setMaxBudget(pending.maxBudget ?? "")
        setTitle(pending.title ?? "")
        setDesc(pending.desc ?? "")
        if (pending.duration) setDuration(pending.duration)
        clearPendingDemand()
        toast({ message: "Doldurduğunuz bilgiler geri yüklendi — dilerseniz gözden geçirip talebinizi gönderebilirsiniz." })
    }, [authLoading, isAuthenticated, categorySlug])

    // ── Adım gezinme ──
    const nextStep = useCallback((validateStep) => {
        if (!validateStep || validateStep(currentStep)) {
            setCurrentStep(s => Math.min(s + 1, 3))
            window.scrollTo({ top: 0, behavior: "smooth" })
        }
    }, [currentStep])

    const prevStep = useCallback(() => {
        setCurrentStep(s => Math.max(s - 1, 1))
        window.scrollTo({ top: 0, behavior: "smooth" })
    }, [])

    // ── Ortak submit akışı ──
    // buildFeatures() index.jsx'te kategoriye özel feature payload'ını döndürür.
    const submit = useCallback(async () => {
        if (validateBeforeSubmit && !validateBeforeSubmit()) return

        // 2026-08-21, Gökay: UX incelemesi (rapor 1.3) — giriş şartı artık
        // en son ANDA, "Gönder"e basılınca soruluyor (bkz. yukarıdaki dosya
        // başı notu). Dosya (uploadFile) HARİÇ tüm form verisi
        // sessionStorage'a yazılıp AuthPage.jsx'in zaten var olan
        // "location.state.from" mekanizmasıyla (bkz. RequireAuth.jsx'teki
        // AYNI desen) aynı sayfaya dönülüyor — restore useEffect'i (yukarıda)
        // login sonrası bu taslağı geri yükler.
        if (!isAuthenticated) {
            savePendingDemand({ categorySlug, condition, features, maxBudget, title, desc, duration })
            toast({ message: uploadFile ? "Devam etmek için giriş yapın — dosya hariç bilgileriniz saklanacak." : "Talebinizi gönderebilmek için giriş yapın ya da kaydolun." })
            navigate("/login", { state: { from: location } })
            return
        }

        setSubmitting(true)
        try {
            // Dosya (varsa) önce yüklenir
            let uploadUrl = null
            if (uploadFile) {
                const fd = new FormData()
                fd.append("file", uploadFile)
                fd.append("type", categorySlug === "gayrimenkul" ? "estate_document" : "expertise")
                const up = await api.post("/uploads/document", fd, {
                    headers: { "Content-Type": "multipart/form-data" },
                })
                uploadUrl = up.data?.url || null
            }

            const featurePayload = buildFeatures
                ? buildFeatures({ uploadUrl })
                : { ...features, ...flattenCascadeFeatures(schema, features) }

            const res = await api.post("/buyer/demands", {
                category_slug: categorySlug,
                condition,
                title: title.trim(),
                description: desc.trim().substring(0, 1000),
                max_budget: maxBudget || null,
                duration_hours: duration.duration_hours || null,
                expires_at: duration.expires_at || null,
                features: featurePayload,
            })

            // Backend'den dönen talep verisini sakla (talep no vb.)
            const data = res?.data?.data || res?.data || {}
            const demandNo = data.demand_no || data.reference_no || data.code
                || (data.id ? `TM-${new Date().getFullYear()}-${String(data.id).padStart(6, "0")}` : null)

            setResult({ ...data, demandNo })
            toast({ message: "Talebiniz başarıyla iletildi!", type: "success" })
            setSubmitted(true)               // başarı ekranını göster
            if (onSubmitted) onSubmitted(data)
        } catch (err) {
            // 2026-09-29: sunucu zorunlu dinamik alanları da doğruluyor
            // (DynamicFieldValidator) — alan bazlı hatalar ilgili alanın
            // altında görünsün diye form hatalarına da işleniyor.
            const fieldErrors = err?.response?.data?.errors
            if (fieldErrors && typeof fieldErrors === "object") {
                setErrors(prev => ({
                    ...prev,
                    ...Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
                }))
            }
            toast({ message: err?.response?.data?.message || "Gönderim başarısız.", type: "error" })
        } finally {
            setSubmitting(false)
        }
    }, [
        categorySlug, condition, features, maxBudget, title, desc,
        duration, uploadFile, schema, buildFeatures,
        validateBeforeSubmit, onSubmitted,
        isAuthenticated, navigate, location, toast,
    ])

    // ── "Başlık ve Açıklamayı AI ile Oluştur" ──
    // 2026-08-26, Gökay isteği: "seçilen özelliklere göre başlık ve açıklama
    // oluşturma işlemini yapay zeka ile otomatik olarak yaptırsak" — ücretsiz
    // Gemini API'si (bkz. backend App\Services\AiDemandTextGenerator).
    // "parts", buildFeatureParts (DynamicCategoryFields.jsx) ile buildAutoTitleDescription
    // (şablon-tabanlı üretim) İLE AYNI ham veriyi paylaşır — sadece backend'e
    // gönderilip bir LLM'e yorumlatılır. Formu dolduran alanlar (features)
    // buradan okunur; her sayfa kendi şemasını (aiSchema) geçirir çünkü
    // özel akışlı sayfalarda (vehicle/index.jsx gibi) "schema" hook'a hiç
    // verilmeyebilir.
    const generateAiText = useCallback(async (categoryName, aiSchema) => {
        if (!isAuthenticated) {
            toast({ message: "Bu özelliği kullanmak için giriş yapmalısınız." })
            return
        }
        setGeneratingAi(true)
        try {
            const parts = buildFeatureParts(aiSchema, features)
            const res = await api.post("/buyer/demands/ai-generate-text", {
                category_name: categoryName,
                parts,
            })
            setTitle(res.data?.title || "")
            setDesc(res.data?.description || "")
            toast({ message: "Başlık ve açıklama yapay zeka ile oluşturuldu — dilerseniz düzenleyebilirsiniz." })
        } catch (err) {
            toast({ message: err?.response?.data?.message || "Yapay zeka ile oluşturma başarısız.", type: "error" })
        } finally {
            setGeneratingAi(false)
        }
    }, [isAuthenticated, features, toast])

    return {
        // durum bayrakları
        authLoading, isAuthenticated,
        // dış araçlar
        navigate, toast,
        // state + setter'lar
        condition, setCondition,
        features, setFeatures, setFeature,
        maxBudget, setMaxBudget,
        title, setTitle,
        desc, setDesc,
        uploadFile, setUploadFile,
        duration, setDuration, setDurationHours,
        errors, setErrors, setError, clearError,
        currentStep, setCurrentStep,
        submitting, submitted, result,
        generatingAi,
        // aksiyonlar
        resetForm, nextStep, prevStep, submit, generateAiText,
    }
}