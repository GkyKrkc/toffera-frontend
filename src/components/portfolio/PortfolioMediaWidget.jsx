import { useState } from "react"
import { Image, ImagePlus, FileText } from "lucide-react"
import ImageUploadModal from "@/components/portfolio/ImageUploadModal"
import DocumentUploadModal from "@/components/portfolio/DocumentUploadModal"

// PortfolioMediaWidget — VehicleFormPage.jsx / RealEstateFormPage.jsx'teki
// "Fotoğraflar" + "Belgeler" kartlarının (moderasyon rozeti + sahiplik
// uyarısı dahil) TEK, kategori bağımsız hale getirilmiş kopyası. Backend
// tarafı (PortfolioImage/PortfolioDocument, ModerationService, /agent/
// portfolio/{item}/images|documents rotaları) zaten kategoriden BAĞIMSIZ
// çalışıyor (bkz. Explore araştırması) — bu bileşen o genelliği frontend'e
// taşıyor, artık Vasıta/Emlak'a ÖZEL değil.
//
// Kullanım: bir "widget" gibi — sağ/sol/orta panele, herhangi bir
// kategorinin portföy formuna eklenebilir (bkz. Widget Kütüphanesi
// "portfolio_media_upload" tipi, FormWidgets.jsx). VehicleFormPage/
// RealEstateFormPage kendi sabit kart JSX'lerini bu bileşene devrettiler
// (bkz. o dosyalardaki "PortfolioMediaWidget'a taşındı" notu).
//
// Modallar (ImageUploadModal/DocumentUploadModal) BURADA açılıp kapanıyor
// — çağıran sayfanın showGallery/showDocs state'i tutmasına gerek yok,
// sadece images/documents verisini ve onChange callback'lerini veriyor.
const ACCENT = {
    purple: { bar: "bg-brand", text: "text-purple-700 hover:text-purple-800", dashedHover: "hover:border-purple-300 hover:bg-purple-50/30" },
    amber:  { bar: "bg-amber-500",  text: "text-amber-700 hover:text-amber-800",   dashedHover: "hover:border-amber-300 hover:bg-amber-50/30" },
    indigo: { bar: "bg-indigo-600", text: "text-indigo-700 hover:text-indigo-800", dashedHover: "hover:border-indigo-300 hover:bg-indigo-50/30" },
}

const getImageUrl = (img) => img?.url || img?.path || img?.full_url || img

