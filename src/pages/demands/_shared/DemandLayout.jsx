// ─────────────────────────────────────────────────────────────
// DemandLayout.jsx
// Tüm talep kategorilerinin ORTAK 3-parçalı grid iskeleti — artık sadece
// talep tarafına özel değil: portföy tarafındaki jenerik (dinamik şemalı)
// kategori ekleme/düzenleme sayfası da (PortfolioCategoryFormPage.jsx)
// AYNI bileşeni kullanıyor. Amaç: ileride eklenecek sol/sağ widget
// panelinin (bkz. FormWidgets.jsx) hem talep hem portföy tarafında TEK
// bir yerleşim koduna bağlı kalması — iki ayrı grid kodu birbirinden
// sapmasın.
//   Sol grid (3 kolon)  : left  slot  → Sıfır/2.El + widget'lar
//   Orta      (8 kolon)  : form  slot  → kategoriye özel form
//   Sağ grid  (4 kolon)  : right slot  → özet / tamamlanma / ipuçları
//
// Gerçek grid/oran mantığı artık PageGrid.jsx'te (bkz. o dosya) — buradan
// ÇIKARILDI ki Anasayfa/Vitrin/Portföy Listeleri gibi kategori-bağımsız
// sayfalar da (bkz. backend Widget::forPage, PAGE_KEYS) AYNI iskeleti
// kullanabilsin. Bu dosya artık sadece Header + breadcrumb + panelLabel
// sarmalayıcısı; dışarıya bakan prop'lar (breadcrumb/left/form/right/
// panelLabel/panelHref) DEĞİŞMEDİ, bu yüzden mevcut kullanım yerleri
// (GenericDemandPage, PortfolioCategoryFormPage) hiç dokunulmadan çalışır.
//
// panelLabel/panelHref (opsiyonel): breadcrumb'daki ORTA halka —
// varsayılan "Panelim" → /dashboard (talep akışı). Portföy tarafı
// "Portföy" → /portfolio geçiyor, iki taraf farklı panellere ait olduğu
// için.
//
// centerSpan (opsiyonel, varsayılan 8): sağ panel artık HER ZAMAN dolu
// değil — form_progress_summary widget'ı kategoriden kaldırılırsa
// (bkz. FormWidgets.jsx) sağ panel boş kalabilir. Bu durumda çağıran
// sayfa (GenericDemandPage/PortfolioCategoryFormPage) `right` prop'una
// (widget yoksa) null VE `centerSpan={12}` geçmeli — aksi halde PageGrid
// "right" prop'unun kendisi (boş render eden ama YİNE DE bir React
// elemanı olan <FormWidgets/>) truthy kaldığı için sağda boş bir sütun
// bırakır, orta form daralmış kalır (bkz. VehicleListPage/RealEstateListPage
// gibi diğer sayfalardaki AYNI "widgets.length ? <FormWidgets/> : null"
// deseni — buradaki hataya YOL AÇAN, bu deseni UYGULAMAMAK'tı).
// ─────────────────────────────────────────────────────────────
import { ChevronRight } from "lucide-react"
import { Link } from "react-router-dom"
import Header from "@/components/layout/Header.jsx"
import PageGrid from "@/components/layout/PageGrid.jsx"

export default function DemandLayout({ breadcrumb, left, form, right, panelLabel = "Panelim", panelHref = "/dashboard", centerSpan = 8 }) {
    return (
        <div className="min-h-screen bg-gray-200 font-sans text-gray-800 flex flex-col">
            <Header />

            <main className="max-w-[1200px] mx-auto w-full px-4 py-6 flex-1">

                {/* Breadcrumb */}
                <nav className="flex items-center gap-2 text-[10px] sm:text-xs font-bold text-gray-400 mb-6" aria-label="Breadcrumb">
                    <Link to="/" className="hover:text-purple-700 transition-colors">Anasayfa</Link>
                    <ChevronRight size={12} className="text-gray-300" />
                    <Link to={panelHref} className="hover:text-purple-700 transition-colors">{panelLabel}</Link>
                    <ChevronRight size={12} className="text-gray-300" />
                    <span className="text-gray-600">{breadcrumb || "Talep Oluştur"}</span>
                </nav>

                <PageGrid left={left} center={form} right={right} leftSpan={3} centerSpan={centerSpan} rightSpan={4} />
            </main>
        </div>
    )
}