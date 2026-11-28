// ─────────────────────────────────────────────────────────────
// CategoryTree.jsx
// Anasayfa'daki "Almak İstiyorum" kategori ağacı — HomePage.jsx'ten
// ÇIKARILDI ki hem orada hem de "hazır widget" sistemi üzerinden (bkz.
// FormWidgets.jsx > "demand_category_tree" tipi, admin Sayfa Widget
// Yerleşimi) herhangi bir sayfaya bağlanabilsin. Kendi kendine
// GET /categories çeker, prop'suz kullanılabilir (title opsiyonel).
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, Suspense } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { getCategories } from "@/lib/apiCache"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"

// Katlanabilir (Accordion) Kategori Menüsü — bkz. eski HomePage.jsx doküman
// notu: `cat` backend'deki /api/categories'ten geliyor (bkz. DemandController::
// categories()) — alt kategoriler `children` alanında, ikon ise admin
// panelinde IconPicker ile seçilen kebab-case bir lucide-react ikon adı.
const CategoryItem = ({ cat, level = 0 }) => {
    // 2026-08-19, Gökay isteği ("ikinci resimdeki gibi") — kök seviye
    // (level 0) artık VARSAYILAN AÇIK geliyor, referans görüntüdeki gibi
    // alt kategoriler tıklamaya gerek kalmadan doğrudan görünüyor. Alt
    // seviyeler (level 1+) yine kapalı başlıyor — aksi halde 3-4 kademeli
    // dallar açılışta tüm listeyi kaplardı.
    const [isOpen, setIsOpen] = useState(level === 0);
    const navigate = useNavigate();
    const children = cat.children || [];
    const hasChildren = children.length > 0;
    const Icon = cat.icon ? fieldIconComponent(cat.icon) : null;

    // YAPRAK kategoriye tıklanınca: kategorinin admin panelinde seçilen
    // "Kullanılacak Form"a (form_component) göre doğru talep oluşturma
    // sayfasına götürür. Boşsa (jenerik) form_schema'ya göre dinamik alan
    // render eden GenericDemandPage'e ("/demands/create/:categorySlug")
    // düşer — bkz. App.jsx.
    const handleClick = () => {
        if (hasChildren) { setIsOpen(!isOpen); return; }
        // 2026-09-29: özel Vasıta/Emlak talep sayfaları kaldırıldı — tüm kategoriler genel forma.
        navigate(`/demands/create/${cat.slug}`);
    };

    return (
        <li className={`${level === 0 ? 'border-b border-gray-100' : 'border-b border-dotted border-gray-300'}`}>
            <div
                onClick={handleClick} aria-expanded={hasChildren ? isOpen : undefined} role="button" tabIndex={0} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); handleClick() } }}
                style={{ paddingLeft: `${level * 16 + 12}px`, paddingRight: '12px' }}
                className="group flex flex-col justify-center py-2.5 hover:bg-purple-50 transition-colors cursor-pointer"
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        {Icon && (
                            <Suspense fallback={null}>
                                <Icon size={level === 0 ? 16 : 14} className={`${level === 0 ? 'text-purple-500' : 'text-gray-400'} group-hover:text-purple-700 transition-colors`} />
                            </Suspense>
                        )}
                        <span className={`font-medium text-gray-700 group-hover:text-purple-800 ${level === 0 ? 'text-body' : 'text-meta'}`}>{cat.name}</span>
                        {/* Aktif talep sayısı — bkz. backend DemandController::categories()
                            demand_count (kök: kendi + tüm alt ağacın toplamı). */}
                        <span className="text-label font-medium text-gray-500">({cat.demand_count ?? 0})</span>
                    </div>
                    {hasChildren && <ChevronRight size={14} className={`text-gray-400 group-hover:text-purple-500 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />}
                </div>
            </div>

            {hasChildren && isOpen && (
                <ul className="bg-gray-100 flex flex-col">
                    {children.map(subCat => (
                        <CategoryItem key={subCat.id} cat={subCat} level={level + 1} />
                    ))}
                </ul>
            )}
        </li>
    );
};

export default function CategoryTree({ title = "Almak İstiyorum" }) {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        getCategories()
            .then(data => setCategories(data || []))
            .catch(() => setCategories([]))
            .finally(() => setLoading(false));
    }, []);

    return (
        <aside className="bg-white rounded-lg shadow-sm overflow-hidden h-max">
            <div className="bg-gray-100 p-3 border-b border-gray-200">
                <h2 className="font-bold text-gray-700 text-sm">{title}</h2>
            </div>
            <ul className="flex flex-col">
                {loading ? (
                    [...Array(3)].map((_, i) => (
                        <li key={i} className="h-10 bg-gray-50 skeleton border-b border-gray-100" />
                    ))
                ) : categories.length === 0 ? (
                    <li className="p-3 text-label text-gray-500 text-center">Kategori bulunamadı</li>
                ) : categories.map((cat) => (
                    <CategoryItem key={cat.id} cat={cat} />
                ))}
            </ul>
        </aside>
    );
}
