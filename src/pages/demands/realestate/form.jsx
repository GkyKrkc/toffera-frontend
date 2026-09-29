// ─────────────────────────────────────────────────────────────
// realestate/form.jsx
// SADECE emlak formunun gövdesi. Formu değiştirmek için yalnızca buraya dokunulur.
//   Adım 1: İşlem Tipi + Kategori + Bekleme + Lokasyon   → step1Schema (dinamik)
//   Adım 2: Yapısal Özellikler + Kabul Edilemez + Deprem → step2Schema (dinamik)
//   Adım 3: Bütçe + (satılıksa) Tapu & Finansman + Belge + Süre + Başlık/Açıklama + Yayınla
//
// Adım 1/2 artık HARDCODED JSX/useTurkiyeLocation DEĞİL — admin panelinde
// "Gayrimenkul" kategorisine bağlı DynamicForm şemasından (bkz. index.jsx'in
// step1Schema/step2Schema/step3Schema, backend
// 2026_08_09_150000_seed_realestate_dynamic_form.php) DynamicCategoryFields
// ile render ediliyor. Sayfanın KENDİ 3 adımlı kabuğu (FormShell) hâlâ adım
// navigasyonunun tek otoritesi — DynamicCategoryFields'ın kendi iç
// sihirbazı BİLEREK kullanılmıyor (vehicle/form.jsx'teki AYNI gerekçe).
//
// "Tapu & Finansman" alanları (tapu_durumu, kredi_uygunluk) şemada zaten
// visible_if:{islem_tipi=Satılık} taşıyor — DynamicCategoryFields bunları
// otomatik gizler, ama etraflarındaki başlıklı kutu yine de features.islem_tipi
// kontrolüyle GİZLENİYOR (boş kutu görünmesin diye).
//
// "Tapu / Ekspertiz Belgesi" yükleme alanı BİLEREK dinamik şemaya DAHİL
// EDİLMEDİ — vehicle/form.jsx'teki ExpertiseUpload ile AYNI gerekçe:
// useDemandForm'un kendi tekil dosya state'i (uploadFile/setUploadFile →
// submit'te belgedosya_url olarak yükleniyor, bkz. index.jsx buildFeatures).
// ─────────────────────────────────────────────────────────────
import { useRef } from "react"
import {
    Building2, Upload, FileText, X, CheckCircle, AlertCircle, Loader2, Sparkles,
} from "lucide-react"
import FormShell from "@/pages/demands/_shared/FormShell"
import DynamicCategoryFields from "@/components/category/DynamicCategoryFields"

// section başlığını şemadan siler — FormShell zaten adım rozetinde aynı
// başlığı gösterdiği için DynamicCategoryFields'ın kendi bölüm başlığı
// tekrar basılmasın diye (vehicle/form.jsx'teki AYNI yardımcı).
const stripSection = schema => schema.map(f => ({ ...f, section: "" }))

function DocumentUpload({ file, onChange }) {
    const ref = useRef(null)
    return (
        <div className="mt-2">
            {!file ? (
                <button type="button" onClick={() => ref.current?.click()}
                        className="w-full flex items-center justify-center gap-2 border border-dashed border-gray-200 hover:border-purple-300 hover:bg-purple-50/30 rounded py-4 transition-all group">
                    <Upload size={15} className="text-gray-300 group-hover:text-purple-400" />
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider group-hover:text-purple-600">Tapu / Belge Yükle</span>
                    <span className="text-[9px] text-gray-300 font-medium">PDF · JPG · PNG · max 10MB</span>
                </button>
            ) : (
                <div className="flex items-center gap-3 px-4 py-3 bg-green-50 border border-green-200 rounded">
                    <FileText size={16} className="text-green-700 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold text-green-900 truncate">{file.name}</p>
                        <p className="text-[9px] text-green-600 font-medium">{(file.size / 1024).toFixed(0)} KB · Yüklendi</p>
                    </div>
                    <button type="button" onClick={() => { onChange(null); if (ref.current) ref.current.value = "" }} className="w-6 h-6 flex items-center justify-center rounded hover:bg-green-200 text-green-600 transition-colors"><X size={12} /></button>
                </div>
            )}
            <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f && f.size <= 10 * 1024 * 1024) onChange(f) }} />
        </div>
    )
}

