// ─────────────────────────────────────────────────────────────
// LegalPage.jsx — "Yasal Metinler" (Footer için yeni bağımsız route).
// 2026-08-21, Gökay: UX incelemesi bulgusu — Kullanıcı Sözleşmesi, KVKK
// Aydınlatma Metni, Açık Rıza Metni, Ticari Elektronik İleti Onayı gibi
// yasal metinler SADECE kayıt formu akışı içinde bir modal'dan
// (LegalDocumentModal.jsx) okunabiliyordu — ayrı, bağımsız/paylaşılabilir
// bir sayfaları yoktu (rapor 1.1). Aynı GET /legal-documents uç noktasını
// (bkz. lib/legalDocuments.js modül-seviyeli cache) ve aynı "body" render
// deseni (<pre> + whitespace-pre-wrap, bkz. LegalDocumentModal.jsx) burada
// da kullanılıyor — TEK gerçek kaynak backend'deki LegalDocument modeli,
// aynı metin admin'de güncellenince burası da otomatik güncel kalır.
// ─────────────────────────────────────────────────────────────
import { useNavigate } from "react-router-dom"
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useEffect, useState } from "react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import Footer from "@/components/layout/Footer"
import { fetchLegalDocuments } from "@/lib/legalDocuments.js"
import { FileText, Loader2 } from "lucide-react"

export default function LegalPage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    const [docs, setDocs] = useState([])
    const [loading, setLoading] = useState(true)
    const [activeType, setActiveType] = useState(null)

    useEffect(() => {
        fetchLegalDocuments()
            .then(list => {
                setDocs(list)
                if (list.length > 0) setActiveType(list[0].type)
            })
            .catch(() => setDocs([]))
            .finally(() => setLoading(false))
    }, [])

    const activeDoc = docs.find(d => d.type === activeType) || null

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[900px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>
                    <PageStrip onBack={() => navigate(-1)} title="Yasal Metinler" />

                    {loading ? (
                        <div className="flex items-center justify-center py-16 text-gray-400">
                            <Loader2 size={20} className="animate-spin" />
                        </div>
                    ) : docs.length === 0 ? (
                        <p className="text-body text-gray-500 text-center py-10">Şu anda görüntülenecek bir yasal metin yok.</p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-6">
                            {/* SEKME LİSTESİ */}
                            <nav className="flex sm:flex-col gap-1 overflow-x-auto sm:overflow-visible">
                                {docs.map(d => (
                                    <button
                                        key={d.type}
                                        onClick={() => setActiveType(d.type)}
                                        className={`flex-shrink-0 flex items-center gap-2 text-left text-meta font-bold px-3 py-2.5 rounded-lg whitespace-nowrap transition-colors ${
                                            activeType === d.type
                                                ? "bg-purple-50 text-purple-700 border border-purple-200"
                                                : "text-gray-500 hover:bg-gray-50 border border-transparent"
                                        }`}
                                    >
                                        <FileText size={14} className="flex-shrink-0" />
                                        {d.title}
                                    </button>
                                ))}
                            </nav>

                            {/* İÇERİK */}
                            <div className="bg-white rounded-lg shadow-sm p-5 min-w-0">
                                {activeDoc && (
                                    <>
                                        <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-gray-100">
                                            <h2 className="text-emph font-bold text-gray-800">{activeDoc.title}</h2>
                                            {activeDoc.version && (
                                                <span className="text-label font-bold text-gray-500 bg-gray-100 border border-gray-200 rounded-full px-1.5 py-0.5 flex-shrink-0">
                                                    v{activeDoc.version}
                                                </span>
                                            )}
                                        </div>
                                        <pre className="whitespace-pre-wrap break-words font-sans text-body text-gray-700 leading-relaxed">
                                            {activeDoc.body}
                                        </pre>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <Footer />
        </div>
    )
}
