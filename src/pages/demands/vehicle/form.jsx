// ─────────────────────────────────────────────────────────────
// vehicle/form.jsx
// SADECE araç formunun gövdesi. Formu değiştirmek istediğinizde
// yalnızca bu dosyaya dokunulur. State index.jsx'ten props ile gelir.
//   Adım 1: Model & Donanım        → step1Schema (dinamik motor)
//   Adım 2: Kozmetik & Geçmiş      → step2Schema (dinamik motor) + takas
//           ekspertiz dosyası (bespoke, şema DIŞI — bkz. aşağıdaki not)
//   Adım 3: Bütçe + süre + otomatik başlık/açıklama + yayınla (değişmedi)
//
// Adım 1/2 artık HARDCODED JSX DEĞİL — admin panelinde "Vasıta"
// kategorisine bağlı DynamicForm şemasından (bkz. index.jsx'in
// step1Schema/step2Schema'sı, backend
// 2026_08_09_140000_seed_vehicle_dynamic_form.php) DynamicCategoryFields
// ile render ediliyor — GenericDemandPage.jsx'in kategori alanlarını
// bastığı AYNI bileşen. Sayfanın KENDİ 3 adımlı kabuğu (FormShell) hâlâ
// adım navigasyonunun tek otoritesi (useDemandForm.currentStep 3 ile
// sabit) — DynamicCategoryFields'ın kendi iç sihirbazı (useSteps) BİLEREK
// kullanılmıyor, section başlığı da çakışmasın diye şemadan siliniyor
// (stripSection), çünkü FormShell zaten üstte "Model & Donanım" / "Kozmetik
// & Geçmiş" adım rozetlerini gösteriyor.
//
// "Takas Aracı Ekspertiz" yükleme alanı BİLEREK dinamik şemaya DAHİL
// EDİLMEDİ — useDemandForm'un kendi tekil dosya state'i (uploadFile/
// setUploadFile → submit'te expertise_url olarak Cloudflare/S3'e
// yükleniyor, bkz. index.jsx buildFeatures) zaten var olan, kanıtlanmış
// bir mekanizma; dinamik "file" alanı ise form_id+field_key bazlı AYRI
// bir upload endpoint'i kullanıyor (DynamicUploadController) — ikisini
// karıştırmamak için eski bespoke ExpertiseUpload bileşeni AYNEN korundu.
// ─────────────────────────────────────────────────────────────
import { useRef } from "react"
import {
    Car, Upload, FileText, X, CheckCircle,
    AlertCircle, Loader2, RefreshCw,
} from "lucide-react"
import { sanitizePrice } from "@/pages/demands/_shared/demandFormUtils"
import FormShell from "@/pages/demands/_shared/FormShell"
import DynamicCategoryFields from "@/components/category/DynamicCategoryFields"
import { DURATION_PRESETS } from "./vehicleConfig"

// section başlığını şemadan siler — FormShell zaten adım rozetinde aynı
// başlığı gösterdiği için DynamicCategoryFields'ın kendi bölüm başlığı
// (bkz. o dosyadaki "section !== \"\"" render dalı) tekrar basılmasın diye.
const stripSection = schema => schema.map(f => ({ ...f, section: "" }))

