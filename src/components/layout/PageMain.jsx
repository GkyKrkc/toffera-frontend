// ─────────────────────────────────────────────────────────────
// PageMain.jsx
// Header (bkz. Header.jsx, `sticky top-0`) ile sayfa içeriği arasındaki
// boşluk TEK YERDEN kontrol edilsin diye (2026-09-25, Gökay: "ana sayfada
// harita ile header arasında belirli bir yükseklik var, bu değeri diğer
// tüm sayfalarda da korumak istiyorum, her sayfada ayrı ayrı olmasın").
//
// ÖNCESİ: ~20 sayfa dosyasının HER BİRİ kendi <main className="... py-6
// ...."> satırını BAĞIMSIZ tanımlıyordu. Anasayfadaki header/harita
// boşluğu (bkz. HomePage.jsx geçmişi — "header ana sayfa gövdesi arasında
// 100px'lik boşluk olsun" isteği) büyütüldüğünde diğer sayfalar hep eski
// değerde (py-6/py-8) kaldı — sayfalar arasında tutarsız görünüm.
//
// ARTIK: aşağıdaki tüm sayfalar bu bileşeni kullanıyor. Header-üstü boşluğu
// değiştirmek istersen SADECE PAGE_TOP_GAP sabitini değiştir — hiçbir sayfa
// dosyasına tek tek dokunmana gerek yok.
//
// `as` prop'u: bazı sayfalar semantik olarak <main>, bazıları (ör. bir
// başka bileşenin içinde ikinci kez sarmalanan durumlar) <div> kullanıyordu
// — mevcut davranış korunuyor, sadece padding/genişlik mantığı ortaklaşıyor.
// `maxWidth`/`paddingBottom` prop'ları, sayfaların kendine özgü farklarını
// (ör. CheckoutPage'in dar 900px gövdesi, MarketPage'in py-8 alt boşluğu)
// kaybetmeden tek bileşende toplamak için var.
// ─────────────────────────────────────────────────────────────
// 2026-10-07: 100px boşluk anasayfadaki pankart/slogan alanı için; diğer
// sayfalarda telefon/tabletta boşa yer kaplıyordu — lg altında 24px.
// Anasayfa kendi sabitini kullanıyor (HOME_TOP_GAP, her boyutta 100px).
export const PAGE_TOP_GAP = "pt-6 lg:pt-[100px]"
export const HOME_TOP_GAP = "pt-[100px]"

export default function PageMain({
    as: Tag = "main",
    maxWidth = "max-w-[1200px]",
    paddingBottom = "pb-6",
    className = "",
    children,
    ...rest
}) {
    return (
        <Tag className={`${maxWidth} mx-auto w-full px-4 ${PAGE_TOP_GAP} ${paddingBottom} flex-1 ${className}`} {...rest}>
            {children}
        </Tag>
    )
}
