import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import {
    Search, User, MessageSquare,
    Home, Car, ShoppingBag, Briefcase, Wrench,
    ChevronRight, Heart, MapPin, Menu, X, Building2, Laptop,
    LayoutGrid, List, Filter, Star, Phone, ShieldCheck, ChevronLeft,
    Tag, ChevronDown, Lock
} from 'lucide-react';

// "Almak İstiyorum" / "Satmak İstiyorum" altında açılan yatay kategori şeridi.
// amac: "buy" → talep (demand) oluşturma sayfalarına götürür.
// amac: "sell" → portföy ekleme sayfalarına götürür (giriş yoksa register'a).
const ACTION_CATEGORIES = [
    { id: "gayrimenkul", name: "Gayrimenkul", icon: Building2, buyPath: "/demands/create/realestate", sellPath: "/portfolio/realestate/add" },
    { id: "vasita", name: "Vasıta", icon: Car, buyPath: "/demands/create/vehicle", sellPath: "/portfolio/vehicle/add" },
    { id: "elektronik", name: "Elektronik", icon: Laptop, comingSoon: true },
];

// --- MOCK DATA (Sahte Veriler) ---
const CATEGORIES = [
    {
        id: 1, name: 'Gayrimenkul', icon: Building2, count: '1.245.320',
        subCategories: [
            {
                id: 11, name: 'Satılık', count: '850.000',
                subCategories: [
                    { id: 111, name: 'Ev / Daire', count: '450.000' },
                    { id: 112, name: 'Arsa / Tarla', count: '350.000' },
                    { id: 113, name: 'Devremülk', count: '50.000' }
                ]
            },
            {
                id: 12, name: 'Kiralık', count: '395.320',
                subCategories: [
                    { id: 121, name: 'Ev / Daire', count: '350.000' },
                    { id: 122, name: 'İş Yeri', count: '45.320' }
                ]
            }
        ]
    },
    {
        id: 2, name: 'Vasıta', icon: Car, count: '854.112',
        subCategories: [
            {
                id: 21, name: 'Sıfır Araç', count: '54.112',
                subCategories: [
                    { id: 211, name: 'Otomobil', count: '40.000' },
                    { id: 212, name: 'Motosiklet', count: '14.112' }
                ]
            },
            {
                id: 22, name: '2. El Araç', count: '800.000',
                subCategories: [
                    { id: 221, name: 'Otomobil', count: '600.000' },
                    { id: 222, name: 'Arazi, SUV & Pick-up', count: '150.000' },
                    { id: 223, name: 'Motosiklet', count: '50.000' }
                ]
            }
        ]
    },
    { id: 3, name: 'Elektronik', icon: Laptop, count: '3.412.005' },
];

// Portföy öğesinden (backend /portfolio/featured) ekranda gösterilecek
// alanları türetir — gayrimenkul ve vasıta farklı `features` şemalarına
// sahip olduğu için başlık/konum/kategori burada normalize edilir.
function derivePortfolioDisplay(item) {
    const isGayr = item.type === "gayrimenkul"
    const f = item.features || {}
    const title = item.title || [f.marka, f.model, f.yil].filter(Boolean).join(" ") || "Portföy İlanı"
    const location = isGayr
        ? [f.ilce, f.il, item.district].filter(Boolean).join(", ") || "—"
        : (item.district || "—")
    const price = item.price ? Number(item.price).toLocaleString("tr-TR") + " TL" : "Teklif ile"
    const category = isGayr ? "Gayrimenkul" : "Vasıta"
    return { title, location, price, category, isGayr }
}

// Talep (demand) öğesinden ekranda gösterilecek alanları türetir.
// Portföyden farklı olarak demand'ların fotoğrafı ve sabit fiyatı yok —
// buyer'ın belirttiği maksimum bütçe ve konum gösterilir.
function deriveDemandDisplay(d) {
    const isGayr = d.category?.slug === "gayrimenkul"
    const title = d.title || "Talep"
    const location = d.district || "—"
    const price = d.max_budget
        ? "Maks. " + Number(d.max_budget).toLocaleString("tr-TR") + " TL"
        : "Bütçe belirtilmedi"
    const category = d.category?.name || (isGayr ? "Gayrimenkul" : "Vasıta")
    return { title, location, price, category, isGayr }
}

