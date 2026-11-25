// Widget Kütüphanesi kaydı (2026-11-13, Gökay: "widget kütüphane diye bir sayfa yap
// ... numaralı şekilde bulunsun, ben şu id'li widget'ı şu sayfaya ekle dediğimde
// sen tasarım olarak ekle").
//
// KURALLAR
// - Numara (id) kalıcıdır: bir kez verilen numara değişmez, silinen widget'ın
//   numarası tekrar kullanılmaz. Yeni widget listenin sonuna, sıradaki numarayla.
// - `usedIn`: widget'ın şu an yerleştirildiği sayfalar. Bir sayfaya eklerken /
//   kaldırırken BURAYI da güncelle (kütüphane sayfası buradan okur).
// - `preview`: kütüphanede örnek veriyle çizim (kişisel veri ASLA gösterilmez).
// - Gösterim kuralları widget'ın kendi dosyasında (bütçe/teklif fiyatı yok,
//   veri azken genel widget'lar gizlenir).
import { useState } from "react"
import IntentCard from "@/components/home/IntentCard.jsx"
import IntentCategoryCard from "@/components/widgets/IntentCategoryCard.jsx"
import CategoryTilesWidget from "@/components/widgets/CategoryTilesWidget.jsx"
import DraftResumeWidget from "@/components/widgets/DraftResumeWidget.jsx"
import { OptionReminderWidget, NewOffersWidget, Attention } from "@/components/widgets/AttentionWidgets.jsx"
import ParcelLookupWidget from "@/components/widgets/ParcelLookupWidget.jsx"
import HowItWorksStrip from "@/components/widgets/HowItWorksStrip.jsx"
import StatusSwitchWidget from "@/components/widgets/StatusSwitchWidget.jsx"
import { useState as useStateW73 } from "react"
function W73Preview() { const [v, setV] = useStateW73(""); return <div className="bg-white rounded-lg shadow-sm p-2"><StatusSwitchWidget value={v} onChange={setV} active={42} closed={18} todayAdded={3} /></div> }
import CategoryAccordionSidebar from "@/components/home/CategoryAccordionSidebar"
import {
    MyDemandsWidget, AgentMatchesWidget, RadarWidget, TrendWidget, CityTodayWidget,
    RecentDealsWidget, ExpertsRail, OfferStatsWidget, HowItWorksWidget, AppPromoWidget,
} from "@/components/home/HomeWidgets.jsx"
import {
    DemandTimelineWidget, OfferSummaryWidget, OfferOpportunityWidget, DemandResultWidget, OptionCountdownWidget,
    ListingQuotaWidget, PortfolioMatchesWidget, NotificationDigestWidget, MarketPulseWidget, ProfileCompletionWidget,
    TrustScoreWidget, UpgradeAgentWidget, NotificationChannelsWidget, AccountSecurityWidget, PlanUsageWidget,
    DemandQualityWidget, DistrictBreakdownWidget, VitrinPromoWidget,
} from "@/components/widgets/PageWidgets.jsx"
import {
    OfferCompareWidget, ShareDemandWidget, DamageSummaryWidget, MatchBreakdownWidget, SellerCardWidget, ExpertiseCtaWidget,
    LoanOfferWidget, MyOffersFunnelWidget, WinRateWidget, OnboardingChecklistWidget, FavoriteOffersWidget, RecentlyViewedWidget,
    RadarSummaryWidget, DealersByCityWidget, AdPlacementsWidget, SupportWidget, SafetyTipsWidget, SimilarDemandsWidget, QuickMessagesWidget,
} from "@/components/widgets/PageWidgets2.jsx"
import { DemandFeedWidget, MyDemandsListWidget, AllDemandsWidget } from "@/components/widgets/ListWidgets.jsx"
import {
    OptionPayWidget, ChatWidget, PlanCardsWidget, CreditPacksWidget, CardPaymentWidget, StepperWidget, ImageUploadWidget,
    DocumentUploadWidget, DateTimeWidget, ReservationWidget, DateRangeWidget, DataTableWidget,
} from "@/components/widgets/UiWidgets.jsx"

function CategoryMenuPreview() {
    const [sel, setSel] = useState("")
    return <CategoryAccordionSidebar selected={sel} onSelect={setSel} />
}

// Kütüphanede "Sayfa" süzgeci. `page` = widget'ın tasarlandığı sayfa.
export const PAGES = ["Anasayfa", "Talep detayı", "Teklif detayı", "Portföy", "Panelim", "Profil", "Ayarlar", "Abonelik", "Talep oluştur", "İl sayfası", "Vitrin", "Radarım", "Galeri bul", "Reklam ver", "İletişim", "Güvenli alışveriş", "Mesajlar", "Form öğeleri", "Genel"]

export const AUDIENCES = {
    all: "Herkese",
    buyer: "Giriş yapmış alıcı",
    agent: "Uzman / satıcı",
}

