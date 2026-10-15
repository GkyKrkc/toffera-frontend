import { useState, useEffect, Suspense } from "react"
import { Link, useLocation } from "react-router-dom"
import { LayoutDashboard, Package, ChevronRight } from "lucide-react"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"

// Portföy sayfalarının (Genel Bakış / kategori bazlı alt sayfalar) hepsinde
// kullanılan ortak sol menü — Panelim'deki sidebar ile aynı görsel dil.
//
// Kullanıcı isteği: eskiden burada TÜM izinli yaprak kategoriler tek bir
// DÜZ liste olarak (Ev/Daire, Arsa, Devremülk, Satılık, Kiralık, Konut
// Projeleri... hepsi aynı seviyede) görünüyordu — kategori sayısı arttıkça
// liste uzayıp dağınıklaşıyordu. Artık Anasayfa'daki "Almak İstiyorum"
// kategori ağacıyla (bkz. CategoryTree.jsx) AYNI katlanabilir (accordion)
// tree deseni: kök kategori (ör. "Gayrimenkul") TEK bir satır, tıklanınca
// altındaki yaprakları açıyor/kapatıyor — CategoryTree.jsx'ten farkı, buradaki
// yapraklar TALEP değil PORTFÖY rotasına gidiyor ve kota (current/limit)
// rozeti taşıyor.
//
// Veri kaynağı: GET /categories (tam ağaç — isim/ikon/slug/children, İZİN
// GÖZETMEZ) + GET /my-portfolio/available-categories (kullanıcının izinli
// YAPRAK kategorileri — current/limit/form_component). İkisi birleştirilip
// SADECE izinli bir yaprağı olan (ya da kendisi izinli yaprak olan) dallar
// tutuluyor — bkz. buildPermittedTree.
export default function PortfolioSidebar() {
    const location = useLocation()
    const [tree, setTree] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        Promise.all([
            getCategories(),
            api.get("/my-portfolio/available-categories"),
        ]).then(([catTree, availRes]) => {
            const fullTree = catTree || []
            const leaves = availRes.data.data || []
            setTree(buildPermittedTree(fullTree, leaves))
        }).catch(() => setTree([]))
            .finally(() => setLoading(false))
    }, [])

    return (
        <div className="md:col-span-1">
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                <Link to="/portfolio"
                      className={`w-full min-h-[44px] flex items-center gap-2.5 px-4 text-left border-b border-gray-100 transition-colors ${
                          location.pathname === "/portfolio" ? "bg-purple-50 text-purple-800" : "text-gray-800 hover:bg-gray-50"
                      }`}>
                    <LayoutDashboard size={16} className={location.pathname === "/portfolio" ? "text-purple-700" : "text-gray-500"} />
                    <span className="text-[13px] font-semibold">Genel Bakış</span>
                </Link>

                {loading ? (
                    <div className="p-4 space-y-2">
                        {[1, 2].map(i => <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />)}
                    </div>
                ) : tree.length === 0 ? (
                    <p className="px-4 py-4 text-[11px] text-gray-400 leading-relaxed">
                        Hesap türünüze tanımlı bir portföy kategorisi bulunamadı.
                    </p>
                ) : (
                    <ul className="flex flex-col">
                        {tree.map(node => (
                            <PortfolioCategoryItem key={node.id} node={node} activePath={location.pathname} />
                        ))}
                    </ul>
                )}
            </div>
        </div>
    )
}

// form_component: kategorinin backend'de tanımlı sabit React formu var mı
// belirtir ("vehicle" → VehicleListPage, "real_estate" → RealEstateListPage).
// Yoksa (null — Faz 3 flip'inden sonra ARTIK NEREDEYSE HİÇBİR kategoride
// dolu değil, bkz. yol haritası) jenerik PortfolioCategoryPage'e düşer.
function routeFor(leaf) {
    if (leaf.form_component === "vehicle") return "/portfolio/vehicle"
    if (leaf.form_component === "real_estate") return "/portfolio/realestate"
    return `/portfolio/${leaf.slug}`
}