// --- YARDIMCI BİLEŞEN: Katlanabilir (Accordion) Kategori Menüsü ---
const CategoryItem = ({ cat, level = 0 }) => {
    const [isOpen, setIsOpen] = useState(false);
    const hasChildren = cat.subCategories && cat.subCategories.length > 0;
    const Icon = cat.icon;

    return (
        <li className={`${level === 0 ? 'border-b border-gray-100' : ''}`}>
            <div
                onClick={() => hasChildren && setIsOpen(!isOpen)}
                style={{ paddingLeft: `${level * 16 + 12}px`, paddingRight: '12px' }}
                className={`group flex flex-col justify-center py-2.5 hover:bg-purple-50 transition-colors ${hasChildren ? 'cursor-pointer' : ''}`}
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        {Icon && <Icon size={level === 0 ? 16 : 14} className={`${level === 0 ? 'text-purple-500' : 'text-gray-400'} group-hover:text-purple-700 transition-colors`} />}
                        <span className={`font-medium text-gray-700 group-hover:text-purple-800 ${level === 0 ? 'text-[13px]' : 'text-[11px]'}`}>{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                        {cat.count && level > 0 && <span className="text-[9px] text-gray-400">{cat.count}</span>}
                        {hasChildren && <ChevronRight size={14} className={`text-gray-400 group-hover:text-purple-500 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />}
                    </div>
                </div>
                {cat.count && level === 0 && (
                    <div className="text-[10px] text-gray-400 pl-6 mt-0.5 hidden lg:block">
                        {cat.count} ilan
                    </div>
                )}
            </div>

            {hasChildren && isOpen && (
                <ul className="bg-gray-50/50 flex flex-col">
                    {cat.subCategories.map(subCat => (
                        <CategoryItem key={subCat.id} cat={subCat} level={level + 1} />
                    ))}
                </ul>
            )}
        </li>
    );
};

export default function HomePage() {
    const navigate = useNavigate();
    const loc = useTurkiyeLocation();
    const { isAuthenticated } = useAuth();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [viewMode, setViewMode] = useState('grid');
    const [selectedItem, setSelectedItem] = useState(null);
    const [activeImageIndex, setActiveImageIndex] = useState(0); // Popup galerisi için state

    // ── YAPIM AŞAMASI GİRİŞ EKRANI ──────────────────────────────────────
    // Site henüz yayına hazır olmadığı için anasayfa, SMS OTP ekranına
    // benzer bir erişim kodu girişiyle korunuyor. Kod bir kere doğru
    // girilince sessionStorage'a yazılıyor, aynı sekme/oturumda tekrar
    // sorulmuyor. Sabit kod — gerçek bir OTP/SMS akışı değil.
    const GATE_CODE = "456123";
    const [siteUnlocked, setSiteUnlocked] = useState(
        () => sessionStorage.getItem("toffera_site_unlocked") === "1"
    );
    const [gateOtp, setGateOtp] = useState(["", "", "", "", "", ""]);
    const [gateError, setGateError] = useState(false);

    const checkGateCode = (code) => {
        if (code === GATE_CODE) {
            sessionStorage.setItem("toffera_site_unlocked", "1");
            setSiteUnlocked(true);
        } else {
            setGateError(true);
            setTimeout(() => {
                setGateOtp(["", "", "", "", "", ""]);
                document.getElementById("gate-otp-0")?.focus();
            }, 400);
        }
    };

    const handleGateOtpChange = (i, val) => {
        if (!/^\d?$/.test(val)) return;
        const next = [...gateOtp]; next[i] = val; setGateOtp(next);
        setGateError(false);
        if (val && i < 5) document.getElementById(`gate-otp-${i + 1}`)?.focus();
        if (val && i === 5) {
            const code = next.join("");
            if (code.length === 6) checkGateCode(code);
        }
    };

    const handleGateOtpKeyDown = (i, e) => {
        if (e.key === "Backspace" && !gateOtp[i] && i > 0)
            document.getElementById(`gate-otp-${i - 1}`)?.focus();
    };

    // Anasayfa vitrini: admin onaylı (moderation_status=approved) portföy
    // ilanları. Backend zaten yalnızca onaylıları döndürür — bkz.
    // PortfolioController::featured(). Boş dizi + loading, veri gelene
    // kadar iskelet göstermek için kullanılır.
    const [portfolioItems, setPortfolioItems] = useState([]);
    const [portfolioLoading, setPortfolioLoading] = useState(true);

    useEffect(() => {
        setPortfolioLoading(true);
        api.get("/portfolio/featured", { params: { limit: 16 } })
            .then(r => setPortfolioItems(r.data || []))
            .catch(() => setPortfolioItems([]))
            .finally(() => setPortfolioLoading(false));
    }, []);

    // "Yeni Eklenen İlanlar" paneli — müşteri talepleri (demand). Backend
    // zaten yalnızca onaylı (moderation_status=approved) talepleri döndürür
    // — bkz. DemandController::index().
    const [demands, setDemands] = useState([]);
    const [demandsLoading, setDemandsLoading] = useState(true);

    useEffect(() => {
        setDemandsLoading(true);
        api.get("/demands", { params: { per_page: 8 } })
            .then(r => setDemands(r.data.data || r.data || []))
            .catch(() => setDemands([]))
            .finally(() => setDemandsLoading(false));
    }, []);

    // "Almak İstiyorum" / "Satmak İstiyorum" altında açılan kategori şeridi:
    // null | "buy" | "sell"
    const [actionMenu, setActionMenu] = useState(null);
    const actionMenuRef = useRef(null);

    useEffect(() => {
        function handleClickOutsideAction(event) {
            if (actionMenuRef.current && !actionMenuRef.current.contains(event.target)) {
                setActionMenu(null);
            }
        }
        document.addEventListener("mousedown", handleClickOutsideAction);
        return () => document.removeEventListener("mousedown", handleClickOutsideAction);
    }, []);

    const handleActionCategoryClick = (cat) => {
        if (cat.comingSoon) return;
        if (actionMenu === "buy") {
            navigate(cat.buyPath);
        } else if (actionMenu === "sell") {
            navigate(isAuthenticated ? cat.sellPath : "/register");
        }
        setActionMenu(null);
    };

    // Animasyon State'i
    const [progressState, setProgressState] = useState(false);

    // --- Filtre State'leri (İl/İlçe artık useTurkiyeLocation'dan geliyor; Mahalle çoklu seçim panel state'i) ---
    const [isMahalleOpen, setIsMahalleOpen] = useState(false);
    const mahalleRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (mahalleRef.current && !mahalleRef.current.contains(event.target)) {
                setIsMahalleOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const initialTimer = setTimeout(() => setProgressState(true), 100);
        const interval = setInterval(() => {
            setProgressState(false);
            setTimeout(() => setProgressState(true), 100);
        }, 5000);
        return () => { clearTimeout(initialTimer); clearInterval(interval); };
    }, []);

    // Site henüz yapım aşamasında — erişim kodu doğrulanmadan asıl
    // anasayfa içeriği hiç render edilmiyor.
    if (!siteUnlocked) {
        return (
            <div className="min-h-screen bg-gray-100 font-sans text-gray-800 flex items-center justify-center p-4">
                <div className={`w-full max-w-sm bg-white border border-gray-200 rounded-2xl shadow-xl p-8 flex flex-col items-center text-center transition-transform ${gateError ? 'animate-shake' : ''}`}>
                    <style>{`
                        @keyframes gateShake { 10%, 90% { transform: translateX(-1px); } 20%, 80% { transform: translateX(2px); } 30%, 50%, 70% { transform: translateX(-4px); } 40%, 60% { transform: translateX(4px); } }
                        .animate-shake { animation: gateShake 0.4s; }
                    `}</style>

                    <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                        <Wrench size={26} className="text-purple-600" />
                    </div>

                    <h1 className="text-lg font-bold text-gray-800 mb-1">Site yapım aşamasında</h1>
                    <p className="text-sm text-gray-500 mb-6">
                        Teklif Meydanı şu anda hazırlanıyor. Devam etmek için erişim kodunu girin.
                    </p>

                    <div className="flex gap-2 justify-center mb-4">
                        {gateOtp.map((digit, i) => (
                            <input key={i} id={`gate-otp-${i}`}
                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                   onChange={e => handleGateOtpChange(i, e.target.value)}
                                   onKeyDown={e => handleGateOtpKeyDown(i, e)}
                                   autoFocus={i === 0}
                                   className={`w-11 h-12 text-center text-xl font-extrabold text-gray-800 bg-white border-2 rounded-xl focus:ring-4 outline-none transition-all ${
                                       gateError
                                           ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                                           : 'border-gray-200 focus:border-purple-500 focus:ring-purple-500/20'
                                   }`}
                            />
                        ))}
                    </div>

                    {gateError && (
                        <p className="text-xs text-red-500 mb-4 flex items-center gap-1">
                            <Lock size={11} /> Kod hatalı, tekrar deneyin.
                        </p>
                    )}

                    <button
                        onClick={() => checkGateCode(gateOtp.join(""))}
                        disabled={gateOtp.some(d => !d)}
                        className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-40 text-white font-bold py-3 rounded-xl transition-all shadow-lg hover:shadow-purple-500/30 transform hover:-translate-y-0.5"
                    >
                        Giriş Yap
                    </button>

                    <p className="text-[10px] text-gray-300 mt-6 flex items-center gap-1">
                        <ShieldCheck size={11} /> Teklif Meydanı © {new Date().getFullYear()}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 font-sans text-gray-800 flex flex-col">

            {/* Özel Animasyonlar için Style Bloğu */}
            <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

            <Header
                showCategoryMenuToggle
                isMobileMenuOpen={isMobileMenuOpen}
                onMobileMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                onLogoClick={() => setSelectedItem(null)}
            />

            {/* ANA İÇERİK - HOME VİEW */}
            <div className="flex flex-col flex-1 w-full">

                <main className="max-w-[1200px] mx-auto w-full px-4 py-6 flex flex-col md:flex-row gap-6 flex-1">

                    {/* SOL MENÜ */}
                    <aside className={`${isMobileMenuOpen ? 'block' : 'hidden'} md:block w-full md:w-64 flex-shrink-0 bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden h-max`}>
                        <div className="bg-gray-100 p-3 border-b border-gray-200">
                            <h2 className="font-bold text-gray-700 text-sm">Kategoriler</h2>
                        </div>
                        <ul className="flex flex-col">
                            {CATEGORIES.map((cat) => (
                                <CategoryItem key={cat.id} cat={cat} />
                            ))}
                        </ul>

                        <div className="p-4 mt-2">
                            <div className="bg-gradient-to-br from-orange-50 to-red-50 border border-orange-200 rounded-lg shadow-sm overflow-hidden">
                                <div className="bg-gradient-to-r from-orange-500 to-red-500 p-2.5 flex justify-between items-center">
                                    <h2 className="font-bold text-white text-xs flex items-center gap-2">
                                        <Star size={14} className="fill-current" /> Günün Fırsatı
                                    </h2>
                                </div>
                                <div className="p-3 cursor-pointer hover:bg-orange-100/50 transition-colors">
                                    <div className="w-full h-28 bg-gray-200 rounded mb-3 overflow-hidden relative">
                                        <img src="https://picsum.photos/seed/deal/200/150" alt="Günün Fırsatı" className="w-full h-full object-cover" />
                                        <div className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold px-2 py-1 rounded-bl">ACİL</div>
                                    </div>
                                    <h3 className="text-xs font-semibold text-gray-800 line-clamp-2">Sahibinden Acil İhtiyaçtan Kelepir 2+1 Merkezde Daire</h3>
                                    <p className="text-red-600 font-extrabold text-sm mt-1">1.150.000 TL</p>
                                </div>
                            </div>
                        </div>
                    </aside>

                    {/* SAĞ İÇERİK */}
                    <section className="flex-1 w-full overflow-hidden">

                        {/* ÜST İSTATİSTİKLER VE HIZLI AKSİYONLAR */}
                        <div ref={actionMenuRef}>
                            <div className="mb-6 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4 w-full">

                                {/* Sol Taraf: Dairesel İstatistikler */}
                                <div className="flex flex-wrap items-center justify-start gap-4 lg:gap-6">
                                    {/* Stat 1: Aktif İlan */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-10 h-10">
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                                <path className="text-gray-100 stroke-current" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                                <path className="text-indigo-500 stroke-current transition-all duration-[1500ms] ease-out" strokeWidth="3" strokeDasharray={progressState ? "85, 100" : "0, 100"} fill="none" strokeLinecap="round" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center font-bold text-[10px] text-indigo-700">1.2M</div>
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase leading-[1.1]">Aktif<br/>İlan</div>
                                    </div>

                                    {/* Stat 2: Uzman Sayısı */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-10 h-10">
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                                <path className="text-gray-100 stroke-current" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                                <path className="text-purple-500 stroke-current transition-all duration-[1500ms] ease-out" strokeWidth="3" strokeDasharray={progressState ? "65, 100" : "0, 100"} fill="none" strokeLinecap="round" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center font-bold text-[10px] text-purple-700">4.5K</div>
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase leading-[1.1]">Kayıtlı<br/>Uzman</div>
                                    </div>

                                    {/* Stat 3: Çözüm Süresi */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-10 h-10">
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                                <path className="text-gray-100 stroke-current" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                                <path className="text-green-500 stroke-current transition-all duration-[1500ms] ease-out" strokeWidth="3" strokeDasharray={progressState ? "90, 100" : "0, 100"} fill="none" strokeLinecap="round" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center font-bold text-[10px] text-green-700">24s</div>
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase leading-[1.1]">Çözüm<br/>Süresi</div>
                                    </div>

                                    {/* Stat 4: Başarı Yüzdesi */}
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-10 h-10">
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                                <path className="text-gray-100 stroke-current" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                                <path className="text-orange-500 stroke-current transition-all duration-[1500ms] ease-out" strokeWidth="3" strokeDasharray={progressState ? "98, 100" : "0, 100"} fill="none" strokeLinecap="round" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                            </svg>
                                            <div className="absolute inset-0 flex items-center justify-center font-bold text-[10px] text-orange-700">%98</div>
                                        </div>
                                        <div className="text-[10px] font-bold text-gray-500 uppercase leading-[1.1]">Memnuniyet<br/>Oranı</div>
                                    </div>
                                </div>

                                {/* Sağ Taraf: Aksiyon Butonları */}
                                <div className="flex items-center gap-2 shrink-0 ml-auto mt-2 lg:mt-0">
                                    <button
                                        onClick={() => setActionMenu(m => m === "buy" ? null : "buy")}
                                        className={`bg-gradient-to-br from-indigo-500 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 text-white shadow-sm hover:shadow transition-all rounded px-4 py-2 flex items-center justify-center gap-2 transform hover:-translate-y-0.5 ${actionMenu === "buy" ? "ring-2 ring-indigo-300 ring-offset-1" : ""}`}
                                    >
                                        <Search size={16} className="text-indigo-100" />
                                        <span className="text-sm font-bold">Almak İstiyorum</span>
                                        <ChevronDown size={14} className={`text-indigo-100 transition-transform duration-200 ${actionMenu === "buy" ? "rotate-180" : ""}`} />
                                    </button>

                                    <button
                                        onClick={() => setActionMenu(m => m === "sell" ? null : "sell")}
                                        className={`bg-gradient-to-br from-purple-500 to-fuchsia-600 hover:from-purple-600 hover:to-fuchsia-700 text-white shadow-sm hover:shadow transition-all rounded px-4 py-2 flex items-center justify-center gap-2 transform hover:-translate-y-0.5 ${actionMenu === "sell" ? "ring-2 ring-fuchsia-300 ring-offset-1" : ""}`}
                                    >
                                        <Tag size={16} className="text-purple-100" />
                                        <span className="text-sm font-bold">Satmak İstiyorum</span>
                                        <ChevronDown size={14} className={`text-purple-100 transition-transform duration-200 ${actionMenu === "sell" ? "rotate-180" : ""}`} />
                                    </button>
                                </div>
                            </div>

                            {/* Kategori Şeridi — Almak/Satmak butonlarından açılır, yatay scroll */}
                            <div
                                className={`overflow-hidden transition-all duration-300 ease-out ${actionMenu ? "max-h-32 opacity-100 mb-6" : "max-h-0 opacity-0 mb-0"}`}
                            >
                                <div className="bg-white border border-gray-200 rounded-sm shadow-sm p-3">
                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">
                                        {actionMenu === "buy" ? "Hangi kategoride talep oluşturmak istersiniz?" : "Hangi kategoride ilan / portföy eklemek istersiniz?"}
                                    </p>
                                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                        {ACTION_CATEGORIES.map(cat => {
                                            const Icon = cat.icon
                                            return (
                                                <button
                                                    key={cat.id}
                                                    onClick={() => handleActionCategoryClick(cat)}
                                                    disabled={cat.comingSoon}
                                                    className={`flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded border transition-all whitespace-nowrap ${
                                                        cat.comingSoon
                                                            ? "bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed"
                                                            : actionMenu === "buy"
                                                                ? "bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100 hover:border-indigo-300"
                                                                : "bg-purple-50 border-purple-200 text-purple-800 hover:bg-purple-100 hover:border-purple-300"
                                                    }`}
                                                >
                                                    <Icon size={16} className={cat.comingSoon ? "text-gray-300" : actionMenu === "buy" ? "text-indigo-600" : "text-purple-600"} />
                                                    <span className="text-xs font-bold">{cat.name}</span>
                                                    {cat.comingSoon && (
                                                        <span className="flex items-center gap-1 text-[9px] font-bold uppercase bg-gray-200 text-gray-500 px-1.5 py-0.5 rounded">
                                <Lock size={9} /> Yakında
                              </span>
                                                    )}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* FİLTRE & ARAMA (Küçültülmüş Kompakt Tasarım) */}
                        <div className="bg-white border border-gray-200 rounded-sm shadow-sm p-3 mb-6">
                            <div className="flex flex-col lg:flex-row gap-3 items-end justify-between">

                                <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                    <div className="flex flex-col">
                                        <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Kategori</label>
                                        <select className="w-full p-1.5 border border-gray-200 rounded text-[11px] outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 bg-gray-50 hover:bg-white transition-colors cursor-pointer text-gray-700 h-[28px]">
                                            <option value="">Tüm Kategoriler</option>
                                            <option value="gayrimenkul">Gayrimenkul</option>
                                            <option value="vasita">Vasıta</option>
                                            <option value="elektronik">Elektronik</option>
                                        </select>
                                    </div>
                                    <div className="flex flex-col">
                                        <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">İl</label>
                                        <select
                                            value={loc.selectedProvince?.id || ""}
                                            onChange={e => {
                                                const p = loc.provinces.find(p => p.id === Number(e.target.value));
                                                loc.setSelectedProvince(p || null);
                                            }}
                                            className="w-full p-1.5 border border-gray-200 rounded text-[11px] outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 bg-gray-50 hover:bg-white transition-colors cursor-pointer text-gray-700 h-[28px]">
                                            <option value="">{loc.loadingProv ? "Yükleniyor..." : "Tüm İller"}</option>
                                            {loc.provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="flex flex-col">
                                        <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">İlçe</label>
                                        <select
                                            value={loc.selectedDistrict?.id || ""}
                                            disabled={!loc.selectedProvince}
                                            onChange={e => {
                                                const d = loc.districts.find(d => d.id === Number(e.target.value));
                                                loc.setSelectedDistrict(d || null);
                                            }}
                                            className="w-full p-1.5 border border-gray-200 rounded text-[11px] outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 bg-gray-50 hover:bg-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-gray-700 h-[28px]">
                                            <option value="">{loc.loadingDist ? "Yükleniyor..." : "Tüm İlçeler"}</option>
                                            {loc.districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                        </select>
                                    </div>

                                    {/* MAHALLE — çoklu seçim, gerçek API verisiyle */}
                                    <div className="flex flex-col relative" ref={mahalleRef}>
                                        <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Mahalle</label>
                                        <div
                                            onClick={() => loc.selectedDistrict && setIsMahalleOpen(!isMahalleOpen)}
                                            className={`w-full px-2 py-1.5 border border-gray-200 rounded text-[11px] outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 bg-gray-50 hover:bg-white transition-colors text-gray-700 flex justify-between items-center h-[28px] select-none ${
                                                loc.selectedDistrict ? "cursor-pointer" : "cursor-not-allowed opacity-40"
                                            }`}
                                        >
                      <span className="truncate pr-2 font-medium">
                        {loc.loadingNeigh ? "Yükleniyor..." :
                            loc.selectedNeighborhoods.length === 0 ? "Tüm Mahalleler" :
                                loc.selectedNeighborhoods.length === 1 ? loc.selectedNeighborhoods[0].name :
                                    `${loc.selectedNeighborhoods.length} Mahalle Seçili`}
                      </span>
                                            <ChevronDown size={12} className={`text-gray-400 transition-transform ${isMahalleOpen ? 'rotate-180' : ''}`} />
                                        </div>

                                        {isMahalleOpen && loc.selectedDistrict && (
                                            <div className="absolute top-[calc(100%+2px)] left-0 w-full bg-white border border-gray-200 rounded-sm shadow-xl z-[60] max-h-48 overflow-y-auto">
                                                {loc.neighborhoods.length === 0 ? (
                                                    <div className="px-2.5 py-3 text-[11px] text-gray-400 text-center">Mahalle bulunamadı.</div>
                                                ) : loc.neighborhoods.map(n => (
                                                    <label key={n.id} className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-purple-50 cursor-pointer text-[11px] text-gray-700 border-b border-gray-50 last:border-0 transition-colors">
                                                        <input
                                                            type="checkbox"
                                                            className="rounded-sm border-gray-300 w-3.5 h-3.5 cursor-pointer accent-purple-600"
                                                            checked={loc.selectedNeighborhoods.some(x => x.id === n.id)}
                                                            onChange={() => loc.toggleNeighborhood(n)}
                                                        />
                                                        <span className="truncate">{n.name}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex w-full lg:w-auto items-center justify-between lg:justify-end gap-2 mt-2 lg:mt-0">
                                    <button className="flex-1 lg:flex-none flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-4 py-1.5 rounded text-[11px] font-bold transition-all shadow-sm">
                                        <Filter size={14} /> Filtrele
                                    </button>

                                    <div className="flex items-center border border-gray-200 rounded bg-gray-50 overflow-hidden h-[28px] flex-shrink-0 shadow-sm">
                                        <button
                                            onClick={() => setViewMode('grid')}
                                            className={`px-2 py-1 transition-all flex items-center justify-center ${viewMode === 'grid' ? 'bg-purple-100 text-purple-700 shadow-inner' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                                        >
                                            <LayoutGrid size={14} />
                                        </button>
                                        <div className="w-px h-full bg-gray-200"></div>
                                        <button
                                            onClick={() => setViewMode('list')}
                                            className={`px-2 py-1 transition-all flex items-center justify-center ${viewMode === 'list' ? 'bg-purple-100 text-purple-700 shadow-inner' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                                        >
                                            <List size={14} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* VİTRİN */}
                        <div className="flex items-end justify-between mb-5">
                            <div>
                                <h1 className="text-xl font-bold text-gray-900 tracking-tight">Öne Çıkan İlanlar</h1>
                                <p className="text-[13px] text-gray-500 mt-0.5">Uzmanlarımız tarafından onaylanmış, güncel portföyler</p>
                            </div>
                            <a href="#" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition-colors shrink-0">
                                Tümünü Gör <ChevronRight size={16} />
                            </a>
                        </div>

                        <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4" : "flex flex-col gap-3"}>
                            {portfolioLoading ? (
                                [...Array(8)].map((_, i) => (
                                    <div key={i} className={`bg-white border border-gray-200 rounded-xl overflow-hidden animate-pulse ${viewMode === 'grid' ? 'h-64' : 'h-28'}`} />
                                ))
                            ) : portfolioItems.length === 0 ? (
                                <div className="col-span-full flex flex-col items-center justify-center py-20 text-center bg-white border border-gray-200 rounded-xl">
                                    <ShoppingBag size={30} className="text-gray-200 mb-3" />
                                    <p className="text-sm font-semibold text-gray-500">Henüz onaylı ilan yok</p>
                                    <p className="text-xs text-gray-400 mt-1">Onaylanan portföy ilanları burada görünecek</p>
                                </div>
                            ) : portfolioItems.map((item) => {
                                const { title, location, price, category } = derivePortfolioDisplay(item)
                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => {
                                            setSelectedItem(item);
                                            setActiveImageIndex(0);
                                            // Liste endpoint'i (/portfolio/featured) yalnızca cover_url döndürüyor.
                                            // Modal'da diğer fotoğrafların gözükmesi için ilanın tam detayını
                                            // ayrıca çekip selectedItem'ı güncelliyoruz.
                                            api.get(`/portfolio/${item.id}`)
                                                .then(r => setSelectedItem(prev => (prev && prev.id === item.id ? { ...prev, ...r.data } : prev)))
                                                .catch(err => console.error("Portföy detay isteği başarısız:", err.response?.status, err.response?.data || err.message));
                                        }}
                                        className={`bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 rounded-xl overflow-hidden flex group cursor-pointer relative ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row'}`}
                                    >
                                        <button
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur hover:bg-white rounded-full z-10 text-gray-400 hover:text-red-500 transition-colors shadow-sm"
                                        >
                                            <Heart size={14} />
                                        </button>

                                        <div className={`bg-gray-100 relative overflow-hidden flex-shrink-0 ${viewMode === 'grid' ? 'w-full h-36' : 'w-full sm:w-56 h-40 sm:h-32'}`}>
                                            {item.cover_url ? (
                                                <img src={item.cover_url} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                                    {category === "Gayrimenkul" ? <Building2 size={22} className="text-gray-300" /> : <Car size={22} className="text-gray-300" />}
                                                </div>
                                            )}
                                            <span className="absolute top-2.5 left-2.5 bg-white/95 backdrop-blur text-gray-700 text-[10px] font-semibold px-2.5 py-1 rounded-full shadow-sm">
                                                {category}
                                            </span>
                                        </div>

                                        <div className={`p-3.5 flex flex-1 ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row sm:items-center'}`}>
                                            <div className={`${viewMode === 'grid' ? '' : 'flex-1 pr-4'}`}>
                                                <h3 className={`text-gray-800 font-semibold leading-snug mb-1.5 group-hover:text-indigo-700 transition-colors ${viewMode === 'grid' ? 'text-[13px] line-clamp-2' : 'line-clamp-2 sm:text-[15px]'}`}>
                                                    {title}
                                                </h3>
                                            </div>

                                            <div className={`${viewMode === 'grid' ? 'mt-auto pt-2.5 border-t border-gray-100' : 'sm:text-right mt-2 sm:mt-0 flex flex-row sm:flex-col justify-between items-center sm:items-end'}`}>
                                                <p className={`text-indigo-700 font-bold ${viewMode === 'grid' ? 'text-[15px] mb-1' : 'text-lg sm:mb-2'}`}>{price}</p>
                                                <div className="flex items-center text-gray-400 gap-1 text-[11px]">
                                                    <MapPin size={11} className="text-indigo-400 flex-shrink-0" />
                                                    <span className="truncate">{location}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        {/* YENİ TALEPLER */}
                        <div className="mt-12">
                            <div className="flex items-end justify-between mb-5">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 tracking-tight">Güncel Alıcı Talepleri</h2>
                                    <p className="text-[13px] text-gray-500 mt-0.5">Alıcıların bugün oluşturduğu, uzman teklifi bekleyen talepler</p>
                                </div>
                                <a onClick={() => navigate("/market")} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition-colors shrink-0 cursor-pointer">
                                    Tüm Listeyi Gör <ChevronRight size={16} />
                                </a>
                            </div>

                            <div className="flex flex-col gap-2.5">
                                {demandsLoading ? (
                                    [...Array(4)].map((_, i) => (
                                        <div key={i} className="bg-white border border-gray-200 rounded-xl h-[72px] animate-pulse" />
                                    ))
                                ) : demands.length === 0 ? (
                                    <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm font-semibold text-gray-400">Henüz onaylı talep yok</div>
                                ) : demands.slice(0, 8).map((d) => {
                                    const { title, location, price, category, isGayr } = deriveDemandDisplay(d)
                                    return (
                                        <div key={d.id} onClick={() => navigate(`/market/${d.id}`)} className="bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-md rounded-xl transition-all p-3.5 flex items-center gap-4 group cursor-pointer">
                                            {/* Kategori ikonu (talebin fotoğrafı yok) */}
                                            <div className="w-12 h-12 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                                                {isGayr ? <Building2 size={20} className="text-indigo-400" /> : <Car size={20} className="text-indigo-400" />}
                                            </div>

                                            {/* Başlık ve Kategori */}
                                            <div className="flex-1 min-w-0">
                                                <h3 className="text-[14px] font-semibold text-gray-800 group-hover:text-indigo-700 truncate transition-colors">{title}</h3>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full text-[11px] font-medium">{category}</span>
                                                    <span className="text-gray-400 text-[11px] flex items-center gap-0.5"><MapPin size={11} />{location}</span>
                                                </div>
                                            </div>

                                            <div className="text-right flex-shrink-0 hidden sm:block">
                                                <p className="text-indigo-700 font-bold text-[14px]">{price}</p>
                                                <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">Talep</span>
                                            </div>

                                            <ChevronRight size={18} className="text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </section>
                </main>
            </div>

            {/* İLAN DETAY MODAL */}
            {selectedItem && (() => {
                const { title, location, price, category } = derivePortfolioDisplay(selectedItem)
                const gallery = selectedItem.images?.length
                    ? selectedItem.images
                    : (selectedItem.cover_url ? [{ id: "cover", url: selectedItem.cover_url }] : [])
                const activeImg = gallery[activeImageIndex]?.url || gallery[0]?.url
                const goToPrevImage = () => setActiveImageIndex(prev => (prev === 0 ? gallery.length - 1 : prev - 1))
                const goToNextImage = () => setActiveImageIndex(prev => (prev === gallery.length - 1 ? 0 : prev + 1))

                return (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedItem(null)}></div>
                        <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row z-10">
                            <button onClick={() => setSelectedItem(null)} className="absolute top-3 right-3 z-20 bg-black/50 text-white hover:bg-red-500 rounded-full p-1.5 transition-colors"><X size={20} /></button>

                            {/* Sol: Fotoğraf Galerisi */}
                            <div className="w-full md:w-[55%] bg-gray-100 flex flex-col h-64 md:h-[520px] border-r border-gray-200">
                                <div className="relative flex-1 min-h-0 bg-black group/slider">
                                    {activeImg ? (
                                        <img src={activeImg} alt={title} className="w-full h-full object-contain transition-all duration-300" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gray-900">
                                            {category === "Gayrimenkul" ? <Building2 size={40} className="text-gray-600" /> : <Car size={40} className="text-gray-600" />}
                                        </div>
                                    )}
                                    <button className="absolute top-3 left-3 z-20 bg-white/80 hover:bg-white text-gray-500 hover:text-red-500 rounded-full p-2 shadow-md transition-colors">
                                        <Heart size={16} />
                                    </button>
                                    {gallery.length > 1 && (
                                        <>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); goToPrevImage(); }}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/30 hover:bg-white p-1.5 rounded-full text-black opacity-0 group-hover/slider:opacity-100 transition-all shadow-md"><ChevronLeft size={20}/></button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); goToNextImage(); }}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/30 hover:bg-white p-1.5 rounded-full text-black opacity-0 group-hover/slider:opacity-100 transition-all shadow-md"><ChevronRight size={20}/></button>
                                        </>
                                    )}
                                </div>
                                {gallery.length > 1 && (
                                    <div className="flex-shrink-0 flex gap-2 p-2 overflow-x-auto hide-scrollbar bg-gray-200 border-t border-gray-300">
                                        {gallery.slice(0, 8).map((img, i) => (
                                            <img
                                                key={img.id ?? i}
                                                onClick={() => setActiveImageIndex(i)}
                                                src={img.url}
                                                className={`flex-shrink-0 w-12 h-12 object-cover rounded-lg cursor-pointer border-2 transition-all duration-200 ${activeImageIndex === i ? 'border-purple-600 scale-105' : 'border-transparent hover:border-gray-400 opacity-70 hover:opacity-100'}`}
                                                alt={`thumbnail-${i}`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Sağ: İlan Detayları */}
                            <div className="w-full md:w-[45%] flex flex-col bg-white md:h-[520px] overflow-hidden">
                                <div className="p-4 flex-1 flex flex-col min-h-0">
                                    <div className="flex justify-between items-start mb-1.5">
                                        <span className="bg-purple-100 text-purple-700 text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider">{category}</span>
                                    </div>
                                    <h2 className="text-lg font-bold text-gray-800 leading-tight mb-1.5">{title}</h2>
                                    <div className="flex items-center justify-between text-gray-500 text-[11px] mb-2 pb-2 border-b border-gray-100">
                                        <span className="flex items-center gap-1"><MapPin size={11} className="text-purple-500"/>{location}</span>
                                        <span className="text-gray-400">İlan No: <strong className="text-gray-600">{100000000 + selectedItem.id}</strong></span>
                                    </div>

                                    <p className="text-2xl font-extrabold text-purple-700 mb-1.5">{price}</p>

                                    {/* İstatistikler */}
                                    <div className="flex gap-3 text-[10px] text-gray-500 mb-2 bg-purple-50/50 p-1.5 rounded-lg border border-purple-100">
                                        <div className="flex items-center gap-1"><Heart size={11} className="text-red-400"/> <strong className="text-gray-700">124</strong> favori</div>
                                        <div className="flex items-center gap-1"><User size={11} className="text-blue-400"/> <strong className="text-gray-700">38</strong> kişi inceliyor</div>
                                    </div>

                                    <div className="space-y-1.5 text-[11px] mb-2 text-gray-600">
                                        <div className="flex justify-between border-b border-gray-50 pb-1"><span className="text-gray-400">Durum</span><span className="font-semibold text-green-600">İkinci El</span></div>
                                        <div className="flex justify-between border-b border-gray-50 pb-1"><span className="text-gray-400">Kimden</span><span className="font-semibold text-gray-800">Mülk Sahibi</span></div>
                                        <div className="flex justify-between border-b border-gray-50 pb-1"><span className="text-gray-400">İlan Tarihi</span><span className="font-semibold text-gray-800">Bugün</span></div>
                                    </div>

                                    {/* Teklif / İndirim Talebi */}
                                    <div className="mb-2">
                                        <h4 className="text-[10px] font-bold text-gray-500 uppercase mb-1.5">Hızlı İndirim Talep Et</h4>
                                        <div className="flex gap-1.5">
                                            <button className="flex-1 bg-white border border-gray-200 hover:border-purple-400 hover:bg-purple-50 hover:text-purple-700 text-gray-700 py-1 rounded-lg text-[11px] font-semibold transition-all">%10 İndirim</button>
                                            <button className="flex-1 bg-white border border-gray-200 hover:border-purple-400 hover:bg-purple-50 hover:text-purple-700 text-gray-700 py-1 rounded-lg text-[11px] font-semibold transition-all">%20 İndirim</button>
                                            <button className="flex-1 bg-white border border-purple-200 hover:bg-purple-600 hover:text-white text-purple-700 py-1 rounded-lg text-[11px] font-semibold transition-all">Özel Teklif</button>
                                        </div>
                                    </div>

                                    {/* Satıcı Profili */}
                                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 mt-auto">
                                        <div className="flex items-center gap-2.5 mb-2">
                                            <div className="w-9 h-9 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-700 font-bold text-xs shadow-inner flex-shrink-0">
                                                {(selectedItem.agent_name || "TM").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase()}
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-gray-800 text-xs">{selectedItem.agent_name || "Onaylı Satıcı"}</h4>
                                                <p className="text-[9px] text-green-600 flex items-center gap-1 mt-0.5"><ShieldCheck size={11} /> Kurumsal Üye • Onaylı İlan</p>
                                            </div>
                                        </div>
                                        <div className="flex gap-1.5">
                                            <button className="flex-1 bg-white border border-purple-200 hover:border-purple-600 text-purple-700 py-1.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors shadow-sm"><MessageSquare size={12}/> Mesaj At</button>
                                            <button className="flex-1 bg-indigo-50 border border-indigo-200 hover:border-indigo-600 text-indigo-700 py-1.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors shadow-sm"><Phone size={12}/> Telefon</button>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-3 border-t border-gray-100 bg-gray-50 shrink-0">
                                    <button onClick={() => navigate("/market")} className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white py-2.5 rounded-xl font-bold text-sm shadow-[0_5px_15px_rgba(99,102,241,0.3)] hover:shadow-[0_8px_20px_rgba(99,102,241,0.4)] transform hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">
                                        <Star size={16} className="fill-current"/> Pazaryerinde Görüntüle
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })()}

            {/* FOOTER */}
            <Footer />
        </div>
    );
}