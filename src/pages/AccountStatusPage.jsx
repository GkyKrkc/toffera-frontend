import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import {
    Clock, XCircle, FileText, Upload, X,
    RefreshCw, LogOut, ShieldAlert,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// AccountStatusPage.jsx — "/hesap-onay-bekliyor"
// 2026-08-19 (Gökay'ın kararı): ticari (agent) bir hesap admin
// tarafından onaylanana kadar (status !== 'active') Panelim/Portföyüm/
// Abonelik&Kontör/Profilim/Ayarlar gibi hesap alanlarına giremesin —
// buraya yönlendirilir (bkz. RequireAuth.jsx GATED_PREFIXES). Üç
// durumu ele alır:
//   - status === 'incomplete' → ticari grup belge istiyor ama henüz
//     yüklenmemiş (kayıt sırasında ProfileSetupPage'in Belgeler adımı
//     tamamlanmadan yarıda bırakılmış olabilir) — burada AYNI
//     /register/upload-documents endpoint'i tekrar kullanılıyor.
//   - status === 'pending' → belgeler gönderilmiş, admin onayı
//     bekleniyor — sadece bilgilendirme.
//   - status === 'rejected' → başvuru reddedilmiş — destek hattına
//     yönlendirme.
// status 'active' olur olmaz (refreshUser sonrası ya da başka bir
// sekmede admin onayladığında bir sonraki /me çekiminde) needsAgentApproval
// false döner, RequireAuth artık buraya sokmaz — bu sayfa da kendi
// useEffect'inde bunu yakalayıp anasayfaya yönlendirir.
// ─────────────────────────────────────────────────────────────

export default function AccountStatusPage() {
    const { user, refreshUser, needsAgentApproval, logout } = useAuth()
    const toast    = useToast()
    const navigate = useNavigate()

    useEffect(() => {
        if (!needsAgentApproval) navigate("/", { replace: true })
    }, [needsAgentApproval, navigate])

    const [requiredDocuments, setRequiredDocuments] = useState([])
    const [docsLoading, setDocsLoading] = useState(true)
    const [files, setFiles] = useState({})
    const [loading, setLoading] = useState(false)
    const fileRefs = useRef({})

    useEffect(() => {
        if (user?.status !== "incomplete") { setDocsLoading(false); return }
        api.get("/register/account-type-groups")
            .then(res => {
                const groups = res.data.data || []
                const mine = groups.find(g => g.id === user?.account_type_group?.id)
                setRequiredDocuments(mine?.required_documents || [])
            })
            .catch(() => setRequiredDocuments([]))
            .finally(() => setDocsLoading(false))
    }, [user])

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
            toast({ message: "Belgeler alındı. Başvurunuz incelemeye alındı." })
        } catch (err) {
            const first = Object.values(err.response?.data?.errors || {})[0]?.[0]
            toast({ message: first || err.response?.data?.message || "Yükleme başarısız.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    const status = user?.status

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 lg:py-10">
                <div className="w-full bg-white rounded-sm shadow-sm overflow-hidden border border-gray-200">
                    <div className="border-b border-gray-200 px-6 pt-5 pb-4 bg-gray-50/50 flex items-start justify-between gap-3">
                        <div>
                            <h1 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 text-purple-600" /> Hesap Onay Durumu
                            </h1>
                            <p className="text-gray-500 text-[11px] sm:text-xs font-medium mt-1">
                                {user?.company_name || user?.account_type_group?.name}
                            </p>
                        </div>
                        <button onClick={logout}
                                className="flex-shrink-0 flex items-center gap-1 text-[10px] font-bold text-gray-400 hover:text-gray-600 uppercase tracking-wider">
                            <LogOut size={12} /> Çıkış
                        </button>
                    </div>

                    <div className="p-6 sm:p-8">
                        <div className="max-w-sm mx-auto w-full">

                            {/* ── Reddedildi ───────────────────────────── */}
                            {status === "rejected" && (
                                <div className="text-center py-4 flex flex-col items-center gap-4">
                                    <div className="w-14 h-14 rounded-full flex items-center justify-center bg-red-100">
                                        <XCircle size={28} className="text-red-500" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900 mb-1">Başvurunuz reddedildi</h3>
                                        <p className="text-xs text-gray-500 font-medium max-w-xs mx-auto leading-relaxed">
                                            Ticari hesap başvurunuz incelendi ve reddedildi. Detaylı bilgi ve itiraz için destek hattına başvurun.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* ── İnceleniyor (belgeler gönderildi / gerekmiyor) ── */}
                            {status === "pending" && (
                                <div className="text-center py-4 flex flex-col items-center gap-4">
                                    <div className="w-14 h-14 rounded-full flex items-center justify-center bg-amber-100">
                                        <Clock size={28} className="text-amber-500" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900 mb-1">Hesabınız incelemede</h3>
                                        <p className="text-xs text-gray-500 font-medium max-w-xs mx-auto leading-relaxed">
                                            Başvurunuz admin onayı bekliyor, süreç genellikle 1–2 iş günü sürer. Sonucu SMS ile bildireceğiz — onaylanana kadar hesap alanlarına erişemez, teklif veremezsiniz.
                                        </p>
                                    </div>
                                    <button onClick={async () => { await refreshUser() }}
                                            className="flex items-center gap-1.5 text-[10px] font-bold text-purple-700 hover:text-purple-900 uppercase tracking-wider">
                                        <RefreshCw size={12} /> Durumu Yenile
                                    </button>
                                </div>
                            )}

                            {/* ── Belge bekleniyor ─────────────────────── */}
                            {status === "incomplete" && (
                                docsLoading ? (
                                    <div className="flex items-center justify-center py-10">
                                        <RefreshCw size={20} className="animate-spin text-purple-500" />
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3">
                                        <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded mb-1">
                                            <ShieldAlert size={14} className="text-blue-500 flex-shrink-0 mt-0.5" />
                                            <p className="text-[11px] text-blue-800 font-medium leading-relaxed">
                                                Ticari hesabınız için kayıt sırasında yüklenmesi gereken belgeler tamamlanmamış. Onay sürecinin başlaması için aşağıdakileri yükleyin.
                                            </p>
                                        </div>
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
                                        <button onClick={uploadDocuments} disabled={loading}
                                                className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all mt-1">
                                            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />} Gönder
                                        </button>
                                    </div>
                                )
                            )}

                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    )
}
