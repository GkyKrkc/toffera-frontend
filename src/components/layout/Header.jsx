import { useState, useRef, useEffect, useCallback } from "react"
import { useNavigate, Link } from "react-router-dom"
import {
  Search, PlusCircle, MessageSquare, Bell, Menu, X, Circle,
  LayoutDashboard, LogOut, User, ChevronDown, Settings,
  Building2, Car, Layers, Shield, Volume2, VolumeX, CheckCheck, Clock, Briefcase,
  Package, Lock, CreditCard, Landmark, ShieldAlert, ShieldCheck, ChevronRight, Radar, HandCoins,
} from "lucide-react"
import { useToast } from "@/components/ui/Toast"
import SiteMenu from "@/components/layout/SiteMenu.jsx"
import { takePendingRadar, createRadar } from "@/lib/radar"
import { useAuth } from "@/store/AuthContext"
import {
  useNotifications, subscribeNotifications, markRead, markAllRead,
  fetchNotifications, getSoundEnabled, setSoundEnabled,
} from "@/hooks/useNotifications.js"
import { useMessages, subscribeMessages, fetchConversations } from "@/hooks/useMessages.js"
import ConversationPanel from "@/components/messages/ConversationPanel.jsx"

/**
 * Paylaşılan site header'ı — SMS/Şifre login öncesi ve sonrası tüm sayfalarda
 * (HomePage, AccountPage, ileride MarketPage vb.) kullanılacak.
 *
 * Props:
 * - (2026-12-03) showCategoryMenuToggle / isMobileMenuOpen / onMobileMenuToggle artık kullanılmıyor: ☰ her sayfada SiteMenu açar.
 * - showCategoryMenuToggle (eski): sol üstte kategori sidebar'ını açıp kapatan
 *   hamburger butonunu gösterir. Sadece bu sidebar'a sahip sayfalarda
 *   (şu an: HomePage) true geçilmeli.
 * - isMobileMenuOpen / onMobileMenuToggle: yukarıdaki hamburger'ın state'i,
 *   sidebar'a sahip olan sayfa tarafından kontrol edilir.
 * - onLogoClick: logoya tıklanınca ekstra bir davranış gerekiyorsa
 *   (örn. HomePage'de açık olan ilan modalını kapatmak) buradan verilir.
 */