// Tam kategori ağacını (GET /categories) kullanıcının izinli yaprak
// kategorileriyle (GET /my-portfolio/available-categories) kesiştirir —
// sadece izinli bir yaprağa GİDEN dallar kalır, geri kalan (kullanıcının
// hiç erişimi olmayan) kök/dal kategoriler menüde hiç görünmez.
function buildPermittedTree(fullTree, availableLeaves) {
    const leafMap = new Map(availableLeaves.map(c => [c.id, c]))

    const prune = (node) => {
        const children = (node.children || []).map(prune).filter(Boolean)
        const leaf = leafMap.get(node.id) || null
        if (!leaf && children.length === 0) return null
        return { id: node.id, slug: node.slug, name: node.name, icon: node.icon, children, leaf }
    }

    return (fullTree || []).map(prune).filter(Boolean)
}

// Bir dalın İÇİNDE (kendisi ya da herhangi bir alt seviyesinde) şu an aktif
// rotaya giden bir yaprak var mı — varsa o dal sayfa ilk açıldığında OTOMATİK
// açık gelsin diye (kullanıcı "Ev/Daire" sayfasındayken sol menüde
// "Gayrimenkul" dalının kapalı gelip kendi konumunu göstermemesi istenmez).
function containsActivePath(node, activePath) {
    if (node.leaf && activePath.startsWith(routeFor(node.leaf))) return true
    return node.children.some(c => containsActivePath(c, activePath))
}

function PortfolioCategoryItem({ node, level = 0, activePath }) {
    const hasChildren = node.children.length > 0
    const [isOpen, setIsOpen] = useState(() => hasChildren && containsActivePath(node, activePath))
    const Icon = node.icon ? fieldIconComponent(node.icon) : null
    const to = node.leaf ? routeFor(node.leaf) : null
    const active = !!to && activePath.startsWith(to)

    // Kullanıcı sol menüdeyken (sayfa hiç değişmeden) başka bir yaprağa
    // geçerse, o yaprağı içeren dal kapalıysa otomatik açılsın.
    useEffect(() => {
        if (hasChildren && containsActivePath(node, activePath)) setIsOpen(true)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activePath])

    const rowInner = (
        <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="flex items-center gap-2.5 min-w-0">
                {Icon && (
                    <Suspense fallback={null}>
                        <Icon size={level === 0 ? 16 : 14} className={active ? "text-purple-700" : "text-gray-500"} />
                    </Suspense>
                )}
                <span className={`truncate ${level === 0 ? "text-[13px] font-semibold" : "text-[13px] font-medium"}`}>{node.name}</span>
            </span>
            <span className="flex items-center gap-1.5 flex-shrink-0">
                {node.leaf && (
                    <span className="text-[12px] text-gray-500 tabular-nums">
                        {node.leaf.limit === null ? "∞" : `${node.leaf.current}/${node.leaf.limit}`}
                    </span>
                )}
                {hasChildren && (
                    <ChevronRight size={13} className={`text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
                )}
            </span>
        </div>
    )

    // Sol boşluk (girinti) seviyeye göre inline style ile veriliyor (bkz.
    // CategoryTree.jsx'teki AYNI desen) — Tailwind dinamik class üretemediği
    // için (bkz. PageGrid.jsx'teki AYNI not) burada da sabit bir pl-* sınıfı
    // kullanılamıyor.
    const rowClass = `w-full min-h-[40px] flex items-center pr-4 py-2 text-left border-b border-gray-100 last:border-0 transition-colors ${
        active ? "bg-purple-50 text-purple-800" : "text-gray-800 hover:bg-gray-50"
    }`

    return (
        <li>
            {hasChildren ? (
                <button type="button" onClick={() => setIsOpen(o => !o)}
                        style={{ paddingLeft: `${level * 14 + 16}px` }}
                        className={rowClass}>
                    {rowInner}
                </button>
            ) : (
                <Link to={to} style={{ paddingLeft: `${level * 14 + 16}px` }} className={rowClass}>
                    {rowInner}
                </Link>
            )}

            {hasChildren && isOpen && (
                <ul className="flex flex-col">
                    {node.children.map(child => (
                        <PortfolioCategoryItem key={child.id} node={child} level={level + 1} activePath={activePath} />
                    ))}
                </ul>
            )}
        </li>
    )
}