export const WIDGETS = [
    {
        id: "W01", page: "Anasayfa", name: "Almak / Satmak kartı", audience: "all", width: "narrow",
        file: "components/home/IntentCard.jsx",
        desc: "Arduvaz üst bant, kayan sarı sekme; kategori satırları açılır alt seçeneklerle. Talep oluştur / ilan ver.",
        data: "Kategori ağacı + alt seçenek talep sayıları",
        usedIn: [],
        preview: () => <IntentCard />,
    },
    {
        id: "W02", page: "Anasayfa", name: "Kategori menüsü (Tüm Talepler)", audience: "all", width: "narrow",
        file: "components/home/CategoryAccordionSidebar.jsx",
        desc: "Akordeon kategori ağacı; kök kategoride arduvaz kutu + sarı ikon, sayılar rozet.",
        data: "Kategori ağacı + talep sayıları",
        usedIn: ["Portföy sayfası", "Anasayfa · telefon menü çekmecesi"],
        preview: () => <CategoryMenuPreview />,
    },
    {
        id: "W03", page: "Anasayfa", name: "Taleplerim", audience: "buyer", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Aktif talep / teklif / tamamlanan özeti, son 3 talep, kalan gün çubuğu.",
        data: "GET /buyer/demands — talebi yoksa görünmez",
        usedIn: [],
        preview: () => <MyDemandsWidget demo />,
    },
    {
        id: "W04", page: "Anasayfa", name: "Sana uygun talepler", audience: "agent", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Portföyle eşleşen talepler, yüzde halkası ve Teklif ver düğmesi.",
        data: "GET /agent/demands/matching — eşleşme yoksa görünmez",
        usedIn: ["Anasayfa · sol sütun (telefonda harita altı)"],
        preview: () => <AgentMatchesWidget demo />,
    },
    {
        id: "W05", page: "Anasayfa", name: "Radar kur", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "İl + kategori seç, tek tıkla radar. Misafirde seçim saklanır, girişe gider.",
        data: "POST /radars (RadarButton)",
        usedIn: ["Anasayfa · sol sütun"],
        preview: () => <RadarWidget />,
    },
    {
        id: "W06", page: "Anasayfa", name: "Bu hafta en çok aranan", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Son 7 günün ilk 5 alt kategorisi, eğilim grafiği ve önceki haftaya göre değişim.",
        data: "GET /demands/stats/home → trend (az veride gizlenir)",
        usedIn: [],
        preview: () => <TrendWidget demo />,
    },
    {
        id: "W07", page: "Anasayfa", name: "Şehrinde bugün", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Seçilen ilde açık talep, bugün eklenen ve kategori çubukları.",
        data: "GET /demands/stats/city?il=",
        usedIn: [],
        preview: () => <CityTodayWidget demo />,
    },
    {
        id: "W08", page: "Anasayfa", name: "Son anlaşmalar", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Anlaşmayla kapanan son talepler ve teklif sayıları; altında ortalama teklif.",
        data: "GET /demands/stats/home → deals, offers",
        usedIn: [],
        preview: () => <RecentDealsWidget demo />,
    },
    {
        id: "W09", page: "Anasayfa", name: "Öne çıkan uzmanlar", audience: "all", width: "wide",
        file: "components/home/HomeWidgets.jsx",
        desc: "Yana kaydırılan onaylı galeri / emlak ofisi kartları, verdikleri teklif sayısı.",
        data: "GET /demands/stats/home → experts",
        usedIn: [],
        preview: () => <ExpertsRail demo className="" />,
    },
    {
        id: "W10", page: "Genel", name: "Kapanan taleplerden", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Kapanmış, en az 3 teklif almış taleplerde ortalama teklif sayısı.",
        data: "GET /demands/stats/home → offers",
        usedIn: [],
        preview: () => <OfferStatsWidget demo />,
    },
    {
        id: "W11", page: "Genel", name: "Nasıl çalışır", audience: "all", width: "wide",
        file: "components/home/HomeWidgets.jsx",
        desc: "Üç adım, her adımda küçük arayüz örneği. Anasayfadan 2026-09-26'da kaldırılmıştı.",
        data: "Sabit içerik",
        usedIn: [],
        preview: () => <HowItWorksWidget />,
    },
    {
        id: "W12", page: "Genel", name: "Uygulamayı indir", audience: "all", width: "narrow",
        file: "components/home/HomeWidgets.jsx",
        desc: "Koyu kart, telefon çizimi; mağaza linkleri gelene kadar \"Yakında\".",
        data: "Sabit içerik",
        usedIn: [],
        preview: () => <AppPromoWidget />,
    },

    // ── 2026-11-13: sayfa analizinden çıkan widget'lar (components/widgets/PageWidgets.jsx).
    //    Henüz hiçbir sayfaya eklenmedi; `suggest` önerilen yer. Eklerken `data` prop'una gerçek veri bağlanır.
    { id: "W13", page: "Talep detayı", name: "Talep süreci", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Talep açıldı → teklifler → 7 gün opsiyon → sonuç adımları; bulunulan adım sarı, kalan gün.",
      data: "Talep durumu + expires_at + teklif sayısı (GET /demands/{id})", suggest: "Talep detayı · sağ sütun", usedIn: [], preview: () => <DemandTimelineWidget /> },
    { id: "W14", page: "Talep detayı", name: "Gelen teklifler özeti", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Talep sahibine: toplam / yeni / değerlendiriliyor / favori teklif ve ortalama güven puanı. Fiyat yok.",
      data: "GET /buyer/demands/{id}/offers (sayımlar istemcide)", suggest: "Talep detayı · teklif listesinin üstü", usedIn: [], preview: () => <OfferSummaryWidget /> },
    { id: "W15", page: "Talep detayı", name: "Teklif fırsatı", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Uzmana: portföyle eşleşme yüzdesi, eşleşen ilan, verilen teklif sayısı, kalan teklif hakkı ve Teklif ver.",
      data: "GET /agent/demands/{id}/matching-portfolio + paket hakları", suggest: "Talep detayı · sağ sütun (mevcut Teklif Ver kutusu)", usedIn: [], preview: () => <OfferOpportunityWidget /> },
    { id: "W16", page: "Talep detayı", name: "Talep sonucu", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Kapanmış ve en az 3 teklif almış talepte teklif aralığı şeridi ve kabul edilenin konumu (tutar yok).",
      data: "Kapanmış talep + teklif tutarları (sunucuda yüzdeye çevrilir)", suggest: "Talep detayı · alıcı kartının altı (kapanmış talep)", usedIn: [], preview: () => <DemandResultWidget /> },
    { id: "W17", page: "Teklif detayı", name: "Opsiyon süresi", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Kabul edilen teklifte 7 günlük opsiyonun geri sayımı; Satışı onayla / Vazgeç.",
      data: "offer.option_expires_at (GET /buyer/offers/{id})", suggest: "Teklif detayı · İşlemler bölümü", usedIn: ["Teklif detayı · aktif opsiyonda (alıcı)"], preview: () => <OptionCountdownWidget /> },
    { id: "W18", page: "Portföy", name: "İlan hakkı", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Toplam ve kök kategori bazında kullanılan / kalan ilan hakkı; Paketi yükselt.",
      data: "GET /my-portfolio/summary (total_used, total_limit, roots)", suggest: "Portföy · sol sütun, kategori menüsünün üstü", usedIn: [], preview: () => <ListingQuotaWidget /> },
    { id: "W19", page: "Portföy", name: "Eşleşme fırsatları", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Portföydeki hangi ilanın kaç açık talep ile eşleştiği.",
      data: "GET /agent/match-summary", suggest: "Portföy · liste üstü", usedIn: [], preview: () => <PortfolioMatchesWidget /> },
    { id: "W20", page: "Panelim", name: "Bildirim özeti", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Okunmamış bildirimler türe göre gruplu (teklif, radar, opsiyon, sistem).",
      data: "GET /notifications + /notifications/unread-count", suggest: "Panelim · sağ sütun", usedIn: ["Panelim · sol sütun"], preview: () => <NotificationDigestWidget /> },
    { id: "W21", page: "Panelim", name: "Piyasa nabzı", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Kategori bazında açık talep, talep başına teklif ve 7 günlük değişim; düşük rekabet = fırsat.",
      data: "GET /insights/market", suggest: "Panelim · uzman görünümü", usedIn: [], preview: () => <MarketPulseWidget /> },
    { id: "W22", page: "Profil", name: "Profil tamamlama", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Yüzde halkası ve eksik adımlar listesi (telefon, e-posta, adres, logo, hakkında).",
      data: "GET /user (profil alanları)", suggest: "Profil · üst panelin altı; Panelim", usedIn: ["Hesabım · Profil sekmesi üstü"], preview: () => <ProfileCompletionWidget /> },
    { id: "W23", page: "Profil", name: "Güven puanı", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Uzmanın güven puanı ve onu oluşturan etkenler; alıcıların teklifte gördüğü puan.",
      data: "user.trust_score + etkenler (sunucuda hesap gerekir)", suggest: "Profil · uzman; Panelim", usedIn: ["Hesabım · Profil (uzman) — ÖRNEK VERİ"], preview: () => <TrustScoreWidget /> },
    { id: "W24", page: "Profil", name: "Uzman hesabına geç", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Bireysel kullanıcıya galeri / emlak ofisi hesabının faydaları ve /uzman-ol bağlantısı.",
      data: "Sabit içerik", suggest: "Profil · bireysel hesap; Portföy (bireysel)", usedIn: ["Hesabım · Profil (bireysel)"], preview: () => <UpgradeAgentWidget /> },
    { id: "W25", page: "Ayarlar", name: "Bildirim kanalları", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Uygulama içi / e-posta / SMS kanallarının açık-kapalı özeti.",
      data: "GET /user/notification-preferences", suggest: "Ayarlar · üst; Panelim", usedIn: ["Ayarlar · Bildirimler sekmesi üstü"], preview: () => <NotificationChannelsWidget /> },
    { id: "W26", page: "Ayarlar", name: "Hesap güvenliği", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Şifre, telefon doğrulaması ve yasal metin onaylarının durumu; eksik olan sarı.",
      data: "GET /user + /user/legal-consents", suggest: "Ayarlar · üst", usedIn: ["Ayarlar · Bildirimler sekmesi üstü"], preview: () => <AccountSecurityWidget /> },
    { id: "W27", page: "Abonelik", name: "Paketiniz", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Mevcut paket, yenilenme tarihi, teklif ve ilan hakkı kullanımı (sınırsız ise çizgili).",
      data: "Abonelik / paket bilgisi", suggest: "Abonelik · üst; Panelim; Portföy", usedIn: [], preview: () => <PlanUsageWidget /> },
    { id: "W28", page: "Talep oluştur", name: "Talep netliği", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Form doldukça artan netlik çubuğu ve eksik alan önerileri; bütçe gizliliği notu.",
      data: "Formdaki doldurulmuş alanlar (istemcide)", suggest: "Talep oluşturma formu · sağ sütun", usedIn: [], preview: () => <DemandQualityWidget /> },
    { id: "W29", page: "İl sayfası", name: "İlçelere göre talepler", audience: "all", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Seçili ilde ilçe bazında açık talep çubukları; ilçeye tıklayınca süzer.",
      data: "GET /demands/stats/city?il= → district_counts", suggest: "İl sayfası · sol sütun", usedIn: ["İl sayfası · sağ sütun"], preview: () => <DistrictBreakdownWidget /> },
    { id: "W30", page: "Vitrin", name: "Vitrine çık", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets.jsx",
      desc: "Satıcıya ilanlarını Vitrin'de göstermeye çağrı; İlan ekle / Vitrin'e bak.",
      data: "Sabit içerik", suggest: "Vitrin · sağ sütun; Portföy", usedIn: ["Vitrin · sol sütun (uzman)"], preview: () => <VitrinPromoWidget /> },

    // ── 2026-11-13 (2. set): components/widgets/PageWidgets2.jsx. Henüz hiçbir sayfaya eklenmedi.
    { id: "W31", page: "Talep detayı", name: "Teklifleri karşılaştır", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Vasıta tekliflerini yıl, km, hasar, ekspertiz ve güven puanına göre yan yana; her satırda en iyi değer sarı. Fiyat satırı yok.', data: 'GET /buyer/demands/{id}/offers (portföy özellikleri)', suggest: 'Talep detayı · teklif listesinin üstü', usedIn: [], preview: () => <OfferCompareWidget /> },
    { id: "W32", page: "Talep detayı", name: "Talebini paylaş", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Bağlantıyı kopyala, WhatsApp ve X ile paylaş; daha çok satıcıya ulaşma çağrısı.', data: 'Talep adresi', suggest: 'Talep detayı · talep sahibine, az teklifliyken', usedIn: ["Talep detayı · sahibine, az teklifliyken"], preview: () => <ShareDemandWidget /> },
    { id: "W33", page: "Teklif detayı", name: "Kaporta durumu", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Hasar haritasının özeti: orijinal / lokal boya / boyalı / değişen parça sayıları ve renk çubuğu.', data: 'portföy features.parca_durumlari (VehicleDamageMap renkleri)', suggest: 'Teklif detayı · Kaporta & hasar başlığının üstü', usedIn: [], preview: () => <DamageSummaryWidget /> },
    { id: "W34", page: "Teklif detayı", name: "Talebinize uyum dökümü", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'PortfolioMatcher kriterleri (marka, model, yıl, hasar, km, ekspertiz…) uyuyor/uymuyor ve ağırlıkları.', data: 'PortfolioMatcher kriter dökümü (zaten hesaplanıyor)', suggest: 'Teklif detayı · Talebe uyum bölümü', usedIn: [], preview: () => <MatchBreakdownWidget /> },
    { id: "W35", page: "Teklif detayı", name: "Satıcı kartı", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Satıcının adı, türü, şehri, üyelik süresi, güven puanı, satış sayısı, yanıt süresi; Satıcıyı ara.', data: 'offer.user (+ satış/yanıt istatistikleri sunucuda)', suggest: 'Teklif detayı · sağ sütun', usedIn: [], preview: () => <SellerCardWidget /> },
    { id: "W36", page: "Teklif detayı", name: "Ekspertiz yaptırın", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Vasıta teklifinde opsiyon süresince bağımsız ekspertiz çağrısı → /ekspertiz-hizmetleri.', data: 'Sabit içerik', suggest: 'Teklif detayı · opsiyondaki vasıta teklifi', usedIn: ["Teklif detayı · vasıta opsiyonunda"], preview: () => <ExpertiseCtaWidget /> },
    { id: "W37", page: "Teklif detayı", name: "Kredi seçenekleri", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Teklif bütçeyi aşınca alıcıya kredi yönlendirmesi (kredi paneli fikri). Satıcı görmez.', data: 'Teklif tutarı ile bütçe farkı (sunucuda yüzde); banka/ortak henüz yok', suggest: 'Teklif detayı · bütçeyi aşan teklifte, alıcıya', usedIn: [], preview: () => <LoanOfferWidget /> },
    { id: "W38", page: "Panelim", name: "Tekliflerim", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Verdiğim teklifler aşamalara göre: bekliyor, değerlendiriliyor, opsiyonda, satış tamamlandı.', data: 'GET /agent/offers (durumlara göre sayım)', suggest: 'Panelim · uzman görünümü', usedIn: ["Panelim · sol sütun (uzman)"], preview: () => <MyOffersFunnelWidget /> },
    { id: "W39", page: "Panelim", name: "Kazanma oranı", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Son 90 günde satışla sonuçlanan teklif oranı ve kategori bazında dağılım.', data: 'Teklif durumları (sunucuda hesap gerekir)', suggest: 'Panelim · uzman; Profil', usedIn: ["Panelim · sol sütun (uzman, ≥3 sonuçlanmış teklif)"], preview: () => <WinRateWidget /> },
    { id: "W40", page: "Panelim", name: "Başlarken", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Yeni kullanıcıya adım listesi: ilk talep, radar, profil; ilerleme çubuğu.', data: 'Kullanıcının talep/radar/profil durumu', suggest: 'Panelim · ilk girişte; anasayfa sol (yeni üye)', usedIn: ["Panelim · sol sütun (yeni alıcı)"], preview: () => <OnboardingChecklistWidget /> },
    { id: "W41", page: "Panelim", name: "Favori teklifler", audience: "buyer", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Alıcının favorilediği teklifler (satıcı ve hangi talep). Fiyat yok.', data: 'offers.is_favorited', suggest: 'Panelim · alıcı', usedIn: [], preview: () => <FavoriteOffersWidget /> },
    { id: "W42", page: "Genel", name: "Son baktıklarınız", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Son incelenen talepler (tarayıcıda tutulur, sunucuya gitmez).', data: 'localStorage', suggest: 'Anasayfa sol / Pazaryeri / Talep detayı altı', usedIn: [], preview: () => <RecentlyViewedWidget /> },
    { id: "W43", page: "Radarım", name: "Radarlarım", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Kayıtlı radarlar, açık/kapalı durumu ve yeni eşleşme sayısı; kullanılan / en fazla.', data: 'GET /radars', suggest: 'Panelim; anasayfa sol (radarı olan)', usedIn: ["Panelim · sol sütun"], preview: () => <RadarSummaryWidget /> },
    { id: "W44", page: "Galeri bul", name: "İllere göre uzmanlar", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Onaylı uzmanların illere göre dağılımı; Haritada gör.', data: 'GET /public/dealers-map/summary', suggest: 'Galeri/Emlakçı bul · harita yanı; İl sayfası', usedIn: [], preview: () => <DealersByCityWidget /> },
    { id: "W45", page: "Reklam ver", name: "Reklam alanları", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Sponsorlu yerleşimler (anasayfa yan, liste arası, il sayfaları) ve Teklif isteyin.', data: 'Sabit içerik (AdSlot yerleşimleriyle aynı)', suggest: 'Reklam ver · üst; Footer üstü', usedIn: ["Reklam ver · sol sütun"], preview: () => <AdPlacementsWidget /> },
    { id: "W46", page: "İletişim", name: "Yardım mı lazım?", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Sık sorulan 3 soru ve kopyalanabilir destek e-postası.', data: 'Destek e-postası site ayarlarından (örnekteki adres yer tutucu)', suggest: 'İletişim; Panelim; Teklif detayı', usedIn: ["İletişim · alt"], preview: () => <SupportWidget /> },
    { id: "W47", page: "Güvenli alışveriş", name: "Güvenli alışveriş", audience: "all", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Üç numaralı güvenlik ipucu → /guvenli-eticaret.', data: 'Sabit içerik', suggest: 'Teklif detayı; Talep detayı; Güvenli e-ticaret sayfası', usedIn: ["Talep detayı (sahibi) · Teklif detayı (alıcı)"], preview: () => <SafetyTipsWidget /> },
    { id: "W48", page: "Talep detayı", name: "Benzer talepler", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Benzer açık talepler, teklif sayısı; teklifsizler sarı "İlk teklif".', data: 'GET /demands (mevcut Benzer talepler verisi)', suggest: 'Talep detayı · alt / sağ sütun', usedIn: [], preview: () => <SimilarDemandsWidget /> },
    { id: "W49", page: "Teklif detayı", name: "Hızlı mesajlarım", audience: "agent", width: "narrow", file: "components/widgets/PageWidgets2.jsx",
      desc: 'Uzmanın kayıtlı teklif notu şablonları; tıklayınca kopyalanır.', data: 'GET /quick-messages', suggest: 'Teklif verme penceresi yanı; Panelim', usedIn: ["Panelim · sol sütun (uzman)"], preview: () => <QuickMessagesWidget /> },

    // ── 2026-11-13: liste widget'ları (components/widgets/ListWidgets.jsx). Kendi verisini çeker; henüz sayfaya eklenmedi.
    { id: "W50", page: "Anasayfa", name: "Talep akışı (son talepler)", audience: "all", width: "wide", file: "components/widgets/ListWidgets.jsx",
      desc: "Anasayfadaki talep listesinin widget hali: Tümü / Vasıta / Gayrimenkul sekmesi, arduvaz ikon kutusu, konum · kategori · zaman, teklif sayısı ya da sarı \"İlk teklif\", uzmana Teklif ver. Bütçe yok.",
      data: "GET /demands?category=&per_page= (kendisi çeker)", suggest: "Anasayfa · mevcut talep listesinin yerine; İl sayfası; Panelim (uzman)", usedIn: [], preview: () => <DemandFeedWidget demo /> },
    { id: "W51", page: "Panelim", name: "Taleplerim listesi", audience: "buyer", width: "wide", file: "components/widgets/ListWidgets.jsx",
      desc: "Panelim'deki Taleplerim listesinin widget hali: Aktif / Sonuçlanan / Tümü (sayılı), durum rozeti, kalan gün çubuğu, teklif sayısı, Teklifleri gör, Yeni talep. Bütçe yalnızca sahibine.",
      data: "GET /buyer/demands?per_page=50 (kendisi çeker)", suggest: "Panelim · mevcut Taleplerim listesinin yerine", usedIn: [], preview: () => <MyDemandsListWidget demo /> },

    // ── 2026-11-13: arayüz widget'ları (components/widgets/UiWidgets.jsx). Veri göndermez; sayfaya eklerken bağlanır.
    { id: "W52", page: "Teklif detayı", name: "Opsiyonla / ödeme yap", audience: "buyer", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Teklifi kabul ederken iki yol: 7 gün ücretsiz opsiyon ya da güvenli ödeme; tutar özeti, koşul onayı.', data: 'POST /buyer/offers/{id}/accept (opsiyon); ödeme altyapısı ayrıca', suggest: 'Teklif detayı · İşlemler bölümü', usedIn: [], preview: () => <OptionPayWidget /> },
    { id: "W53", page: "Mesajlar", name: "Mesajlaşma", audience: "all", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Sohbet penceresi: karşı taraf ve teklif bağlamı, balonlar, okundu işareti, hızlı yanıtlar, dosya ekleme düğmesi.', data: 'useMessages / ConversationPanel verisi', suggest: 'Teklif detayı · sağ sütun; Panelim mesajlar', usedIn: [], preview: () => <ChatWidget /> },
    { id: "W54", page: "Abonelik", name: "Abonelik paketleri", audience: "agent", width: "wide", file: "components/widgets/UiWidgets.jsx",
      desc: 'Aylık / yıllık (%20 indirim) geçişli üç paket kartı; önerilen paket arduvaz başlıklı, özellik listesi.', data: 'Paket listesi (abonelik API)', suggest: 'Abonelik sayfası · üst', usedIn: [], preview: () => <PlanCardsWidget /> },
    { id: "W55", page: "Abonelik", name: "Teklif kontörü", audience: "agent", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: "Mevcut bakiye ve 10/25/50/100'lük kontör paketleri, adet başı fiyat, avantajlı rozeti.", data: 'Kontör paketleri + bakiye (entitlement)', suggest: 'Abonelik; Talep detayı (hakkı biten uzmana)', usedIn: [], preview: () => <CreditPacksWidget /> },
    { id: "W56", page: "Abonelik", name: "Kartla abone ol", audience: "agent", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: "Canlı kart önizlemesi (CVC'de çevrilir), numara/AA-YY biçimlendirme, kart markası tanıma, 3D Secure düğmesi. Veri göndermez.", data: 'Canlıda PayTR ödeme sayfası/iframe; bu form yalnızca tasarım', suggest: 'Ödeme (checkout) sayfası', usedIn: [], preview: () => <CardPaymentWidget /> },
    { id: "W57", page: "Form öğeleri", name: "Adım adım çubuğu", audience: "all", width: "wide", file: "components/widgets/UiWidgets.jsx",
      desc: 'Numaralı adımlar, tamamlananlar arduvaz, bulunulan sarı; telefonda "Adım 2/5" + ilerleme çubuğu; Geri / Devam.', data: 'Formun adım listesi', suggest: 'Talep oluşturma; İlan ekleme; Uzman başvurusu', usedIn: [], preview: () => <StepperWidget /> },
    { id: "W58", page: "Form öğeleri", name: "Resim ekleme", audience: "all", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Sürükle-bırak, çoklu seçim, önizleme ızgarası, kapak rozeti, kapak yap / sil, adet sınırı.', data: 'onChange(files) → DynamicUploadController / PortfolioImage', suggest: 'İlan ekleme formu; Profil (logo)', usedIn: [], preview: () => <ImageUploadWidget /> },
    { id: "W59", page: "Form öğeleri", name: "Belge ekleme", audience: "all", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Sürükle-bırak, PDF/JPG/PNG, boyut sınırı uyarısı, yükleme çubuğu, dosya türü rozeti, sil.', data: 'onChange(files) → POST /dynamic-uploads', suggest: 'Uzman başvurusu; İlan formu (ekspertiz raporu); Teklif', usedIn: [], preview: () => <DocumentUploadWidget /> },
    { id: "W60", page: "Form öğeleri", name: "Tarih ve saat", audience: "all", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Türkçe takvim (Pazartesi başlangıçlı, geçmiş günler kapalı) ve saat/dakika seçici; seçimin okunur özeti.', data: 'onChange({ date, time })', suggest: 'Talep formu (teslim tarihi); Randevu', usedIn: [], preview: () => <DateTimeWidget /> },
    { id: "W61", page: "Teklif detayı", name: "Randevu al", audience: "buyer", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'Müsaitlik noktalı takvim, pazar kapalı, dolu saatler çizili; gün + saat seçip onay. (Ekspertiz / ev görme)', data: 'Müsaitlik verisi (henüz yok) · onBook({ date, slot })', suggest: 'Teklif detayı · opsiyondayken; Ekspertiz hizmetleri', usedIn: [], preview: () => <ReservationWidget /> },
    { id: "W62", page: "Form öğeleri", name: "Tarih aralığı", audience: "all", width: "narrow", file: "components/widgets/UiWidgets.jsx",
      desc: 'İki tarih arası seçim: hazır aralıklar (son 7/30 gün, bu ay, gelecek 7 gün), aralık vurgusu, gün sayısı.', data: 'onChange({ from, to })', suggest: 'Panelim süzgeçleri; Kiralık talepte giriş-çıkış', usedIn: [], preview: () => <DateRangeWidget /> },
    { id: "W63", page: "Panelim", name: "Veri tablosu", audience: "all", width: "wide", file: "components/widgets/UiWidgets.jsx",
      desc: 'Arama, durum süzgeci, sütuna göre sıralama, satır seçimi + toplu dışa aktar, sayfalama, yatay kaydırma.', data: 'rows prop (her listeye bağlanabilir)', suggest: 'Panelim (talepler / teklifler); Portföy', usedIn: [], preview: () => <DataTableWidget /> },

    // ── 2026-11-13: anasayfa ortasındaki "Tüm Talepler" bölümü (ListWidgets.jsx). Kendi verisini çeker.
    { id: "W64", page: "Anasayfa", name: "Tüm Talepler bölümü (kategori sekmeli)", audience: "all", width: "wide", file: "components/widgets/ListWidgets.jsx",
      desc: "Anasayfa ortasındaki bölümün birebir hali: kök kategori sekmeleri (ikonlu) + Tüm Talepler bağlantısı + gerçek talep satırları (Teklif ver / İncele, kalan süre) + liste arası sponsorlu alan + boş durumlar. Bütçe yok.",
      data: "GET /categories + GET /demands?category=&per_page= (kendisi çeker)", suggest: "İl sayfası; Panelim (uzman); Vitrin altı",
      usedIn: ["Anasayfa · orta (aynı bölüm HomePage içinde; il/ilçe süzgeci ve harita bağlantısıyla)"], preview: () => <AllDemandsWidget demo /> },

    // ── 2026-11-13: W01 + W02 birleşik (components/widgets/IntentCategoryCard.jsx). Henüz anasayfada değil.
    { id: "W65", page: "Anasayfa", name: "Al / Sat + kategori menüsü (birleşik)", audience: "all", width: "narrow", file: "components/widgets/IntentCategoryCard.jsx",
      desc: "W01 ve W02 tek kartta: arduvaz bant ve kayan Almak/Satmak sekmesi; altında kategori ağacı (önce tür, sonra işlem: Daire → Satılık / Kiralık, Otomobil → Sıfır / 2. El / Kiralık). Almak: kategoriye tıklamak talep formunu açar (alt kategorili satır açılır). Satmak: Tüm Alış Talepleri (talep sayısı, satır listeyi süzer, sarı + ilan verir).",
      data: "GET /categories (demand_count, listing_count) · Satmak'ta onSelect ile listeyi süzer, Almak'ta /demands/create/<slug>", suggest: "Anasayfa · sol sütun (W01 + W02 yerine)", usedIn: ["Anasayfa · sol sütun (yalnızca uzman hesabına, satış hali)"], preview: () => <IntentCategoryCard /> },

    // ── 2026-11-13: kutu kutu kategori seçimi (components/widgets/CategoryTilesWidget.jsx).
    { id: "W66", page: "Talep oluştur", name: "Kutu kutu kategori seçimi", audience: "all", width: "wide", file: "components/widgets/CategoryTilesWidget.jsx",
      desc: "Kategoriler kutu kutu: üstte sarı şerit, arduvaz daire içinde sarı ikon. Kutuya tıklayınca alt kategoriler kutu olarak gelir (konum yolu, Geri); en alt kategori formu açar; Vasıta'da Sıfır / 2. El / Kiralık ara adımı. Altta \"veya\" + kelimeyle kategori arama.",
      data: "GET /categories · mode=buy → /demands/create/<slug>, mode=sell → /portfolio/<slug>/add", suggest: "Talep oluştur (/talep-olustur) ve İlan ver (/ilan-ver) seçim sayfaları; anasayfa harita altı", usedIn: [], preview: () => <CategoryTilesWidget /> },

    // ── 2026-11-16: yarım kalan talep taslağı (components/widgets/DraftResumeWidget.jsx).
    { id: "W67", page: "Talep oluştur", name: "Yarım kalan talebiniz", audience: "buyer", width: "narrow", file: "components/widgets/DraftResumeWidget.jsx",
      desc: "Tarayıcıdaki taslağı talep kartı gibi önizler: kategori ikonu, başlık, doldurulan bilgilerden etiketler, bütçe (yalnızca sahibine), doluluk çubuğu, kalınan adım, kayıt zamanı; Kaldığım yerden devam et / Yeni başla.",
      data: "lib/demandDraft.js (localStorage, 7 gün) + kategori form_schema", suggest: "Talep formu · sağ panel üstü; Panelim; anasayfa sol (taslağı olan)",
      usedIn: ["Talep formu · sağ panel üstü (dar ekranda formun üstü)"], preview: () => <DraftResumeWidget demo /> },

    // ── 2026-11-16: anasayfa dikkat kartları (components/widgets/AttentionWidgets.jsx). Tek seferde yalnızca biri.
    { id: "W68", page: "Anasayfa", name: "Opsiyon hatırlatma", audience: "buyer", width: "wide", file: "components/widgets/AttentionWidgets.jsx",
      desc: "Kabul edilen teklifin 7 günlük opsiyonu: kalan süre (dakikada bir güncellenir), satıcı ve talep, süre çubuğu, Satışı onayla ya da vazgeç. 48 saatten az kaldıysa günde bir kez sayfa bulanıklaşıp kart öne çıkar.",
      data: "GET /buyer/attention → option", suggest: "Anasayfa sol üst; Panelim üst", usedIn: ["Anasayfa · sol sütun üstü (telefonda en üst)"],
      preview: () => <Attention><OptionReminderWidget /></Attention> },
    { id: "W69", page: "Anasayfa", name: "Yeni teklifler", audience: "buyer", width: "wide", file: "components/widgets/AttentionWidgets.jsx",
      desc: "Son bakıştan beri taleplere gelen yeni teklif sayısı, talep bazında etiketler, Teklifleri gör. Yanıp söner; tıklayınca/kapatınca \"görüldü\" sayılır. Opsiyon kartı varsa gösterilmez.",
      data: "GET /buyer/attention?since= → new_offers (son bakış localStorage)", suggest: "Anasayfa sol üst; Panelim üst", usedIn: ["Anasayfa · sol sütun üstü (telefonda en üst)"],
      preview: () => <Attention><NewOffersWidget /></Attention> },

    // ── 2026-11-16: TKGM ada/parsel sorgusu (components/widgets/ParcelLookupWidget.jsx).
    { id: "W70", page: "Portföy", name: "Tapu bilgisiyle getir", audience: "agent", width: "wide", file: "components/widgets/ParcelLookupWidget.jsx",
      desc: "İl / ilçe / mahalle + ada + parsel ya da haritada parsele tıklama ile TKGM'den nitelik, alan (m²), pafta, mevkii ve parsel sınırı; devredilmiş parselde yeni parseller. Bilgileri ilana aktar: konum + uyan alanlar dolar. Ada/parsel ilanda herkese gösterilmez.",
      data: "GET /tkgm/iller · /ilceler/{il} · /mahalleler/{ilce} · /parsel · /parsel-nokta (TkgmController, giriş + istek sınırı, önbellek)", suggest: "Emlak ilan formu (üstte)",
      usedIn: ["Emlak ilan formu · alanların üstü (sihirbazda ilk adım)"], preview: () => <ParcelLookupWidget demo /> },

    // ── 2026-11-17: W70'in yan sütun (sol / sağ, ~300px) hali.
    { id: "W71", page: "Portföy", name: "Tapu bilgisiyle getir · yan sütun", audience: "agent", width: "narrow", file: "components/widgets/ParcelLookupWidget.jsx",
      desc: "W70'in sol/sağ sütun yerleşimi: il / ilçe / mahalle alt alta, ada + parsel yan yana, Getir tam genişlik; Harita/Uydu geçişli daha kısa harita (200px, haritadan seçerken 280px); sonuç iki sütun.",
      data: "W70 ile aynı (TkgmController) · <ParcelLookupWidget side />", suggest: "Emlak ilan formu sol ya da sağ sütun; Portföy sayfası yan sütun", usedIn: [], preview: () => <ParcelLookupWidget demo side /> },

    // ── 2026-11-17: yeni ziyaretçi için tek satırlık "nasıl çalışır" (components/widgets/HowItWorksStrip.jsx).
    { id: "W72", page: "Anasayfa", name: "Nasıl çalışır şeridi", audience: "all", width: "wide", file: "components/widgets/HowItWorksStrip.jsx",
      desc: "Solda kalıcı tek cümle (sitenin fikri) + Ücretsiz, ortada 3 adım (opsiyon için açıklama ipucu), sağda tek ana düğme. Alıcı/ziyaretçi ve uzman için ayrı metin; × ile kapatılır.",
      data: "Sabit içerik", suggest: "Anasayfa harita altı", usedIn: ["Anasayfa · harita ile talep listesi arası"], preview: () => <HowItWorksStrip dismissible={false} /> },

    // ── 2026-11-17: il sayfası Aktif / Sonuçlanan (components/widgets/StatusSwitchWidget.jsx).
    { id: "W73", page: "İl sayfası", name: "Aktif / Sonuçlanan seçimi", audience: "all", width: "narrow", file: "components/widgets/StatusSwitchWidget.jsx",
      desc: "İki seçim kutusu: ikon, büyük sayı, ad ve alt yazı (aktif: bugün eklenen; sonuçlanan: son 6 ay); seçili kutu arduvaz + sarı sayı. Altında aktif/sonuçlanan oran çubuğu ve sonuçlanma yüzdesi.",
      data: "GET /demands/stats/city → active, closed, today_added", suggest: "İl sayfası / Pazaryeri sol sütun", usedIn: ["İl sayfası · sol sütun kategori kartının üstü (telefonda liste üstü)"], preview: () => <W73Preview /> },

    // ── 2026-11-17: W65'in yalnızca "Almak istiyorum" hali (IntentCategoryCard buyOnly).
    { id: "W74", page: "Anasayfa", name: "Almak istiyorum (talep oluşturma)", audience: "all", width: "narrow", file: "components/widgets/IntentCategoryCard.jsx",
      desc: "Sekmesiz tek kart: arduvaz bant, sarı \"Almak istiyorum\" etiketi, kategori ağacı (önce tür, sonra işlem: Daire → Satılık / Kiralık, Otomobil → Sıfır / 2. El / Kiralık); alt kategoriler açılır, en alt kategori talep formunu açar. Ücretsiz talep oluştur düğmesi.",
      data: "GET /categories · <IntentCategoryCard buyOnly />", suggest: "Anasayfa sol sütun", usedIn: ["Anasayfa · sol sütun (telefonda harita üstü)"], preview: () => <IntentCategoryCard buyOnly /> },
]
