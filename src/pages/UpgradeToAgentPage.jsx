// ─────────────────────────────────────────────────────────────
// UpgradeToAgentPage.jsx — Route: /uzman-ol (2026-10-17, Gökay)
// Bireysel hesaptan uzman (galeri, emlak ofisi, bayi…) hesabına geçiş.
// Backend: POST /account/upgrade (RegisterController::upgradeToCommercial).
// Belge gerekiyorsa hesap 'incomplete' olur ve kullanıcı belge yükleme
// ekranına (/hesap-onay-bekliyor, AccountStatusPage) gider; admin onayına
// kadar uzman yetkileri kapalıdır. Mevcut talepler ve ilanlar korunur.
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { BadgeCheck, Check, FileText, Loader2, Store, ArrowLeft } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PageMain from "@/components/layout/PageMain.jsx"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"

export default function UpgradeToAgentPage() {
    usePageTitle("Uzman Hesabına Geç")
    const { isAgent, refreshUser, user } = useAuth()
    const toast = useToast()
    const navigate = useNavigate()
    const [groups, setGroups] = useState(null)
    const [groupId, setGroupId] = useState(null)
    const [company, setCompany] = useState(user?.company_name || "")
    const [sending, setSending] = useState(false)
    const [error, setError] = useState("")

    useEffect(() => {
        api.get("/register/account-type-groups")
            .then(r => setGroups((r.data?.data || []).filter(g => g.kind === "commercial")))
            .catch(() => setGroups([]))
    }, [])

    const selected = groups?.find(g => g.id === groupId)

    const submit = async () => {
        setError("")
        if (!groupId) { setError("Bir uzman hesap türü seçin."); return }
        if (company.trim().length < 2) { setError("Firma / işletme adını yazın."); return }
        setSending(true)
        try {
            const r = await api.post("/account/upgrade", { account_type_group_id: groupId, company_name: company.trim() })
            await refreshUser?.()
            toast({ message: r.data?.message || "Başvurunuz alındı." })
            navigate("/hesap-onay-bekliyor", { replace: true })
        } catch (e) {
            setError(e?.response?.data?.message || Object.values(e?.response?.data?.errors || {})[0]?.[0] || "Başvuru gönderilemedi.")
        } finally {
            setSending(false)
        }
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <PageMain maxWidth="max-w-[760px]">
                <Link to="/portfolio" className="inline-flex items-center gap-1 text-[12.5px] font-medium text-gray-500 hover:text-gray-900 mb-3"><ArrowLeft size={14} /> Portföyüm</Link>
                <h1 className="text-[22px] font-bold text-gray-900 flex items-center gap-2"><BadgeCheck size={22} className="text-orange-600" /> Uzman hesabına geç</h1>
                <p className="text-[13px] text-gray-600 mt-1 max-w-xl">Galeri, emlak ofisi ya da bayi iseniz uzman hesabıyla paketinize göre çok sayıda ilan girebilir, alıcıların taleplerine teklif verebilirsiniz.</p>

                {isAgent ? (
                    <div className="mt-6 bg-white rounded-lg shadow-sm p-6 text-[13px] text-gray-700">Hesabınız zaten bir uzman hesabı. <Link to="/portfolio" className="text-purple-700 font-semibold hover:underline">Portföyünüze gidin</Link>.</div>
                ) : (
                    <section className="mt-6 bg-white rounded-xl shadow-sm p-5 sm:p-6 space-y-6">
                        <div>
                            <p className="text-[13px] font-semibold text-gray-900 mb-2">1. Hesap türünüz</p>
                            {groups === null ? (
                                <div className="grid sm:grid-cols-2 gap-2">{[0, 1].map(i => <div key={i} className="h-20 rounded-lg bg-gray-100 animate-pulse" />)}</div>
                            ) : groups.length === 0 ? (
                                <p className="text-[13px] text-gray-500">Şu an başvuruya açık uzman hesap türü yok. <Link to="/iletisim" className="text-purple-700 hover:underline">Bize ulaşın</Link>.</p>
                            ) : (
                                <div className="grid sm:grid-cols-2 gap-2" role="radiogroup">
                                    {groups.map(g => {
                                        const on = g.id === groupId
                                        return (
                                            <button key={g.id} type="button" role="radio" aria-checked={on} onClick={() => setGroupId(g.id)}
                                                    className={`text-left p-3.5 rounded-lg border transition-colors ${on ? "border-purple-600 bg-purple-50/60" : "border-gray-200 hover:border-purple-300"}`}>
                                                <span className="flex items-center gap-2">
                                                    <Store size={16} className={on ? "text-purple-700" : "text-gray-400"} />
                                                    <span className="flex-1 text-[14px] font-semibold text-gray-900">{g.name}</span>
                                                    {on && <Check size={16} className="text-purple-700" />}
                                                </span>
                                                {g.root_names?.length > 0 && <span className="block text-[12px] text-gray-500 mt-1">{g.root_names.join(", ")}</span>}
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </div>

                        <div>
                            <label htmlFor="company" className="text-[13px] font-semibold text-gray-900 block mb-2">2. Firma / işletme adı</label>
                            <input id="company" value={company} onChange={e => setCompany(e.target.value)} maxLength={255} placeholder="ör. Yıldız Otomotiv"
                                   className="w-full h-11 px-3 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-md text-[14px] outline-none" />
                        </div>

                        {selected?.required_documents?.length > 0 && (
                            <div className="rounded-lg bg-gray-50 p-4">
                                <p className="text-[13px] font-semibold text-gray-900 flex items-center gap-2"><FileText size={15} className="text-gray-500" /> 3. Sonraki adımda istenecek belgeler</p>
                                <ul className="mt-2 space-y-1 text-[12.5px] text-gray-600">
                                    {selected.required_documents.map(d => <li key={d.key}>• {d.label}{d.required === false ? " (isteğe bağlı)" : ""}</li>)}
                                </ul>
                            </div>
                        )}

                        <div className="rounded-lg bg-amber-50 p-3.5 text-[12.5px] text-amber-900 leading-relaxed">
                            Başvurunuz yönetici tarafından incelenir; onaylanana kadar uzman özellikleri ve hesap panelleriniz kapalı kalır. Mevcut talepleriniz ve ilanlarınız silinmez. Uzman hesabıyla yeni talep oluşturulamaz.
                        </div>

                        {error && <p className="text-[13px] text-red-600 font-medium">{error}</p>}
                        <button type="button" onClick={submit} disabled={sending || !groups?.length}
                                className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-[14px] font-semibold">
                            {sending ? <Loader2 size={16} className="animate-spin" /> : <BadgeCheck size={16} />} Başvuruyu gönder
                        </button>
                    </section>
                )}
            </PageMain>
            <Footer />
        </div>
    )
}
