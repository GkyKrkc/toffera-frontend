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
import { readDemandDraft, saveDemandDraft, clearDemandDraft } from "@/lib/demandDraft"

const DEFAULT_HOURS = 24

// 2026-08-21, Gökay: UX incelemesi (rapor 1.3) — misafirler formu BAŞTAN
// SONA doldurabiliyor; giriş SADECE "Gönder"e (ya da "AI ile Oluştur"a)
// basıldığında isteniyor.
//
// 2026-10-07, Gökay: eskiden taslak sadece "Gönder"de sessionStorage'a
// yazılıyordu — AI butonu kaydetmeden uyarı veriyordu, kayıt olan kullanıcı
// da profil tamamlamadan sonra ana sayfaya düştüğü için taslak hiç geri
// gelmiyordu. Artık taslak form doldurulurken SÜREKLİ localStorage'a
// yazılıyor (bkz. lib/demandDraft.js) ve geri yükleme OTOMATİK değil:
// sayfa "Yarım kalan talebinize devam etmek ister misiniz?" kartı gösterir
// (pendingDraft → restoreDraft / discardDraft). Dosya yüklemesi saklanamaz.
const isFilled = v => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)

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
                                  draftExtra,            // opsiyonel: taslakla birlikte saklanacak sayfaya özel
                                                          // bilgiler (ör. sihirbaz adımı, başlık elle düzenlendi mi)
                                                          // — restoreDraft() bunları geri döndürür.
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

    // ── Taslak (bkz. dosya başı notu) ──
    // pendingDraft: BU kategoriye ait, henüz "devam et / yeni başla" kararı
    // verilmemiş taslak. Karar verilene kadar otomatik kaydetme KAPALI —
    // yoksa boş açılan form eski taslağın üzerine yazardı. categorySlug
    // sayfa yüklenirken takma addan (emlak) gerçek slug'a (gayrimenkul)
    // dönebildiği için kontrol slug'a bağlı.
    const [pendingDraft, setPendingDraft] = useState(null)
    const [draftDecided, setDraftDecided] = useState(false)
    useEffect(() => {
        if (draftDecided) return
        const d = readDemandDraft()
        setPendingDraft(d && d.categorySlug === categorySlug ? d : null)
    }, [categorySlug, draftDecided])

    const snapshot = useCallback((extra = {}) => ({
        categorySlug, condition, features, maxBudget, title, desc,
        durationHours: duration.duration_hours,
        extra: draftExtra || {},
        ...extra,
    }), [categorySlug, condition, features, maxBudget, title, desc, duration.duration_hours, draftExtra])

    // Kaydetmeye değer bir şey var mı? Başlık/açıklama sayfa tarafından
    // otomatik üretilebiliyor (ör. "Daire Talebi") — sayfa draftExtra'da
    // titleTouched/descTouched veriyorsa sadece ELLE yazılanlar sayılır;
    // yoksa hiç dokunmayan ziyaretçi bir sonraki gelişinde boş bir
    // "devam et" kartı görürdü.
    const titleByUser = draftExtra?.titleTouched ?? true
    const descByUser = draftExtra?.descTouched ?? true
    const hasContent = Object.values(features).some(isFilled) || isFilled(maxBudget)
        || (titleByUser && isFilled(title.trim())) || (descByUser && isFilled(desc.trim()))

    // Otomatik kaydetme — yazarken her tuşta değil, 500 ms durunca.
    useEffect(() => {
        if (submitted || pendingDraft || !hasContent) return
        const t = setTimeout(() => saveDemandDraft(snapshot()), 500)
        return () => clearTimeout(t)
    }, [snapshot, submitted, pendingDraft, hasContent])

    // "Kaldığım yerden devam et" — taslağı forma yükler, sayfaya özel
    // bilgileri (draft.extra, ör. sihirbaz adımı) ve misafirken yarım kalan
    // eylemi (draft.pendingAction: "ai") döndürür; onları sayfa uygular.
    const restoreDraft = useCallback(() => {
        const d = pendingDraft
        if (!d) return null
        setCondition(d.condition ?? initialCondition)
        setFeatures(d.features ?? {})
        setMaxBudget(d.maxBudget ?? "")
        setTitle(d.title ?? "")
        setDesc(d.desc ?? "")
        // Bitiş zamanı kaydedildiği andan değil, ŞİMDİDEN hesaplanır.
        if (d.durationHours) setDurationHours(d.durationHours)
        setPendingDraft(null)
        setDraftDecided(true)
        return d
    }, [pendingDraft, initialCondition, setDurationHours])

    const discardDraft = useCallback(() => {
        clearDemandDraft()
        setPendingDraft(null)
        setDraftDecided(true)
    }, [])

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
        // başı notu). Dosya (uploadFile) HARİÇ tüm form verisi taslağa
        // yazılıp (otomatik kaydetme beklenmeden, hemen) AuthPage.jsx'in
        // "location.state.from" mekanizmasıyla aynı sayfaya dönülüyor —
        // sayfa orada "devam et" kartını gösterir.
        if (!isAuthenticated) {
            saveDemandDraft(snapshot())
            toast({ message: uploadFile ? "Devam etmek için giriş yapın — dosya hariç bilgileriniz saklandı." : "Talebinizi gönderebilmek için giriş yapın ya da kaydolun — bilgileriniz saklandı." })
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
            clearDemandDraft()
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
        isAuthenticated, navigate, location, toast, snapshot,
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
        // 2026-10-07: misafire eskiden sadece uyarı gösteriliyordu ve form
        // kaydedilmiyordu. Artık taslak "ai" bekleyen eylemiyle kaydedilip
        // girişe gidiliyor; dönüşte "devam et"e basınca metin otomatik üretilir.
        if (!isAuthenticated) {
            saveDemandDraft(snapshot({ pendingAction: "ai" }))
            toast({ message: "Yapay zeka ile oluşturmak için giriş yapın ya da kaydolun — bilgileriniz saklandı.", duration: 4500 })
            navigate("/login", { state: { from: location } })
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
            // 2026-10-13: AI yoğunken (503) hata yerine bilgi — form zaten akıllı
            // başlıkla dolu (bkz. buildSmartTitle), kullanıcı gönderebilir.
            toast({ message: title?.trim()
                ? "Yapay zeka şu an yoğun; başlık seçimlerinizden otomatik oluşturuldu, dilerseniz düzenleyin."
                : (err?.response?.data?.message || "Yapay zeka ile oluşturma başarısız."), type: title?.trim() ? "warning" : "error", duration: 5000 })
        } finally {
            setGeneratingAi(false)
        }
    }, [isAuthenticated, features, title, toast, snapshot, navigate, location])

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
        pendingDraft,
        // aksiyonlar
        restoreDraft, discardDraft,
        resetForm, nextStep, prevStep, submit, generateAiText,
    }
}