// ── Form gövdesi ──────────────────────────────────────────────
export default function RealEstateForm(props) {
    const {
        condition, step1Schema, step2Schema, step3Schema, budgetDurationSchema, formId,
        features, setFeature,
        maxBudget, setMaxBudget,
        title, setTitle, desc, setDesc,
        duration, setDurationHours,
        uploadFile, setUploadFile,
        errors, currentStep, onPrev, onNext,
        submitting, onSubmit,
        generatingAi, onAiGenerate,
    } = props

    const isSatilik = features.islem_tipi === "Satılık"

    // Bütçe (max_budget) ve Süre (duration_hours) — 2026-08-30, Gökay
    // isteği ("bütçe ve süre admin panelinden oluşturulsun, hazır modüller
    // içinden eklenmedikçe frontend'de gözükmesin"): eski SABİT "BÜTÇE
    // LİMİTLERİ" / "TALEBİN AKTİF KALACAĞI SÜRE" blokları kaldırıldı — bkz.
    // vehicle/form.jsx'teki AYNI köprü deseni. budgetDurationSchema
    // (index.jsx'te schema'dan system_budget/system_duration tipleri
    // filtrelenerek hazırlanır) BOŞSA bu adımda hiçbir bütçe/süre alanı
    // GÖRÜNMEZ. "step3Schema" burada FARKLI bir şey (Tapu & Finansman,
    // sadece satılıkta) — isim çakışmasın diye ayrı tutuldu.
    const handleDynamicChange = (key, value) => {
        if (key === "max_budget") { setMaxBudget(value); return }
        if (key === "duration_hours") { setDurationHours(value); return }
        setFeature(key, value)
    }
    const budgetDurationValues = { ...features, max_budget: maxBudget, duration_hours: duration.duration_hours }

    return (
        <FormShell
            icon={Building2}
            title="Yeni Gayrimenkul Talebi"
            subtitle="Talebiniz uzman acente ve brokerların portföyleriyle eşleştirilir"
            badge={{
                label: condition === "sifir" ? "Projeden · 1. El" : "Hazır Mülk · 2. El",
                cls: condition === "sifir" ? "bg-green-50 text-green-800 border-green-200" : "bg-gray-50 text-gray-700 border-gray-200",
            }}
            steps={[
                { step: 1, title: "Konum & Mülk Tipi" },
                { step: 2, title: "Yapısal Özellikler" },
                { step: 3, title: "Finansman & Yayın" },
            ]}
            currentStep={currentStep}
            onPrev={onPrev}
            onNext={onNext}
            resetKey={`${condition}-${features.kategori || ""}`}
        >
            {/* ── ADIM 1 — Lokasyon & Mülk Tipi (dinamik) ── */}
            {currentStep === 1 && (
                <DynamicCategoryFields
                    schema={stripSection(step1Schema)}
                    values={features}
                    onChange={handleDynamicChange}
                    errors={errors}
                    formId={formId}
                />
            )}

            {/* ── ADIM 2 — Yapısal Özellikler (dinamik) ── */}
            {currentStep === 2 && (
                <DynamicCategoryFields
                    schema={stripSection(step2Schema)}
                    values={features}
                    onChange={handleDynamicChange}
                    errors={errors}
                    formId={formId}
                />
            )}

            {/* ── ADIM 3 ── */}
            {currentStep === 3 && (
                <div className="space-y-4">
                    {/* Bütçe & Süre — admin modülüyle eklenmişse gösterilir */}
                    {budgetDurationSchema.length > 0 && (
                        <DynamicCategoryFields
                            schema={stripSection(budgetDurationSchema)}
                            values={budgetDurationValues}
                            onChange={handleDynamicChange}
                            errors={errors}
                            formId={formId}
                        />
                    )}

                    {/* Tapu & Kredi — sadece satılık (dinamik alanlar + bespoke belge yükleme) */}
                    {isSatilik && (
                        <div className="bg-gray-50 border border-gray-200 rounded p-3 space-y-3">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-1">TAPU & KREDİ BİLGİSİ</p>
                            <DynamicCategoryFields
                                schema={stripSection(step3Schema)}
                                values={features}
                                onChange={handleDynamicChange}
                                errors={errors}
                                formId={formId}
                            />
                            <div className="border-t border-gray-200 pt-3">
                                <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-1">Tapu / Ekspertiz Belgesi <span className="text-gray-400 font-normal normal-case">(opsiyonel)</span></p>
                                <DocumentUpload file={uploadFile} onChange={setUploadFile} />
                            </div>
                        </div>
                    )}

                    {/* Başlık & Açıklama */}
                    <div>
                        <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-gray-100">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">TALEP BAŞLIĞI & DETAYLI AÇIKLAMA</p>
                            <button type="button" onClick={onAiGenerate} disabled={generatingAi}
                                    className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-purple-600 hover:text-purple-800 disabled:opacity-50 transition-colors">
                                {generatingAi ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                AI ile Oluştur
                            </button>
                        </div>
                        <div className="flex items-center gap-2 mb-1.5">
                            <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                                   placeholder="Lokasyon seçince otomatik oluşur..."
                                   className={`flex-1 px-2.5 py-2 bg-gray-50 border text-[11px] font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 ${errors.title ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                        </div>
                        {errors.title && <p className="text-[10px] text-red-600 font-bold mb-1.5">{errors.title}</p>}
                        <p className="text-[9px] font-bold text-gray-400 mb-1.5">Açıklama seçimlerinize göre otomatik oluşturulur — dilerseniz düzenleyebilirsiniz.</p>
                        <textarea
                            value={desc} onChange={e => setDesc(e.target.value)}
                            rows={5}
                            placeholder="Konum, oda, m² ve diğer özellikleri seçtikçe detaylı açıklama burada otomatik oluşur..."
                            className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none resize-none transition-all placeholder:text-gray-400 leading-relaxed" />
                    </div>

                    {/* Yayınla */}
                    <div className="pt-4 border-t border-gray-100">
                        <button type="button" onClick={onSubmit} disabled={submitting}
                                className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm">
                            {submitting
                                ? <><Loader2 size={15} className="animate-spin" /> Gayrimenkul Talebi Gönderiliyor...</>
                                : <><CheckCircle size={15} /> Talebi Onaylı Gayrimenkul Profesyonellerine Gönder</>
                            }
                        </button>
                        <div className="flex items-start gap-2.5 mt-3.5 bg-purple-50/50 border border-purple-100 rounded p-3">
                            <AlertCircle size={14} className="text-purple-600 mt-0.5 flex-shrink-0" />
                            <p className="text-[10px] text-purple-800 font-semibold leading-relaxed">
                                Talep yayınlandığında, kriterlerinize birebir uyan onaylı emlak ofisleri, lisanslı brokerlar ve ilgili inşaat firmalarına anlık SMS, mobil push ve e-posta bildirimi gönderilir.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </FormShell>
    )
}