export default function PortfolioMediaWidget({
    itemId,
    itemTitle,
    isEdit = true,
    images = [],
    documents = [],
    onImagesChange,
    onDocumentsChange,
    moderationStatus,
    moderationNote,
    ownershipVerifiedAt,
    showImages = true,
    showDocuments = true,
    imagesLabel = "Fotoğraflar",
    documentsLabel = "Belgeler",
    // "ruhsat" (araç) / "tapu" (emlak) gibi kategoriye özel bir sahiplik
    // belgesi adı — boşsa genel "Sahiplik belgesi" metni kullanılır.
    ownershipDocLabel = "",
    accent = "purple",
    // Fotoğraf/belge yükleme uçlarının hangi prefix üzerinden çağrılacağı
    // ("/agent/portfolio" -> agent.approved middleware'i ile korunur,
    // "/my-portfolio" -> bireysel + uzman ortak, korumasız). Bespoke
    // VehicleFormPage/RealEstateFormPage (hep onaylı uzman) eski varsayılanı
    // kullanmaya devam eder; PortfolioCategoryFormPage.jsx (jenerik, herkese
    // açık kategoriler) kendi basePath'ini (bkz. "/my-portfolio") açıkça verir.
    basePath = "/agent/portfolio",
}) {
    const [showGallery, setShowGallery] = useState(false)
    const [showDocs, setShowDocs] = useState(false)
    const a = ACCENT[accent] || ACCENT.purple

    if (!isEdit) return null

    return (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className={`h-[3px] ${a.bar}`} />
            <div className="p-4">
                {moderationStatus && (
                    <div className="flex items-center justify-between text-label">
                        <span className="text-gray-500 font-bold">Onay Durumu</span>
                        <span className={`font-bold px-2 py-0.5 rounded-lg text-meta ${
                            moderationStatus === "approved" ? "bg-green-50 text-green-700" :
                                moderationStatus === "rejected" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"
                        }`} title={moderationStatus === "rejected" ? moderationNote : undefined}>
                            {moderationStatus === "approved" ? "Onaylandı" : moderationStatus === "rejected" ? "Reddedildi" : "İncelemede"}
                        </span>
                    </div>
                )}
                {moderationStatus === "rejected" && moderationNote && (
                    <p className="mt-1.5 text-meta text-red-600 font-medium bg-red-50 border border-red-100 rounded-md px-2.5 py-1.5">
                        Sebep: {moderationNote}
                    </p>
                )}
                {!ownershipVerifiedAt && (
                    <div className={`${moderationStatus ? "mt-3" : ""} flex items-center justify-between text-label bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-2`}>
                        <span className="text-amber-700 font-bold text-meta leading-relaxed">
                            Sahiplik belgesi{ownershipDocLabel ? ` (${ownershipDocLabel})` : ""} yüklenip onaylanmadan bu öğeyle teklif verilemez.
                        </span>
                    </div>
                )}

                {showImages && (
                    <div className={moderationStatus || !ownershipVerifiedAt ? "mt-4 pt-4 border-t border-gray-100" : ""}>
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-label font-semibold text-gray-500">{imagesLabel} ({images.length})</p>
                            <button onClick={() => setShowGallery(true)}
                                    className={`flex items-center gap-1 text-label font-semibold transition-colors ${a.text}`}>
                                <ImagePlus size={11} /> Galeriyi Yönet
                            </button>
                        </div>
                        {images.length > 0 ? (
                            <div className="grid grid-cols-3 gap-2">
                                {images.slice(0, 6).map((img, i) => (
                                    <div key={img.id || i} onClick={() => setShowGallery(true)} role="button" tabIndex={0} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setShowGallery(true) } }} aria-label={`Fotoğraf ${i + 1} — galeriyi aç`}
                                         className="aspect-square rounded-lg overflow-hidden border border-gray-200 hover:border-gray-300 bg-gray-50 cursor-pointer transition-all">
                                        <img src={getImageUrl(img)} alt={`Fotoğraf ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <button onClick={() => setShowGallery(true)}
                                    className={`w-full flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-gray-200 rounded-lg py-5 transition-all ${a.dashedHover}`}>
                                <Image size={18} className="text-gray-400" />
                                <p className="text-meta font-semibold text-gray-500">Fotoğraf Ekle</p>
                            </button>
                        )}
                    </div>
                )}

                {showDocuments && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-label font-semibold text-gray-500">{documentsLabel} ({documents.length})</p>
                            <button onClick={() => setShowDocs(true)}
                                    className={`flex items-center gap-1 text-label font-semibold transition-colors ${a.text}`}>
                                <FileText size={11} /> Belgeleri Yönet
                            </button>
                        </div>
                        {documents.length > 0 ? (
                            <div className="flex flex-col gap-1.5">
                                {documents.slice(0, 4).map(doc => (
                                    <div key={doc.id} className="flex items-center gap-2 px-2.5 py-2 bg-gray-50 border border-gray-100 rounded-lg">
                                        <FileText size={12} className="text-gray-400 flex-shrink-0" />
                                        <p className="text-meta font-bold text-gray-700 truncate">{doc.name || doc.file_name}</p>
                                    </div>
                                ))}
                                {documents.length > 4 && (
                                    <p className="text-label text-gray-500 font-bold text-center">+{documents.length - 4} belge daha</p>
                                )}
                            </div>
                        ) : (
                            <button onClick={() => setShowDocs(true)}
                                    className={`w-full flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-gray-200 rounded-lg py-5 transition-all ${a.dashedHover}`}>
                                <FileText size={18} className="text-gray-400" />
                                <p className="text-meta font-semibold text-gray-500">Belge Ekle</p>
                            </button>
                        )}
                    </div>
                )}
            </div>

            {showGallery && (
                <ImageUploadModal
                    item={{ id: itemId, title: itemTitle, images }}
                    onClose={() => setShowGallery(false)}
                    onUpdate={onImagesChange}
                    basePath={basePath}
                />
            )}
            {showDocs && (
                <DocumentUploadModal
                    item={{ id: itemId, title: itemTitle }}
                    initialDocuments={documents}
                    onClose={() => setShowDocs(false)}
                    onUpdate={onDocumentsChange}
                    basePath={basePath}
                />
            )}
        </div>
    )
}
