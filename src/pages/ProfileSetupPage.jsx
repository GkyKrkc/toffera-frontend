import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import {
    User, Briefcase, FileText, Upload, X, CheckCircle, Clock,
    AlertCircle, RefreshCw, ChevronRight, Loader2, LogOut,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import LocationSelect from "@/components/ui/LocationSelect"
import { demandDraftPath } from "@/lib/demandDraft"

// ─────────────────────────────────────────────────────────────
// ProfileSetupPage.jsx
// 2026-08-18 (Gökay'ın kararı): "kullanıcı girişinden sonra profil
// sayfasına yönlendirmeli ve burada önce hesap türleri seçimi yapılmalı
// ..., sonrasında ise istenen gerekli belgeler sisteme yüklenmeli, ticari
// hesaplarda belge işlemleri sonrasında hesabınız incelemede diyerek,
// admin onayına sunulmalı" — ayrıca "bence hesap türü seçilmeden bişey
// yapılamasın" (tam kilit).
//
// Eskiden kayıt formunun (AuthPage.jsx) 3.-5. adımlarıydı (Adres/Hesap
// Türü/Belgeler) — artık GİRİŞ SONRASI, ayrı ve zorunlu bir sayfa. Buraya
// SADECE RequireAuth.jsx'in yönlendirmesiyle (profil tamamlanmadıysa)
// veya AuthPage.jsx'teki redirectAfterLogin() ile gelinir. Adres +
// Hesap Türü seçilmeden hiçbir korumalı işlev kullanılamaz — bkz. backend
// EnsureProfileComplete middleware ('profile.complete').
// ─────────────────────────────────────────────────────────────

const STEPS = ["Adres", "Hesap Türü", "Belgeler"]
const GROUP_ICON = { individual: User, commercial: Briefcase }

function StepBar({ current, steps }) {
    return (
        <div className="flex items-center mb-6">
            {steps.map((label, i) => (
                <div key={i} className="flex items-center flex-1 last:flex-none">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-meta font-bold flex-shrink-0 transition-all ${
                        i < current ? "bg-green-100 text-green-800" :
                            i === current ? "bg-purple-700 text-white ring-4 ring-purple-50" :
                                "bg-gray-100 text-gray-400"
                    }`}>
                        {i < current ? <CheckCircle size={12} className="stroke-[3]" /> : i + 1}
                    </div>
                    {i < steps.length - 1 && (
                        <div className={`flex-1 h-0.5 mx-1 transition-colors ${i < current ? "bg-green-200" : "bg-gray-200"}`} />
                    )}
                </div>
            ))}
        </div>
    )
}

export default function ProfileSetupPage() {
    const { user, refreshUser, logout } = useAuth()
    const toast    = useToast()
    const navigate = useNavigate()

    // step: 0 Adres, 1 Hesap Türü, 2 Belgeler (sadece belge isteyen ticari
    // gruplarda gösterilir), 3 Tamamlandı.
    const [step,    setStep]    = useState(0)
    const [loading, setLoading] = useState(false)
    const [errors,  setErrors]  = useState({})

    // Profili zaten tamamlanmış biri (ör. geri tuşuyla ya da eski bir
    // sekmeden) buraya gelirse yapacak bir şey yok — ana sayfaya gönder.
    useEffect(() => {
        if (user?.profile_complete) navigate("/", { replace: true })
    }, [user, navigate])

    // ── Adres (il/ilçe zorunlu, mahalle opsiyonel) ──────────────────
    const loc = useTurkiyeLocation()

    const handleSetAddress = async () => {
        setErrors({})
        if (!loc.selectedProvince || !loc.selectedDistrict) {
            setErrors({ address: ["İl ve ilçe seçimi zorunludur."] })
            return
        }
        setLoading(true)
        try {
            await api.post("/register/address", {
                city: loc.selectedProvince.name,
                district: loc.selectedDistrict.name,
                neighborhood: loc.selectedNeighborhood?.name || null,
            })
            setStep(1)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Adres kaydedilemedi.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── Hesap Türü ────────────────────────────────────────────────
    const [groups,          setGroups]          = useState([])
    const [groupsLoading,   setGroupsLoading]    = useState(true)
    const [selectedGroupId, setSelectedGroupId]  = useState(null)
    const [companyName,     setCompanyName]      = useState("")
    const selectedGroup = groups.find(g => g.id === selectedGroupId)

    useEffect(() => {
        api.get("/register/account-type-groups")
            .then(res => setGroups(res.data.data || []))
            .catch(() => setGroups([]))
            .finally(() => setGroupsLoading(false))
    }, [])

    const [requiredDocuments, setRequiredDocuments] = useState([])
    const [files, setFiles] = useState({})
    const fileRefs = useRef({})

    const handleSetType = async () => {
        setErrors({}); setLoading(true)
        try {
            const res = await api.post("/register/set-type", {
                account_type_group_id: selectedGroupId,
                company_name: companyName || undefined,
            })

            if (res.data.requires_documents) {
                setRequiredDocuments(res.data.required_documents || [])
                setStep(2)
            } else {
                // Bireysel ya da belge istemeyen ticari — backend status/rolü
                // burada sabitledi, sunucudaki güncel kullanıcıyı çekiyoruz
                // (account_type_group artık dolu → profile_complete true).
                await refreshUser()
                setStep(3)
            }
        } catch (err) {
            if (err.response?.data?.errors) setErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "Hata oluştu.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── Belgeler (sadece belge isteyen ticari gruplar) ──────────────
    const handleFile = (type, e) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 5 * 1024 * 1024) { toast({ message: "Dosya 5MB'ı geçemez.", type: "error" }); return }
        setFiles(prev => ({ ...prev, [type]: file }))
    }
    const removeFile = (type) => setFiles(prev => { const n = { ...prev }; delete n[type]; return n })

    const uploadDocuments = async () => {
        setLoading(true)
        try {
            const fd = new FormData()
            Object.entries(files).forEach(([type, file]) => fd.append(type, file))
            await api.post("/register/upload-documents", fd, {
                headers: { "Content-Type": "multipart/form-data" },
            })
            await refreshUser()
            setStep(3)
        } catch (err) {
            const first = Object.values(err.response?.data?.errors || {})[0]?.[0]
            toast({ message: first || err.response?.data?.message || "Yükleme başarısız.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    const isAgent = selectedGroup?.kind === "commercial"

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className={`flex-1 max-w-xl mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-8 lg:pb-10`}>
                <div className="w-full bg-white rounded-lg shadow-sm overflow-hidden">
                    <div className="border-b border-gray-100 px-6 pt-6 pb-5 flex items-start justify-between gap-3">
                        <div>
                            <h1 className="text-[20px] font-semibold text-gray-900">Profilinizi tamamlayın</h1>
                            <p className="text-body text-gray-500 mt-1">
                                {step === 0 ? "Önce adresinizi, ardından hesap türünüzü seçin." : step === 1 ? "Siteyi nasıl kullanacağınızı seçin." : step === 2 ? "İşletme hesabı için gereken belgeleri yükleyin." : "Her şey hazır."}
                            </p>
                        </div>
                        {step < 3 && (
                            <button type="button" onClick={logout}
                                    className="flex-shrink-0 inline-flex items-center gap-1.5 min-h-[36px] px-2 text-meta font-medium text-gray-500 hover:text-gray-900">
                                <LogOut size={14} /> Çıkış
                            </button>
                        )}
                    </div>

                    <div className="p-6 sm:p-8">
                        <div className="max-w-sm mx-auto w-full">

                            {step < 3 && <StepBar current={step} steps={STEPS} />}

                            {/* ── Adres ────────────────────────────────── */}
                            {step === 0 && (
                                <div className="flex flex-col gap-4">
                                    <div className="flex items-start gap-2.5 px-3.5 py-3 bg-gray-50 rounded-lg">
                                        <AlertCircle size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
                                        <p className="text-body text-gray-700 leading-relaxed">
                                            Talep oluştururken otomatik kullanılacak adresiniz. <span className="font-semibold">İşletme hesabı açacaksanız</span> firmanızın bulunduğu il ve ilçeyi seçin.
                                        </p>
                                    </div>

                                    <LocationSelect {...loc} showNeighborhood={true} />
                                    {errors.address && <p className="text-meta font-medium text-red-600 flex items-center gap-1"><AlertCircle size={13}/>{errors.address[0]}</p>}

                                    <button onClick={handleSetAddress} disabled={loading || !loc.selectedProvince || !loc.selectedDistrict}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {loading && <RefreshCw size={14} className="animate-spin" />} Devam Et <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}

                            {/* ── Hesap Türü ───────────────────────────── */}
                            {step === 1 && (
                                <div className="flex flex-col gap-4">
                                    {groupsLoading ? (
                                        <div className="flex items-center justify-center py-10">
                                            <Loader2 size={20} className="animate-spin text-purple-500" />
                                        </div>
                                    ) : groups.length === 0 ? (
                                        <p className="text-body text-gray-500 text-center py-6">
                                            Şu anda seçilebilir bir hesap türü bulunamadı, lütfen daha sonra tekrar deneyin.
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Hesap türü">
                                            {groups.map(group => {
                                                const Icon = GROUP_ICON[group.kind] || User
                                                const sel  = selectedGroupId === group.id
                                                const requiresDocs = group.kind === "commercial" && group.required_documents?.length > 0
                                                return (
                                                    <button key={group.id} type="button" role="radio" aria-checked={sel} onClick={() => setSelectedGroupId(group.id)}
                                                            className={`p-4 text-left border rounded-lg transition-colors ${
                                                                sel ? "border-purple-600 bg-purple-50 ring-1 ring-purple-600" : "border-gray-200 hover:border-gray-300"
                                                            }`}>
                                                        <div className="flex items-center justify-between mb-2.5">
                                                            <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${sel ? "bg-purple-100" : "bg-gray-100"}`}>
                                                                <Icon size={18} className={sel ? "text-purple-700" : "text-gray-500"} />
                                                            </span>
                                                            <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${sel ? "border-purple-600" : "border-gray-300"}`} aria-hidden="true">
                                                                {sel && <span className="w-2.5 h-2.5 rounded-full bg-purple-700" />}
                                                            </span>
                                                        </div>
                                                        <p className="text-emph font-semibold text-gray-900">{group.name}</p>
                                                        <p className="text-meta text-gray-600 mt-1 leading-snug">
                                                            {group.kind === "individual"
                                                                ? "Talep oluşturun ve teklif alın; dilerseniz kendi aracınızı ya da evinizi de ilan olarak ekleyin."
                                                                : "İşletme hesabı: portföy girin, taleplere teklif verin. Hesap onaydan sonra açılır."}
                                                        </p>
                                                        {group.root_names?.length > 0 && (
                                                            <p className="text-label text-gray-500 mt-1.5">Kategoriler: {group.root_names.join(", ")}</p>
                                                        )}
                                                        {requiresDocs && (
                                                            <span className="mt-2 inline-block text-label font-medium px-2 py-0.5 bg-amber-50 text-amber-800 rounded">Belge gerekli</span>
                                                        )}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    )}

                                    {selectedGroup?.kind === "commercial" && (
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="ps-company" className="text-meta font-medium text-gray-700">
                                                Firma / işletme adı <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <Briefcase size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input id="ps-company" type="text" placeholder="Örn: Yılmaz Emlak Ltd."
                                                       value={companyName} onChange={e => setCompanyName(e.target.value)}
                                                       className="w-full pl-9 pr-4 min-h-[44px] bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-emph text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors"
                                                />
                                            </div>
                                            {errors.company_name && <p className="text-meta font-medium text-red-600">{errors.company_name[0]}</p>}
                                            <p className="text-meta text-gray-500">Profilinizde ve tekliflerinizde görünür.</p>
                                        </div>
                                    )}

                                    <button onClick={handleSetType} disabled={loading || !selectedGroupId || (selectedGroup?.kind === "commercial" && !companyName.trim())}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {loading && <RefreshCw size={14} className="animate-spin" />} Devam Et <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}

                            {/* ── Belgeler (sadece belge isteyen ticari gruplar) ── */}
                            {step === 2 && (
                                <div className="flex flex-col gap-3">
                                    <p className="text-meta text-gray-500 mb-1">PDF, JPG veya PNG · en fazla 5 MB</p>
                                    {requiredDocuments.map(doc => {
                                        const uploaded = files[doc.key]
                                        return (
                                            <div key={doc.key} className={`flex items-center gap-3 p-3 border rounded-lg transition-colors ${
                                                uploaded ? "border-emerald-300 bg-emerald-50" : "border-gray-200"
                                            }`}>
                                                <div className={`w-9 h-9 rounded flex items-center justify-center flex-shrink-0 ${uploaded ? "bg-emerald-100" : "bg-gray-100"}`}>
                                                    <FileText size={16} className={uploaded ? "text-emerald-600" : "text-gray-400"} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-body font-semibold text-gray-900">
                                                        {doc.label} {doc.required !== false && <span className="text-red-500">*</span>}
                                                    </p>
                                                    <p className={`text-meta truncate ${uploaded ? "text-emerald-700" : "text-gray-500"}`}>
                                                        {uploaded ? uploaded.name : "Belge yükleyin"}
                                                    </p>
                                                </div>
                                                {uploaded ? (
                                                    <button type="button" onClick={() => removeFile(doc.key)} aria-label={`${doc.label} dosyasını kaldır`} className="w-8 h-8 rounded-full hover:bg-white flex items-center justify-center text-gray-400 hover:text-red-500">
                                                        <X size={14} />
                                                    </button>
                                                ) : (
                                                    <button onClick={() => fileRefs.current[doc.key]?.click()}
                                                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-md text-meta font-semibold">
                                                        <Upload size={12} /> Seç
                                                    </button>
                                                )}
                                                <input ref={el => fileRefs.current[doc.key] = el} type="file"
                                                       accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                                                       onChange={e => handleFile(doc.key, e)} />
                                            </div>
                                        )
                                    })}
                                    <p className="text-meta text-gray-500">* işaretli belgeler zorunludur.</p>
                                    <div className="flex gap-3 mt-1">
                                        <button type="button" onClick={() => setStep(1)} className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] px-4 border border-gray-300 hover:border-gray-400 text-gray-700 hover:text-gray-900 rounded-lg text-emph font-medium transition-colors">
                                            Geri
                                        </button>
                                        <button onClick={uploadDocuments} disabled={loading}
                                                className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white px-5 rounded-lg text-emph font-semibold transition-colors">
                                            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />} Gönder
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* ── Tamamlandı ───────────────────────────── */}
                            {step === 3 && (
                                <div className="text-center py-4 flex flex-col items-center gap-4">
                                    <div className={`w-14 h-14 rounded-full flex items-center justify-center ${isAgent ? "bg-amber-100" : "bg-emerald-100"}`}>
                                        {isAgent ? <Clock size={28} className="text-amber-500" /> : <CheckCircle size={28} className="text-emerald-500" />}
                                    </div>
                                    <div>
                                        <h2 className="text-title font-semibold text-gray-900 mb-1">
                                            {isAgent ? "Başvurunuz alındı" : "Hoş geldiniz!"}
                                        </h2>
                                        <p className="text-body text-gray-600 max-w-xs mx-auto leading-relaxed">
                                            {isAgent
                                                ? `Hesabınız incelemede${requiredDocuments.length ? "; belgeleriniz kontrol ediliyor" : ""}. Onay genellikle 1–2 iş günü sürer ve sonucu SMS ile bildiririz. Onaylanana kadar teklif veremezsiniz.`
                                                : "Hesabınız aktif. Hemen ücretsiz talep oluşturabilirsiniz."}
                                        </p>
                                    </div>
                                    {/* 2026-10-07: kayıttan önce yarım bırakılmış bir talep
                                        taslağı varsa (bkz. lib/demandDraft.js) birincil eylem
                                        ona dönmek — eskiden kayıt sonrası taslak kayboluyordu. */}
                                    {!isAgent && (demandDraftPath() ? (
                                        <button type="button" onClick={() => navigate(demandDraftPath(), { replace: true })}
                                                className="min-h-[44px] bg-purple-700 hover:bg-purple-800 text-white px-6 rounded-lg text-emph font-semibold transition-colors">
                                            Yarım kalan talebinize devam edin
                                        </button>
                                    ) : (
                                        <button type="button" onClick={() => navigate("/demands/create/emlak", { replace: true })}
                                                className="min-h-[44px] bg-purple-700 hover:bg-purple-800 text-white px-6 rounded-lg text-emph font-semibold transition-colors">
                                            Ücretsiz talep oluştur
                                        </button>
                                    ))}
                                    <button onClick={() => navigate("/", { replace: true })}
                                            className={`flex items-center justify-center gap-1.5 min-h-[44px] px-6 rounded-lg text-emph font-semibold transition-colors ${isAgent ? "bg-purple-700 hover:bg-purple-800 text-white" : "border border-gray-300 hover:border-gray-400 text-gray-700"}`}>
                                        {isAgent ? "Tamam" : "Ana sayfaya git"}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    )
}
