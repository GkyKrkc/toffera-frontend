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
import { Package, CheckCircle, Loader2, AlertCircle, ShieldCheck } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"
import DemandLayout from "@/pages/demands/_shared/DemandLayout"
import FormWidgets from "@/components/category/FormWidgets"
import DynamicCategoryFields, { dynamicFieldHasValue, isSectionWizard, isFieldVisible } from "@/components/category/DynamicCategoryFields"
import Header from "@/components/layout/Header"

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

    // Kategori bilgisi (schema/form_id/limit) — liste sayfasıyla AYNI
    // endpoint, tek doğru kaynak.
    useEffect(() => {
        setCategoryLoading(true)
        api.get("/my-portfolio/available-categories")
            .then(res => {
                const cat = (res.data.data || []).find(c => c.slug === categorySlug)
                if (!cat) { setNotFound(true); return }
                setCategory(cat)
                setForm(f => ({ ...f, category_id: cat.id }))
            })
            .catch(() => setNotFound(true))
            .finally(() => setCategoryLoading(false))
    }, [categorySlug])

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
            })
            .catch(() => setNotFound(true))
            .finally(() => setItemLoading(false))
    }, [isEdit, id])

    const schema = category?.form_schema || []
    const statSchema = schema.filter(f => f.type !== "divider")
    // bkz. GenericDemandPage.jsx'teki AYNI not — visible_if koşulu
    // sağlanmayan (şu an ekranda olmayan) alanlar zorunluluk/tamamlanma
    // sayaçlarına dahil edilmemeli.
    const visibleStatSchema = statSchema.filter(f => isFieldVisible(f, form.features))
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
    }

    const validateAndSubmit = async () => {
        const e = {}
        visibleStatSchema.forEach(field => {
            if (!field.required) return
            if (!dynamicFieldHasValue(field, form.features[field.key])) e[field.key] = `${field.label} zorunludur.`
        })
        if (!form.title.trim()) e.title = "Başlık boş bırakılamaz."

        setErrors(e)
        if (Object.keys(e).length > 0) {
            toast({ message: Object.values(e)[0], type: "error" })
            return
        }

        setSaving(true)
        try {
            if (isEdit) {
                await api.put(`/my-portfolio/${id}`, form)
                toast({ message: "Güncellendi." })
            } else {
                await api.post("/portfolio", form)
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

    const filledDynamicCount = visibleStatSchema.filter(field => dynamicFieldHasValue(field, form.features[field.key])).length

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

                        <div>
                            <SectionHeader>BAŞLIK & AÇIKLAMA</SectionHeader>
                            <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                                   placeholder={`${category.name} ilanı için başlık`}
                                   className={`w-full px-2.5 py-2 bg-gray-50 border text-[11px] font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 mb-1.5 ${errors.title ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                            {errors.title && <p className="text-[10px] text-red-600 font-bold mb-1.5">{errors.title}</p>}
                            <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={4}
                                      placeholder="Bu kayıt hakkında ek detay ekleyin (opsiyonel)..."
                                      className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none resize-none transition-all placeholder:text-gray-400 leading-relaxed" />
                        </div>

                        <div>
                            <SectionHeader>FİYAT & KONUM</SectionHeader>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                                <div className="flex flex-col gap-1 text-left">
                                    <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Fiyat (TL)</label>
                                    <input type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                                           placeholder="ör. 15000"
                                           className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none transition-all placeholder:text-gray-400" />
                                </div>
                                <div className="flex flex-col gap-1 text-left">
                                    <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">İlçe</label>
                                    <input type="text" value={form.district} onChange={e => setForm(f => ({ ...f, district: e.target.value }))}
                                           placeholder="ör. Kadıköy"
                                           className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none transition-all placeholder:text-gray-400" />
                                </div>
                            </div>
                        </div>

                        {schema.length > 0 && (
                            <div>
                                {!wizardActive && <SectionHeader>{category.name.toUpperCase()} ÖZELLİKLERİ</SectionHeader>}
                                <DynamicCategoryFields schema={schema} values={form.features} onChange={setFeature} errors={errors} formId={category.form_id} useSteps={!!category.form_uses_steps} onStepChange={setWizardStepInfo} stepBarFullBleed />
                            </div>
                        )}

                        <FormWidgets widgets={category.middle_widgets} categoryId={category.id} contextValues={{ portfolioMedia: portfolioMediaContext }} />

                        {isLastWizardStep && (
                            <div className="pt-4 border-t border-gray-100">
                                <button type="button" onClick={validateAndSubmit} disabled={saving || limitReached}
                                        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm">
                                    {saving
                                        ? <><Loader2 size={15} className="animate-spin" /> Kaydediliyor...</>
                                        : <><CheckCircle size={15} /> {isEdit ? "Değişiklikleri Kaydet" : "Portföye Ekle"}</>}
                                </button>
                            </div>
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
                                ok: dynamicFieldHasValue(sf, form.features[sf.key]),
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