function ExpertiseUpload({ file, onChange }) {
    const ref = useRef(null)
    return (
        <div className="mt-2">
            {!file ? (
                <button type="button" onClick={() => ref.current?.click()}
                        className="w-full flex items-center justify-center gap-2 border border-dashed border-gray-200 hover:border-purple-300 hover:bg-purple-50/30 rounded py-4 transition-all group">
                    <Upload size={15} className="text-gray-300 group-hover:text-purple-400" />
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider group-hover:text-purple-600">Ekspertiz Raporu Yükle</span>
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
export default function VehicleForm(props) {
    const {
        condition, step1Schema, step2Schema, formId,
        features, setFeature,
        maxBudget, setMaxBudget,
        title, setTitle, desc, setDesc,
        duration, setDurationHours,
        uploadFile, setUploadFile,
        budgetEnabled = true, budgetLabel, budgetFormat, durationPresets,
        errors, currentStep, onPrev, onNext,
        submitting, onSubmit,
    } = props

    // Bütçe/Süre artık admin panelinden ("Vasıta" formunun Bütçe/Süre
    // ayarları, bkz. index.jsx) özelleştirilebiliyor — hiç ayarlanmamışsa
    // eski sabit vehicleConfig.js değerleriyle BİREBİR AYNI davranış.
    const presets = durationPresets?.length ? durationPresets : DURATION_PRESETS
    const budgetDisplayLabel = budgetLabel || "Maksimum Bütçe"
    const budgetIsDecimal = budgetFormat === "decimal"

    const cascade = features.marka_model_donanim || {}
    const titlePlaceholder = cascade.marka
        ? [condition === "sifir" ? "Sıfır" : "2. El", features.arac_tipi, cascade.marka, cascade.model, cascade.donanim].filter(Boolean).join(" ") + " arıyorum"
        : "Marka seçince otomatik oluşur..."

    const handleDynamicChange = (key, value) => setFeature(key, value)

    return (
        <FormShell
            icon={Car}
            title={`${condition === "sifir" ? "Sıfır Araç" : "2. El Araç"} Talebi`}
            subtitle={condition === "sifir" ? "Talebiniz kayıtlı plaza ve yetkili bayilere iletilecek" : "Talebiniz galeri ve vasıta danışmanlarına iletilecek"}
            badge={{
                label: condition === "sifir" ? "Plaza & Bayi" : "Vasıta Danışmanı",
                cls: condition === "sifir" ? "bg-sky-50 text-sky-700 border-sky-200" : "bg-gray-50 text-gray-700 border-gray-200",
            }}
            steps={[
                { step: 1, title: "Model & Donanım" },
                { step: 2, title: "Kozmetik & Geçmiş" },
                { step: 3, title: "Bütçe & Yayın" },
            ]}
            currentStep={currentStep}
            onPrev={onPrev}
            onNext={onNext}
            resetKey={`${condition}-${features.arac_tipi || ""}`}
        >
            {/* ── ADIM 1 — Model & Donanım (dinamik) ── */}
            {currentStep === 1 && (
                <DynamicCategoryFields
                    schema={stripSection(step1Schema)}
                    values={features}
                    onChange={handleDynamicChange}
                    errors={errors}
                    formId={formId}
                />
            )}

            {/* ── ADIM 2 — Kozmetik & Geçmiş (dinamik) + Takas Ekspertiz ── */}
            {currentStep === 2 && (
                <div className="space-y-4">
                    <DynamicCategoryFields
                        schema={stripSection(step2Schema)}
                        values={features}
                        onChange={handleDynamicChange}
                        errors={errors}
                        formId={formId}
                    />
                    {condition === "ikinci_el" && features.takas && (
                        <div className="bg-gray-50 border border-gray-200 rounded p-3">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-1">Takas Aracı Ekspertiz <span className="text-gray-400 font-normal normal-case">(opsiyonel)</span></p>
                            <ExpertiseUpload file={uploadFile} onChange={setUploadFile} />
                        </div>
                    )}
                </div>
            )}

            {/* ── ADIM 3 ── */}
            {currentStep === 3 && (
                <div className="space-y-4">
                    {budgetEnabled && (
                    <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-3 pb-2 border-b border-gray-100">BÜTÇE LİMİTLERİ</p>
                        <div className="flex flex-col gap-1 text-left max-w-xs">
                            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{budgetDisplayLabel} <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <input type="text" inputMode={budgetIsDecimal ? "decimal" : "numeric"}
                                       value={budgetIsDecimal ? maxBudget : (maxBudget ? Number(maxBudget).toLocaleString("tr-TR") : "")}
                                       onChange={e => setMaxBudget(budgetIsDecimal ? e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1") : sanitizePrice(e.target.value))}
                                       placeholder="ör. 1.500.000" className={`w-full px-3 py-2.5 pr-8 bg-gray-50 border text-xs font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 ${errors.maxBudget ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₺</span>
                            </div>
                            {maxBudget && Number(maxBudget) > 0 && <p className="text-[10px] text-purple-700 font-bold">{Number(maxBudget).toLocaleString("tr-TR")} ₺</p>}
                            {errors.maxBudget && <p className="text-[10px] text-red-600 font-bold">{errors.maxBudget}</p>}
                        </div>
                    </div>
                    )}

                    <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-3 pb-2 border-b border-gray-100">İLAN AKTİF KALMA SÜRESİ</p>
                        <div className="flex gap-2">
                            {presets.map(({ label, hrs }) => {
                                const sel = duration.duration_hours === hrs
                                return <button key={hrs} type="button" onClick={() => setDurationHours(hrs)} className={`flex-1 py-1.5 rounded text-[10px] font-bold border transition-all ${sel ? "bg-purple-700 text-white border-purple-700 shadow-sm" : "bg-gray-50 text-gray-700 border-gray-200 hover:border-purple-300 hover:bg-purple-50"}`}>{label}</button>
                            })}
                        </div>
                        {duration.expires_at && duration.duration_hours > 0 && (
                            <div className="mt-2.5 bg-purple-50 border border-purple-100 rounded px-3 py-2 flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 flex-shrink-0" />
                                <span className="text-[10px] font-bold text-purple-800">{new Date(duration.expires_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" })} tarihine kadar yayında kalacak</span>
                            </div>
                        )}
                    </div>

                    <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-3 pb-2 border-b border-gray-100">TALEP BAŞLIĞI & DETAYLI AÇIKLAMA</p>
                        <div className="flex items-center gap-2 mb-1.5">
                            <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                                   placeholder={titlePlaceholder}
                                   className={`flex-1 px-2.5 py-2 bg-gray-50 border text-[11px] font-medium text-gray-700 rounded outline-none focus:bg-white transition-all placeholder:text-gray-400 ${errors.title ? "border-red-400" : "border-gray-200 hover:border-gray-300 focus:border-purple-400"}`} />
                            {cascade.marka && (
                                <button type="button"
                                        onClick={() => setTitle(titlePlaceholder)}
                                        className="flex-shrink-0 flex items-center gap-1 px-2.5 py-2 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 rounded text-[10px] font-bold transition-colors whitespace-nowrap">
                                    <RefreshCw size={10} /> Yenile
                                </button>
                            )}
                        </div>
                        {errors.title && <p className="text-[10px] text-red-600 font-bold mb-1.5">{errors.title}</p>}
                        <p className="text-[9px] font-bold text-gray-400 mb-1.5">Açıklama seçimlerinize göre otomatik oluşturulur — dilerseniz düzenleyebilirsiniz.</p>
                        <textarea
                            value={desc} onChange={e => setDesc(e.target.value)}
                            rows={5}
                            placeholder="Marka, model ve diğer özellikleri seçtikçe detaylı açıklama burada otomatik oluşur..."
                            className="w-full px-2.5 py-2 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:bg-white text-[11px] font-medium text-gray-700 rounded outline-none resize-none transition-all placeholder:text-gray-400 leading-relaxed" />
                    </div>

                    <div className="pt-4 border-t border-gray-100">
                        <button type="button" onClick={onSubmit} disabled={submitting}
                                className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm">
                            {submitting
                                ? <><Loader2 size={15} className="animate-spin" /> Araç Talebi Gönderiliyor...</>
                                : <><CheckCircle size={15} /> Talebi Onaylı Vasıta Uzmanlarına Gönder</>}
                        </button>
                        <div className="flex items-start gap-2.5 mt-3.5 bg-purple-50/50 border border-purple-100 rounded p-3">
                            <AlertCircle size={14} className="text-purple-600 mt-0.5 flex-shrink-0" />
                            <p className="text-[10px] text-purple-800 font-semibold leading-relaxed">
                                Talep yayınlandığında, kriterlerinize birebir uyan onaylı galeri, plaza ve vasıta danışmanlarına anlık SMS, mobil push ve e-posta bildirimi gönderilerek teklif sunmaları sağlanır.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </FormShell>
    )
}
