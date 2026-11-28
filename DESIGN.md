# Teklif Meydanı — Tasarım Kuralları

2026-11-09, Gökay: "genel sayfa bütünlüğünü sağla". Kaynak: mevcut anasayfa ve il
sayfası (Gökay'ın beğendiği tasarım). Yeni görünüm icat edilmez; bu kurallar
sitenin zaten en çok kullandığı tercihlerin toplanmış hâlidir.

Yeni sayfa/bileşen yazarken ve eski sayfaya dokunurken bu kurallara uy.
Ortak bileşenler: `src/components/ui/` (Button, Card, PageHeader, EmptyState, field.js).

## Zemin ve kart
- Sayfa zemini `#f1f3f6` (index.css `body`) — sayfa kökünde `bg-*` verme.
- Kart: `<Card>` → beyaz, `rounded-lg`, `shadow-sm`, kenarlık yok. İç boşluk `p-4` (geniş kartta `p-5`).
- Kart içi bölme: `border-t border-gray-100`.
- Header → içerik mesafesi her sayfada aynı: masaüstü 100px, mobil 72px (slogan şeridi dahil). Sayfa kökünde `PAGE_TOP_GAP` (ya da `PageMain`) kullan; elle `py-10`/`pt-*` verme.
- Sayfa genişliği: `max-w-site` (1320px, index.css `--container-site`; header, footer ve tüm sayfalar aynı). `PageMain` bunu kullanır; elle `max-w-[...]` yazma.

## Renk
| Rol | Sınıf |
|---|---|
| Ana (buton, bağlantı, seçili) | `purple-700`, hover `purple-800`; yumuşak zemin `purple-50`, yazı `purple-700` |
| Satıcı tarafı çağrıları | `orange-600`, hover `orange-700`; yumuşak `orange-50` |
| Başarı / onay | `green-600` (yumuşak `green-50`) — "kaydet" butonu yeşil OLMAZ, ana renktir |
| Hata / sil | `red-600` (yumuşak `red-50`) |
| Uyarı | `amber-500` (yumuşak `amber-50`) |
| Metin | başlık `gray-900`, gövde `gray-700`, yardımcı `gray-500`, pasif `gray-400` |
| Kenarlık | form `gray-300`, ayraç `gray-100`/`gray-200` |

Elle hex renk (`#5a189a`, `bg-[#...]`) yazma; marka moru index.css'te `purple-*` olarak tanımlı.

## Yazı
Altı basamak — arada değer (12.5px, 15px…) kullanma:

| Sınıf | Boyut | Kullanım |
|---|---|---|
| `text-label` | 11px | rozet, etiket, sayaç |
| `text-meta` | 12px | yardımcı bilgi, tarih, ipucu |
| `text-body` | 13px | gövde metni, liste satırı, form alanı |
| `text-emph` | 14px | vurgulu gövde, buton yazısı |
| `text-title` | 17px | kart / bölüm başlığı |
| `text-page` | 22px | sayfa başlığı (`<PageHeader>`) |

Küçük başlıklar BÜYÜK HARF ve aralıklı (`uppercase tracking-*`) yazılmaz — normal yazım, `font-semibold` (2026-11-09, Gökay: footer B). İstisna: logo alt yazısı, avatar baş harfleri.

Kalınlık: `font-normal` / `font-medium` / `font-semibold` / `font-bold`. `extrabold`/`black` sadece logo, slogan, reklam ve vitrin başlıkları gibi pazarlama alanlarında.

## Köşe
İki basamak; içteki öğe dıştakinden daha az yuvarlak olur (il sayfası örneği):
- Kart, panel, modal, büyük buton (h-10 ve üstü): `rounded-lg`.
- Kart içindeki küçük kontroller (h-8/h-9 buton, select, sayfalama, ikon kutusu), liste satırı (DemandRow — Gökay'ın seçimi), uyarı şeridi: `rounded-md`.
- Segmentli seçicinin iç sekmeleri, iskelet çubukları: `rounded`.
- Rozet, chip, avatar, sayaç, yuvarlak ikon butonu: `rounded-full`.
- `rounded-xl` / `rounded-2xl` / `rounded-3xl` kullanılmaz (pazarlama görselleri hariç); dokunulan sayfada `rounded-lg`'ye çevir.

## Buton — `<Button variant size>`
- Boy: `sm` 32px · `md` 40px (varsayılan) · `lg` 48px. Kart içi küçük kontroller 36px (`h-9`, `rounded-md`).
- Tür: `primary` (ana mor) · `secondary` (beyaz, gri kenarlık) · `soft` (açık mor) · `ghost` (zeminsiz) · `seller` (turuncu) · `danger` (kırmızı) · `link`.
- Bir ekranda tek `primary` (ana işlem); diğerleri `secondary`/`ghost`.
- Bağlantı olarak buton: `<Link className={buttonVariants({ variant, size })}>`.

## Form alanı — `field.js`
- `inputClass`: 40px yükseklik (sayfa formları), `rounded-lg`; filtre/araç çubuğundaki alanlar `h-9 rounded-md`, `border-gray-300`, odakta mor halka. Input, select, textarea aynı.
- `labelClass`: `text-meta font-medium text-gray-700 mb-1`.
- Hata metni: `text-meta text-red-600 mt-1`.

## Sayfa başlığı — `<PageHeader title description actions breadcrumb>`
Her iç sayfada aynı blok: (breadcrumb) → başlık `text-page font-bold` → açıklama `text-body text-gray-500` → sağda işlem butonları.

## Boş durum — `<EmptyState icon title description action>`
Kart içinde ortalı: gri ikon kutusu, `text-emph font-semibold` başlık, `text-body text-gray-500` açıklama, tek buton.

## Boşluk
- Bölümler arası `gap-4` / `space-y-4` (sıkı yerde `gap-3`). Grid aralığı `gap-4` ya da `gap-6`.
- Mobil kenar boşluğu `px-4` (PageMain hallediyor).

## Sayfa şeridi — `<PageStrip onBack backLabel title subtitle>{eylemler}</PageStrip>` (layout/PageStrip.jsx)
İçerik sayfalarının en üstündeki gri çizgili panel (zemin `.tm-stripes`, `bg-gray-200`, en az 60px). Solda beyaz
"Geri dön" düğmesi (+ isteğe bağlı başlık/alt satır), sağda sayfaya özel eylemler (`stripButtonClass` beyaz düğmeler,
bağlantılar). Talep, teklif detayı, vitrin ve il sayfası bunu kullanır; yeni içerik sayfası açılınca da kullanılır.
Altındaki düzen talep sayfasıyla aynı: dar yan sütun solda (`lg:col-span-3 lg:order-first`, yapışkan), içerik sağda
(`lg:col-span-9`), kart başlıklarında ikon koyu kutuda (`WidgetShell` / aynı stil).

## Üst panel — `<TopPanel title badge description actions>` (layout/TopPanel.jsx)
İl sayfası ve hesap menüsündeki tüm sayfaların en üst satırı: gri `bg-gray-200` + `tm-stripes` (ince beyaz çapraz çizgi, index.css), masaüstünde 60px, alttaki 3/6/3 sütunlarla hizalı. Sol: başlık (önünde rozet/ikon), orta: açıklama ya da arama kutusu, sağ: düğmeler. Hesap sayfaları `PanelHeader` üzerinden kullanır (doğrulanmış hesap = yeşil ShieldCheck rozeti, "Portföyüm" düğmesinde ilan sayısı). "Haritada görüntüle" gibi 60px gri butonlar da `tm-stripes` alır.

## İstatistik — `<StatRing value percent label desc color>` (ui/StatRing.jsx)
Düz sayı kutusu yerine dairesel halka (anasayfa harita panelindeki gibi): halka dolar, sayı sayarak artar.