export default function Header({
                                 showCategoryMenuToggle = false,
                                 isMobileMenuOpen = false,
                                 onMobileMenuToggle = () => {},
                                 onLogoClick,
                                 onMenuCategory, // 2026-12-03: ☰ menüsünde kategoriye dokununca (anasayfa kendi listesini süzer)
                               }) {
  // 2026-12-03, Gökay (Öneri 1): telefonda/tablette ☰ her sayfada site menüsünü açar (mobil uygulamadaki yan menü)
  const [siteMenuOpen, setSiteMenuOpen] = useState(false)
  const closeSiteMenu = useCallback(() => setSiteMenuOpen(false), [])
  const navigate = useNavigate()
  const { user, isAuthenticated, isAgent, isAdmin, logout, needsAgentApproval } = useAuth()
  const radarToast = useToast()
  // Radar: misafirken "Radara ekle"ye basılmışsa girişten sonra radarı oluştur
  // (Header her sayfada var — giriş sonrası hangi sayfaya düşülürse düşülsün).
  useEffect(() => {
    if (!isAuthenticated) return
    const pending = takePendingRadar()
    if (!pending) return
    createRadar(pending)
      .then(() => radarToast({ message: "Radarınız kaydedildi — uyan yeni talepler size bildirilecek." }))
      .catch(e => radarToast({ type: "error", message: e?.response?.data?.message || "Radar kaydedilemedi." }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  // Echo/Reverb dinleyicilerini başlatır — uygulama genelinde tek yer burası
  // olmalı, çünkü Header her sayfada render oluyor (bkz. useNotifications.js).
  useNotifications()
  // Konuşma listesini DB'den çeker; Echo bağlantısını AYRI açmaz, yukarıdaki
  // useNotifications()'ın yakaladığı ".new.message" olayını dinler (bkz.
  // useMessages.js).
  useMessages()

  // 2026-08-24, Gökay: "kullanılabilirlik analizi" — bu arama kutusu
  // (masaüstü + mobil) ÖNCEDEN tamamen dekoratifti, value/onChange/submit
  // hiçbiri yoktu, Enter'a basınca da ikona tıklayınca da hiçbir şey
  // olmuyordu. Artık ikisi de AYNI state'i paylaşıyor ve girilen metinle
  // /market (Pazaryeri) sayfasına ?ara= parametresiyle yönlendiriyor —
  // MarketPage.jsx bu parametreyi açılışta okuyup filters.search'e aktarıp
  // gerçek bir arama çalıştırıyor (bkz. o dosyadaki değişiklik).
  const [headerSearch, setHeaderSearch] = useState("")
  // 2026-09-30: boş arama da Pazaryeri'ne götürür (tüm talepler) — eskiden
  // hiçbir şey olmuyordu, kullanıcı butonun bozuk olduğunu sanıyordu.
  // Pazaryeri zaten açıksa MarketPage ?ara= değişimini dinleyip listeyi
  // günceller (bkz. o dosya).
  const submitHeaderSearch = () => {
    const q = headerSearch.trim()
    navigate(q ? `/market?ara=${encodeURIComponent(q)}` : "/market")
  }

  const [isMessagesOpen, setIsMessagesOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const [unread, setUnread] = useState(0)
  const [soundEnabled, setSoundState] = useState(getSoundEnabled)
  const [conversations, setConversations] = useState([])
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [activeConversation, setActiveConversation] = useState(null)

  const dropdownRef = useRef(null)
  const accountRef = useRef(null)

  // Global bildirim store'unu dinle (bkz. useNotifications.js — DB kaynaklı,
  // WebSocket sadece tazeleme tetikleyicisi).
  useEffect(() => {
    const unsub = subscribeNotifications(snap => {
      setNotifs(snap.items)
      setUnread(snap.unread)
    })
    return unsub
  }, [])

  // Global mesajlaşma store'unu dinle (bkz. useMessages.js).
  useEffect(() => {
    const unsub = subscribeMessages(snap => {
      setConversations(snap.conversations)
      setUnreadMessages(snap.unreadCount)
    })
    return unsub
  }, [])

  const handleOpenNotifications = () => {
    setIsNotificationsOpen(v => !v)
    setIsMessagesOpen(false)
    if (!isNotificationsOpen) fetchNotifications()   // açılınca DB'den taze listeyi çek
  }

  const handleOpenMessages = () => {
    setIsMessagesOpen(v => !v)
    setIsNotificationsOpen(false)
    if (!isMessagesOpen) fetchConversations()   // açılınca DB'den taze listeyi çek
  }

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsMessagesOpen(false)
        setIsNotificationsOpen(false)
      }
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setIsAccountOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // 2026-08-24, Gökay: "kullanılabilirlik analizi" — bu 3 dropdown (mesaj/
  // bildirim/hesap) SADECE dışarı tıklayınca kapanıyordu, klavye kullanan
  // biri ESC ile kapatamıyordu (Modal.jsx'teki ESC deseninin AYNISI burada
  // yoktu).
  useEffect(() => {
    function handleEscape(event) {
      if (event.key !== "Escape") return
      setIsMessagesOpen(false)
      setIsNotificationsOpen(false)
      setIsAccountOpen(false)
    }
    document.addEventListener("keydown", handleEscape)
    return () => document.removeEventListener("keydown", handleEscape)
  }, [])

  const avatarInitials = user?.name
      ?.split(" ")
      .map(n => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase()

  // Rol etiketi — RegisterPage'deki ACCOUNT_TYPES (buyer/emlakci/galerici/her_ikisi)
  // ile birebir aynı mantık; backend user objesinde agent_type ya da
  // account_type olarak dönebiliyor, ikisini de destekliyoruz.
  //
  // DİKKAT: agent_type artık sadece 3 klasik grup için doluyor (bkz.
  // RegisterController::legacyAgentType() — geriye dönük köprü). Yeni,
  // dinamik hesap grupları (Oto Galeri, Plaza, Rent A Car vb.) bu ENUM'a
  // sığmadığı için agent_type null kalıyor — bunlar için account_type_group
  // ilişkisindeki gerçek grup adını gösteriyoruz, aksi halde isAgent=true
  // olan biri yanlışlıkla "Müşteri" etiketiyle görünüyordu.
  const getRoleInfo = () => {
    if (isAdmin) return { label: "Yönetici", icon: Shield }
    if (isAgent) {
      const t = user?.agent_type || user?.account_type
      if (t === "emlakci")   return { label: "Emlak Uzmanı",   icon: Building2 }
      if (t === "galerici")  return { label: "Vasıta Uzmanı",  icon: Car }
      if (t === "her_ikisi") return { label: "Emlak & Vasıta", icon: Layers }
      if (user?.account_type_group?.name) {
        return { label: user.account_type_group.name, icon: Briefcase }
      }
      return { label: "Uzman", icon: Briefcase }
    }
    return { label: "Müşteri", icon: User }
  }
  const roleInfo = getRoleInfo()

  const handleLogout = async () => {
    await logout()
    setIsAccountOpen(false)
    navigate("/")
  }

  // Anasayfadaki "yapım aşaması" erişim kodu ekranını (bkz. HomePage.jsx,
  // GATE_CODE) yeniden kilitler — sessionStorage bayrağını temizleyip
  // anasayfaya sert bir yönlendirme yapıyoruz ki gate her zaman en baştan
  // (React state'i sıfırlanmış şekilde) çalışsın.
  const handleCloseSite = () => {
    sessionStorage.removeItem("toffera_site_unlocked")
    setIsAccountOpen(false)
    window.location.href = "/"
  }

  // Logo tıklaması her zaman anasayfaya götürür (<Link to="/">'in varsayılan
  // davranışı). onLogoClick sadece ek bir yan etki (ör. açık bir modalı
  // kapatmak) için çağrılır — artık navigasyonu ASLA engellemiyor.
  const handleLogoClick = () => {
    onLogoClick?.()
  }

  // 2026-08-24, Gökay: "kullanılabilirlik analizi" — skip-to-content linki
  // yoktu, klavye kullanan biri her sayfada header'daki onlarca linki
  // (logo, arama, bildirim/mesaj/hesap menüleri...) Tab'layarak geçmek
  // zorundaydı. Header SİTE GENELİNDE her sayfada render olduğu için bu
  // linki buraya (ilk element olarak) koymak, tek bir yerden TÜM siteyi
  // kapsıyor. Sayfaya özel bir `id="main-content"` eklemek yerine (27
  // sayfanın her birine dokunmak gerekirdi) `<main>` etiketini DOM'da arar
  // — proje genelinde her sayfa zaten `<main>` kullanıyor (bkz. HomePage,
  // CityDemandsPage vb.), bu yüzden ek bir değişiklik gerekmiyor.
  // 2026-11-28: "İçeriğe geç" hedefi gerçekten var olsun (axe skip-link) — sayfanın <main>'i id="icerik" alır.
  useEffect(() => {
    const m = document.querySelector("main")
    if (m && !m.id) m.id = "icerik"
    if (m && !m.hasAttribute("tabindex")) m.setAttribute("tabindex", "-1")
  })
  const skipToContent = (e) => {
    e.preventDefault()
    const main = document.querySelector("main")
    if (!main) return
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1")
    main.focus()
    main.scrollIntoView()
  }

  return (
      <>
      <header className="bg-header border-b border-header-line sticky top-0 z-50 shadow-md">
      <a
          href="#icerik"
          onClick={skipToContent}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:bg-white focus:text-purple-700 focus:font-bold focus:text-sm focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg"
      >
        İçeriğe geç
      </a>
        {/* Logo titreme animasyonu — sadece burada kullanılıyor */}
        <style>{`
        @keyframes logoPulseShake {
          0% { transform: scale(1) rotate(0deg); opacity: 1; }
          5% { transform: scale(1.03) rotate(-2deg); opacity: 0.9; }
          10% { transform: scale(1.03) rotate(2deg); opacity: 0.9; }
          15% { transform: scale(1.03) rotate(-2deg); opacity: 0.9; }
          20% { transform: scale(1) rotate(0deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        .logo-anim {
          display: inline-block;
          animation: logoPulseShake 3s infinite ease-in-out;
        }
      `}</style>

        <div className="max-w-site mx-auto px-4">
          <div className="flex items-center h-16">

            {/* Logo & Mobil Menü */}
            {/* 2026-10-07: mobil/tablet düzeni — hamburger lg (1024px) altında
                (eskiden sadece md altında; tablette menüye ulaşılamıyordu), logo
                telefonda küçülüyor, boşluklar daralıyor (390px'te sağdaki
                butonlar ekrandan taşıyordu). */}
            <div className="flex items-center gap-2 sm:gap-3 lg:w-64 flex-shrink-0 min-w-0">
              <button
                  className="lg:hidden w-9 h-9 -ml-1.5 flex items-center justify-center text-white hover:bg-white/15 rounded-full transition-colors"
                  onClick={() => setSiteMenuOpen(v => !v)}
                  aria-label={siteMenuOpen ? "Menüyü kapat" : "Menüyü aç"}
                  aria-expanded={siteMenuOpen}
              >
                {siteMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
              {/* 2026-10-03, Gökay: zarf yerine "teklif balonları" ikonu — arkada
                  sarı balon (talep, "..." bekleyen yanıt), önde beyaz→lila balon
                  (₺ teklif): alıcı ile satıcının buluştuğu yer. Sarı #facc15
                  ailesi (sitenin vurgu rengi), çizgi/yazı header'ın morlarında.
                  Dekoratif — erişilebilir ad Link'teki metinden geliyor, SVG
                  aria-hidden. */}
              <Link to="/" onClick={handleLogoClick} className="flex items-center gap-2 sm:gap-2.5 leading-none cursor-pointer min-w-0">
                {/* 2026-11-10, Gökay: "eski logoyu daha belirgin ve net hale getir" —
                    gölge ve renk geçişleri kaldırıldı (düz sarı/beyaz), balonlar biraz
                    büyüdü, beyaz balonun kenarı kalın koyu mor, ₺ daha büyük ve kalın. */}
                <svg width="52" height="52" viewBox="0 0 36 36" className="w-9 h-9 sm:w-11 sm:h-11 lg:w-[52px] lg:h-[52px] flex-shrink-0" aria-hidden="true" focusable="false">
                  <path d="M16 2 H30 a4.5 4.5 0 0 1 4.5 4.5 V14 a4.5 4.5 0 0 1 -4.5 4.5 H29 L31.5 23 L25 18.5 H16 a4.5 4.5 0 0 1 -4.5 -4.5 V6.5 A4.5 4.5 0 0 1 16 2 Z" fill="#facc15" />
                  <circle cx="18.5" cy="10.2" r="1.7" fill="#111111" />
                  <circle cx="23" cy="10.2" r="1.7" fill="#111111" />
                  <circle cx="27.5" cy="10.2" r="1.7" fill="#111111" />
                  <path d="M6 11 H21 a4.5 4.5 0 0 1 4.5 4.5 V25 a4.5 4.5 0 0 1 -4.5 4.5 H12 L5.5 34 L6.5 29.5 A4.5 4.5 0 0 1 1.5 25 V15.5 A4.5 4.5 0 0 1 6 11 Z" fill="#ffffff" stroke="#111111" strokeWidth="2.4" strokeLinejoin="round" paintOrder="stroke" />
                  <text x="13.5" y="26.8" fontSize="14.5" fontWeight="900" fill="#111111" textAnchor="middle" fontFamily="Inter, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif">₺</text>
                </svg>
                <span className="flex flex-col items-start">
                  <span className="text-[19px] sm:text-2xl font-extrabold tracking-tight text-white logo-anim whitespace-nowrap">Teklif Meydanı</span>
                  <span className="text-[9px] sm:text-[10px] font-medium text-slate-300 tracking-widest uppercase whitespace-nowrap">Güvenli Alışveriş</span>
                </span>
              </Link>
            </div>

            {/* Arama Çubuğu (Masaüstü) — logo kutusu (md:w-64) sidebar genişliğiyle,
                ml-6 de sidebar ile içerik arasındaki gap-6 ile aynı — arama böylece
                HomePage'deki "Anasayfa Vitrini" başlığıyla dikey hizada başlıyor. */}
            <form
                role="search"
                onSubmit={e => { e.preventDefault(); submitHeaderSearch() }}
                className="hidden md:flex flex-1 min-w-0 mx-4 lg:mx-6 relative group"
            >
              <label htmlFor="header-search" className="sr-only">Talep ara: marka, model, kategori, şehir veya talep numarası</label>
              <input
                  id="header-search"
                  type="search"
                  value={headerSearch}
                  onChange={e => setHeaderSearch(e.target.value)}
                  placeholder="Talep ara: marka, model, kategori, şehir veya talep no"
                  className="w-full pl-4 pr-12 h-10 rounded-lg shadow-inner outline-none text-emph border border-transparent focus:border-purple-400 focus:ring-2 focus:ring-purple-400 transition-all bg-white"
              />
              <button
                  type="submit"
                  aria-label="Ara"
                  className="absolute right-0 top-0 h-full px-3 text-gray-500 hover:text-purple-600 bg-gray-100 border-l rounded-r-lg flex items-center justify-center transition-colors"
              >
                <Search size={18} />
              </button>
            </form>

            {/* Kullanıcı Menüsü ve Butonlar */}
            <div className="flex items-center gap-1 sm:gap-2 lg:gap-4 ml-auto shrink-0">
              {/* Siteyi Kapat — giriş durumundan bağımsız, her zaman görünür.
                  Yapım aşaması erişim kodu ekranını (bkz. HomePage.jsx) yeniden
                  kilitler; ziyaretçi de, giriş yapmış kullanıcı da erişebilsin. */}
              <button
                  onClick={handleCloseSite}
                  title="Siteyi kapat (erişim kodu ekranını yeniden göster)"
                  className="p-1.5 rounded-full text-white/70 hover:text-white hover:bg-white/15 transition-colors"
              >
                <Lock size={18} />
              </button>

              {!isAuthenticated && (
                  <>
                    {/* 2026-08-21, Gökay: UX incelemesi — bu blok ÖNCEDEN
                        "hidden lg:flex" idi, yani 1024px altındaki HİÇBİR
                        ekranda (telefonların tamamı dahil) "Giriş Yap"
                        görünmüyordu; hamburger menüsü de bunu içermiyordu
                        (sadece kategori panelini açıyor, bkz. HomePage.jsx).
                        Eşik artık "sm" (640px) — telefonlarda metin yerine
                        aşağıdaki tek ikon her zaman görünür kalıyor. */}
                    <div data-tour="header-account" className="hidden lg:flex items-center gap-4 text-emph font-medium text-white whitespace-nowrap">
                      <Link to="/login" className="hover:text-yellow-300 transition-colors">Giriş Yap</Link>
                      <span className="text-white/40">|</span>
                      <Link to="/register" className="hover:text-yellow-300 transition-colors">Üye Ol</Link>
                    </div>
                    {/* <640px (telefonlar): metin linkler sığmadığı için
                        tek bir "Giriş Yap" ikonu — header'da HER ZAMAN
                        görünen tek giriş noktası. */}
                    <Link
                        to="/login"
                        title="Giriş Yap"
                        className="lg:hidden p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors"
                    >
                      <User size={20} />
                    </Link>
                  </>
              )}

              {isAuthenticated && (
                  <div className="flex items-center gap-3 text-white" ref={dropdownRef}>

                    {/* Radar (2026-10-13) — kayıtlı takipler */}
                    {/* Telefonda header'a sığmıyor — orada hesap menüsündeki "Radarım" kullanılır. */}
                    <Link to="/radarim" aria-label="Radarım" title="Radarım"
                          className="hidden sm:inline-flex p-1.5 rounded-full transition-colors hover:bg-white/15">
                      <Radar size={20} />
                    </Link>

                    {/* Mesajlar */}
                    <div className="relative">
                      <button
                          onClick={handleOpenMessages}
                          aria-haspopup="true"
                          aria-expanded={isMessagesOpen}
                          aria-label={unreadMessages > 0 ? `Mesajlar (${unreadMessages} okunmamış)` : "Mesajlar"}
                          className={`p-1.5 rounded-full transition-colors relative ${isMessagesOpen ? "bg-white/15" : "hover:bg-white/15"}`}
                      >
                        <MessageSquare size={20} />
                        {unreadMessages > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-label font-bold flex items-center justify-center rounded-full border border-purple-800 shadow-sm">
                              {unreadMessages > 9 ? "9+" : unreadMessages}
                            </span>
                        )}
                      </button>

                      {isMessagesOpen && (
                          <div className="absolute top-12 right-0 w-80 bg-white rounded-lg shadow-2xl border border-gray-100 overflow-hidden z-[60] animate-in slide-in-from-top-2 duration-200">
                            <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                              <span className="font-bold text-gray-800 text-emph">
                                Mesajlar {unreadMessages > 0 ? `(${unreadMessages} Yeni)` : ""}
                              </span>
                            </div>
                            <div className="max-h-[350px] overflow-y-auto">
                              {conversations.length === 0 ? (
                                  <div className="flex flex-col items-center justify-center py-10 text-center">
                                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3 text-gray-400">
                                      <MessageSquare size={20} />
                                    </div>
                                    <p className="text-body font-semibold text-gray-500">Henüz konuşma yok</p>
                                    <p className="text-label text-gray-500 mt-0.5">Teklif detayından "Görüşme Başlat" ile başlayabilirsiniz</p>
                                  </div>
                              ) : conversations.map(conv => (
                                  <button
                                      key={conv.id}
                                      type="button"
                                      onClick={() => { navigate(`/mesajlar/${conv.id}`); setIsMessagesOpen(false) }}
                                      className="w-full text-left p-4 border-b border-gray-50 hover:bg-purple-50 transition-colors cursor-pointer flex gap-3"
                                  >
                                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex-shrink-0 flex items-center justify-center text-indigo-700 font-bold uppercase">
                                      {(conv.other_party?.name || "?").charAt(0)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex justify-between items-start mb-0.5">
                                        <h4 className="font-bold text-gray-800 text-emph truncate pr-2">{conv.other_party?.name}</h4>
                                        {conv.last_message_at && (
                                            <span className="text-label text-gray-500 whitespace-nowrap">
                                              {new Date(conv.last_message_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" })}
                                            </span>
                                        )}
                                      </div>
                                      <p className="text-meta text-indigo-600 font-medium truncate">{conv.demand_title}</p>
                                      <p className="text-meta text-gray-500 truncate mt-0.5">{conv.last_message || "Henüz mesaj yok"}</p>
                                    </div>
                                    {conv.unread_count > 0 && <Circle size={8} className="fill-purple-600 text-purple-600 mt-2" />}
                                  </button>
                              ))}
                            </div>
                            {conversations.length > 0 && (
                                <button type="button" className="w-full p-3 text-center bg-gray-50 border-t border-gray-100 hover:bg-gray-100 transition-colors cursor-pointer"
                                     onClick={() => { navigate("/mesajlar"); setIsMessagesOpen(false) }}>
                                  <span className="text-emph font-semibold text-purple-700">Tüm Mesajları Gör</span>
                                </button>
                            )}
                          </div>
                      )}
                    </div>

                    {/* Bildirimler */}
                    <div className="relative">
                      <button
                          onClick={handleOpenNotifications}
                          aria-haspopup="true"
                          aria-expanded={isNotificationsOpen}
                          aria-label={unread > 0 ? `Bildirimler (${unread} okunmamış)` : "Bildirimler"}
                          className={`p-1.5 rounded-full transition-colors relative ${isNotificationsOpen ? "bg-white/15" : "hover:bg-white/15"}`}
                      >
                        {/* 2026-12-03, Gökay: okunmamış bildirimde yanıp sönen sarı halka kaldırıldı (tasarımı bozuyordu); sayı rozeti yeterli */}
                        <Bell size={20} className="relative z-10" />
                        {unread > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-label font-bold flex items-center justify-center rounded-full border border-purple-800 shadow-sm z-20">
                          {unread > 9 ? "9+" : unread}
                        </span>
                        )}
                      </button>

                      {isNotificationsOpen && (
                          <div className="absolute top-12 -right-10 sm:right-0 w-80 bg-white rounded-lg shadow-2xl border border-gray-100 overflow-hidden z-[60] animate-in slide-in-from-top-2 duration-200">
                            <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-gray-800 text-emph">Bildirimler</span>
                                {unread > 0 && (
                                    <span className="bg-red-500 text-white text-label font-bold px-1.5 py-0.5 rounded-full">{unread}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                    onClick={() => { const n = !soundEnabled; setSoundState(n); setSoundEnabled(n) }}
                                    title={soundEnabled ? "Bildirim sesini kapat" : "Bildirim sesini aç"}
                                    className={`p-1.5 rounded-lg transition-colors ${soundEnabled ? "text-purple-600 bg-purple-50" : "text-gray-400 hover:bg-gray-100"}`}
                                >
                                  {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                                </button>
                                {notifs.length > 0 && (
                                    <button onClick={markAllRead} className="text-label font-bold text-gray-400 hover:text-purple-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-purple-50 transition-colors">
                                      <CheckCheck size={11} /> Tümünü oku
                                    </button>
                                )}
                              </div>
                            </div>
                            <div className="max-h-[350px] overflow-y-auto">
                              {notifs.length === 0 ? (
                                  <div className="flex flex-col items-center justify-center py-10 text-center">
                                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-3 text-gray-400">
                                      <Bell size={20} />
                                    </div>
                                    <p className="text-body font-semibold text-gray-500">Bildirim yok</p>
                                    <p className="text-label text-gray-500 mt-0.5">Yeni teklif ve onaylar burada görünür</p>
                                  </div>
                              ) : notifs.slice(0, 10).map(notif => {
                                const isUnread = !notif.read_at
                                const title = notif.data?.title || "Bildirim"
                                return (
                                    <button key={notif.id}
                                         type="button"
                                         onClick={() => { if (isUnread) markRead(notif.id); if (notif.data?.url) navigate(notif.data.url); setIsNotificationsOpen(false) }}
                                         className={`w-full text-left flex items-center gap-3 p-4 border-b border-gray-50 hover:bg-purple-50 transition-colors cursor-pointer ${isUnread ? "bg-purple-50/40" : ""}`}>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-emph font-bold text-gray-800 leading-snug truncate">{title}</p>
                                        {notif.data?.message && (
                                            <p className="text-meta text-gray-500 truncate mt-0.5">{notif.data.message}</p>
                                        )}
                                        <span className="text-label text-gray-500 mt-1 flex items-center gap-1">
                                          <Clock size={9} />
                                          {new Date(notif.created_at).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                                        </span>
                                      </div>
                                      {isUnread && <Circle size={8} className="fill-purple-600 text-purple-600 mt-1 flex-shrink-0" />}
                                    </button>
                                )
                              })}
                            </div>
                            <button type="button" className="w-full p-3 text-center bg-gray-50 border-t border-gray-100 hover:bg-gray-100 transition-colors cursor-pointer" onClick={() => { navigate("/dashboard?tab=notifications"); setIsNotificationsOpen(false) }}>
                              <span className="text-emph font-semibold text-purple-700">Tüm Bildirimleri Gör</span>
                            </button>
                          </div>
                      )}
                    </div>

                    {/* Hesap Avatarı & Dropdown */}
                    <div className="relative ml-1" ref={accountRef}>
                      <button
                          data-tour="header-account"
                          onClick={() => setIsAccountOpen(!isAccountOpen)}
                          aria-haspopup="true"
                          aria-expanded={isAccountOpen}
                          aria-label={`Hesap menüsü — ${roleInfo.label}`}
                          className={`flex items-center gap-2 border border-white/20 py-1.5 px-3 rounded-full transition-all ${isAccountOpen ? "bg-white/15" : "bg-white/10 hover:bg-white/15"}`}
                      >
                        <div className="w-6 h-6 rounded-full bg-white text-purple-700 flex items-center justify-center font-bold text-label uppercase shadow-sm">
                          {avatarInitials || <User size={13} />}
                        </div>
                        <span className="text-emph font-semibold hidden lg:block whitespace-nowrap">
                      {avatarInitials} - {roleInfo.label}
                    </span>
                        <ChevronDown size={14} className={`hidden sm:block transition-transform duration-200 ${isAccountOpen ? "rotate-180" : ""}`} />
                      </button>

                      {isAccountOpen && (
                          <div className="absolute top-12 right-0 w-56 bg-white rounded-lg shadow-2xl border border-gray-100 overflow-hidden z-[60] animate-in slide-in-from-top-2 duration-200 text-gray-800">
                            <div className="p-4 border-b border-gray-100 bg-gray-50">
                              <p className="font-bold text-emph truncate">{user?.name}</p>
                              <p className="text-meta text-gray-500 mt-0.5 truncate">{user?.email || user?.phone}</p>
                              <div className="inline-flex items-center gap-1.5 text-label font-semibold text-purple-700 bg-purple-50 border border-purple-100 px-2 py-1 rounded-full mt-2">
                                <roleInfo.icon size={11} /> {roleInfo.label}
                              </div>
                            </div>
                            <div className="py-2">
                              <Link
                                  to="/dashboard"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <LayoutDashboard size={16} className="text-gray-400" /> Panelim
                              </Link>
                              <Link
                                  to="/portfolio"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <Package size={16} className="text-gray-400" /> Portföyüm
                              </Link>
                              <Link
                                  to="/guven-karnem"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <ShieldCheck size={16} className="text-gray-400" /> Güven karnem
                              </Link>
                              <Link
                                  to="/fiyat-teklifleri"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <HandCoins size={16} className="text-gray-400" /> Fiyat teklifleri
                              </Link>
                              <Link
                                  to="/abonelik"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <CreditCard size={16} className="text-gray-400" /> Abonelik & Kontör
                              </Link>
                              <Link
                                  to="/account"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <User size={16} className="text-gray-400" /> Profilim
                              </Link>
                              <Link
                                  to="/radarim"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <Radar size={16} className="text-gray-400" /> Radarım
                              </Link>
                              <Link
                                  to="/account?tab=dealer"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <Landmark size={16} className="text-gray-400" /> Bayilik Başvurusu
                              </Link>
                              <Link
                                  to="/settings"
                                  onClick={() => setIsAccountOpen(false)}
                                  className="w-full text-left px-4 py-2.5 text-emph hover:bg-purple-50 hover:text-purple-700 transition-colors flex items-center gap-3"
                              >
                                <Settings size={16} className="text-gray-400" /> Ayarlar
                              </Link>
                            </div>
                            <div className="border-t border-gray-100 py-1.5 px-1.5">
                              <button
                                  onClick={handleCloseSite}
                                  title="Yapım aşaması erişim kodu ekranını yeniden göster"
                                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-emph font-semibold text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
                              >
                                <Lock size={15} /> Siteyi Kapat
                              </button>
                              <button
                                  onClick={handleLogout}
                                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-emph font-semibold text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <LogOut size={15} /> Çıkış Yap
                              </button>
                            </div>
                          </div>
                      )}
                    </div>

                  </div>
              )}

              {!isAuthenticated && (
                  <>
                    <button onClick={() => navigate("/ilan-ver")} className="hidden lg:flex whitespace-nowrap items-center gap-2 bg-brand hover:bg-brand-hover text-ink px-5 py-2 rounded-full font-bold text-emph transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5">
                      <PlusCircle size={18} />
                      <span>Ücretsiz İlan Ver</span>
                    </button>
                    {/* <640px: metin sığmıyor, aynı hedefe giden tek ikon —
                        anasayfa dışındaki sayfalarda (ör. Pazaryeri) bu
                        CTA'nın telefonda tamamen kaybolmaması için. */}
                    <button
                        onClick={() => navigate("/ilan-ver")}
                        title="Ücretsiz İlan Ver"
                        className="lg:hidden p-1.5 rounded-full bg-brand text-ink shadow-md"
                    >
                      <PlusCircle size={20} />
                    </button>
                  </>
              )}
            </div>
          </div>

          {/* Mobil Arama */}
          <form
              role="search"
              onSubmit={e => { e.preventDefault(); submitHeaderSearch() }}
              className="md:hidden pb-3"
          >
            <div className="relative">
              <label htmlFor="header-search-mobile" className="sr-only">Arama yapın</label>
              <input
                  id="header-search-mobile"
                  type="search"
                  value={headerSearch}
                  onChange={e => setHeaderSearch(e.target.value)}
                  placeholder="Talep ara..."
                  className="w-full pl-3 pr-10 py-2 rounded-lg outline-none text-emph bg-white text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-purple-400"
              />
              <button type="submit" aria-label="Ara" className="absolute right-0 top-0 h-full px-3 text-gray-400 hover:text-purple-600">
                <Search size={18} />
              </button>
            </div>
          </form>
        </div>

        {/* Ticari başvuru onay uyarısı — needsAgentApproval true olduğu sürece
            (agent rolü var, status !== 'active') TÜM sayfalarda header'ın
            altında görünür, tıklanınca belge yükleme/durum sayfasına gider.
            Bkz. AuthContext.needsAgentApproval, RequireAuth.jsx GATED_PREFIXES,
            AccountStatusPage.jsx — 2026-08-19 Gökay'ın kararı. */}
        {isAuthenticated && needsAgentApproval && (
            <button
                onClick={() => navigate("/hesap-onay-bekliyor")}
                className="w-full flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-amber-950 px-4 py-2 text-meta font-bold transition-colors"
            >
              <ShieldAlert size={14} className="flex-shrink-0" />
              <span className="truncate">
                {user?.status === "rejected"
                    ? "Ticari hesap başvurunuz reddedildi — detay için tıklayın"
                    : user?.status === "incomplete"
                        ? "Hesabınızı kullanmaya başlamak için gerekli belgeleri yükleyin"
                        : "Hesabınız onay bekliyor — hesap alanları onaylanana kadar kapalı"}
              </span>
              <ChevronRight size={13} className="flex-shrink-0" />
            </button>
        )}

        {activeConversation && (
            <ConversationPanel
                conversationId={activeConversation.id}
                conversationMeta={activeConversation}
                onClose={() => setActiveConversation(null)}
            />
        )}
      </header>
      <SiteMenu open={siteMenuOpen} onClose={closeSiteMenu} unreadNotifications={unread} unreadMessages={unreadMessages} onCategory={onMenuCategory} />
      {/* 2026-11-09, Gökay: header altındaki slogan şeridi kaldırıldı. */}
      </>
  )
}