import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import {
    User, Briefcase, FileText, Upload, X, CheckCircle, Clock,
    AlertCircle, RefreshCw, ChevronRight, Loader2, LogOut,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import LocationSelect from "@/components/ui/LocationSelect"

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
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 transition-all ${
                        i < current ? "bg-green-100 text-green-800" :
                            i === current ? "bg-purple-600 text-white ring-4 ring-purple-50" :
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

            <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 lg:py-10">
                <div className="w-full bg-white rounded-sm shadow-sm overflow-hidden border border-gray-200">
                    <div className="border-b border-gray-200 px-6 pt-5 pb-4 bg-gray-50/50 flex items-start justify-between gap-3">
                        <div>
                            <h1 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight flex items-center gap-2">
                                <User className="w-5 h-5 text-purple-600" /> Profilinizi Tamamlayın
                            </h1>
                            <p className="text-gray-500 text-[11px] sm:text-xs font-medium mt-1 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                                Devam etmeden önce hesap türünüzü seçmeniz gerekiyor
                            </p>
                        </div>
                        {step < 3 && (
                            <button onClick={logout}
                                    className="flex-shrink-0 flex items-center gap-1 text-[10px] font-bold text-gray-400 hover:text-gray-600 uppercase tracking-wider">
                                <LogOut size={12} /> Çıkış
                            </button>
                        )}
                    </div>

                    <div className="p-6 sm:p-8">
                        <div className="max-w-sm mx-auto w-full">

                            {step < 3 && <StepBar current={step} steps={STEPS} />}

                            {/* ── Adres ────────────────────────────────── */}
                            {step === 0 && (
                                <div className="flex flex-col gap-4">
                                    <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded">
                                        <AlertCircle size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
                                        <p className="text-[11px] text-blue-800 font-medium leading-relaxed">
                                            Talep oluştururken otomatik kullanılacak adresiniz. <span className="font-bold">Ticari/firma hesabı açacaksanız</span>, buraya firmanızın bağlı olduğu il, ilçe (ve varsa mahalle) bilgisini girin.
                                        </p>
                                    </div>

                                    <LocationSelect {...loc} showNeighborhood={true} />
                                    {errors.address && <p className="text-[10px] font-bold text-red-500 flex items-center gap-1"><AlertCircle size={11}/>{errors.address[0]}</p>}

                                    <button onClick={handleSetAddress} disabled={loading || !loc.selectedProvince || !loc.selectedDistrict}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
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
                                        <p className="text-xs text-gray-400 font-medium text-center py-6">
                                            Şu anda seçilebilir bir hesap türü bulunamadı, lütfen daha sonra tekrar deneyin.
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3">
                                            {groups.map(group => {
                                                const Icon = GROUP_ICON[group.kind] || User
                                                const sel  = selectedGroupId === group.id
                                                const requiresDocs = group.kind === "commercial" && group.required_documents?.length > 0
                                                return (
                                                    <button key={group.id} onClick={() => setSelectedGroupId(group.id)}
                                                            className={`p-3 text-left border rounded-sm transition-all ${
                                                                sel ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:border-gray-300"
                                                            }`}>
                                                        <div className={`w-8 h-8 rounded flex items-center justify-center mb-2 ${sel ? "bg-purple-100" : "bg-gray-100"}`}>
                                                            <Icon size={16} className={sel ? "text-purple-700" : "text-gray-500"} />
                                                        </div>
                                                        <p className={`text-xs font-bold ${sel ? "text-purple-800" : "text-gray-800"}`}>{group.name}</p>
                                                        <p className="text-[10px] text-gray-400 font-medium mt-0.5 leading-snug">
                                                            {group.kind === "individual" ? "Talep oluşturmak istiyorum" : "Ticari hesap — teklif verebilirsiniz"}
                                                        </p>
                                                        {requiresDocs && (
                                                            <span className="mt-1.5 inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 bg-amber-100 text-amber-700 rounded">Belge gerekli</span>
                                                        )}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    )}

                                    {selectedGroup?.kind === "commercial" && (
                                        <div className="flex flex-col gap-1.5">
                                            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                                                Firma / İşletme Adı <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <Briefcase size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input type="text" placeholder="Örn: Yılmaz Emlak Ltd."
                                                       value={companyName} onChange={e => setCompanyName(e.target.value)}
                                                       className="w-full pl-9 pr-4 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all"
                                                />
                                            </div>
                                            {errors.company_name && <p className="text-[10px] font-bold text-red-500">{errors.company_name[0]}</p>}
                                            <p className="text-[10px] text-gray-400 font-medium">Profilinizde ve tekliflerinizde görünür.</p>
                                        </div>
                                    )}

                                    <button onClick={handleSetType} disabled={loading || !selectedGroupId}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {loading && <RefreshCw size={14} className="animate-spin" />} Devam Et <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}

                            {/* ── Belgeler (sadece belge isteyen ticari gruplar) ── */}
                            {step === 2 && (
                                <div className="flex flex-col gap-3">
                                    <p className="text-[10px] text-gray-500 font-medium mb-1">PDF, JPG veya PNG · Maks. 5MB</p>
                                    {requiredDocuments.map(doc => {
                                        const uploaded = files[doc.key]
                                        return (
                                            <div key={doc.key} className={`flex items-center gap-3 p-3 border rounded-sm transition-all ${
                                                uploaded ? "border-emerald-300 bg-emerald-50" : "border-gray-200"
                                            }`}>
                                                <div className={`w-9 h-9 rounded flex items-center justify-center flex-shrink-0 ${uploaded ? "bg-emerald-100" : "bg-gray-100"}`}>
                                                    <FileText size={16} className={uploaded ? "text-emerald-600" : "text-gray-400"} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-bold text-gray-800">
                                                        {doc.label} {doc.required !== false && <span className="text-red-500">*</span>}
                                                    </p>
                                                    <p className={`text-[10px] font-medium truncate ${uploaded ? "text-emerald-600" : "text-gray-400"}`}>
                                                        {uploaded ? uploaded.name : "Belge yükleyin"}
                                                    </p>
                                                </div>
                                                {uploaded ? (
                                                    <button onClick={() => removeFile(doc.key)} className="text-gray-400 hover:text-red-500 p-1">
                                                        <X size={14} />
                                                    </button>
                                                ) : (
                                                    <button onClick={() => fileRefs.current[doc.key]?.click()}
                                                            className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded text-[10px] font-bold uppercase tracking-wider">
                                                        <Upload size={12} /> Seç
                                                    </button>
                                                )}
                                                <input ref={el => fileRefs.current[doc.key] = el} type="file"
                                                       accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                                                       onChange={e => handleFile(doc.key, e)} />
                                            </div>
                                        )
                                    })}
                                    <p className="text-[10px] text-gray-400 font-medium">* işaretli belgeler zorunludur.</p>
                                    <div className="flex gap-3 mt-1">
                                        <button onClick={() => setStep(1)} className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 border border-gray-200 hover:border-gray-300 text-gray-600 hover:text-gray-900 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                            Geri
                                        </button>
                                        <button onClick={uploadDocuments} disabled={loading}
                                                className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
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
                                        <h3 className="text-sm font-bold text-gray-900 mb-1">
                                            {isAgent ? "Başvurunuz alındı!" : "Hoş geldiniz!"}
                                        </h3>
                                        <p className="text-xs text-gray-500 font-medium max-w-xs mx-auto leading-relaxed">
                                            {isAgent
                                                ? "Hesabınız incelemede. Belgeleriniz kontrol ediliyor, onay süreciniz 1–2 iş günü sürer. Sonucu SMS ile bildireceğiz — onaylanana kadar teklif veremezsiniz."
                                                : "Hesabınız aktif. Hemen talep oluşturabilirsiniz!"}
                                        </p>
                                    </div>
                                    <button onClick={() => navigate("/", { replace: true })}
                                            className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white px-6 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {isAgent ? "Tamam" : "Başlayalım"}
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
