// admin/src/components/categories/fieldIcons.js İLE BİREBİR AYNI anahtar→
// ikon-adı eşlemesi olmalı — admin'de seçilen field.icon string'i burada
// çözülüp canlı formda etiketin yanında gösterilir. İki ayrı repo olduğu
// için elle senkron tutuluyor.
//
// Paket: lucide-react (v0.383.0). Admin'deki kürate 24 ikonun dışında
// (admin IconPicker'daki "Özel İkon Adı" alanına serbest bir isim
// yazılmışsa) lucide-react'in TÜM ~1500 ikonuna erişilebiliyor — bkz.
// resolveDynamicIcon.
//
// Geçerlilik kontrolü için lucide'nin kendi dynamicIconImports.js dosyası
// DEĞİL, bizim ürettiğimiz düz string listesi (lucideIconNames.js)
// kullanılıyor — asıl ikon ÇÖZÜMLEMESİ (indirme) için ise AŞAĞIDA
// dynamicIconImports'un KENDİSİ kullanılıyor, bkz. resolveDynamicIcon notu.
//
// NOT (2026-08-14, performans düzeltmesi): Öncesinde burada, kürate 40
// dışındaki İLK ikon istendiğinde lucide-react'in TÜM ~1500 ikonunu TEK bir
// toplu chunk'a (icons/index.js barrel'ı) indiren bir yaklaşım vardı — build
// çıktısında dosya sayısını azaltıyordu ama karşılığında Vitrin/Anasayfa
// gibi en çok ziyaret edilen sayfalarda (kategori ikonları kürate listenin
// dışına taştığı an) tarayıcı gzip ~101KB'lık, 1300+ modüllük bir paketi
// indirip parse etmek zorunda kalıyordu — asıl "sayfalar geç açılıyor"
// şikayetinin büyük kısmı buradan geliyordu.
//
// Bunun yerine kendi elle yazdığımız, ikon adını değişken olarak içeren bir
// dynamic import() (template literal ile) yazmak da denendi ama Vite/Rollup
// bunu node_modules içinde STATİK olarak çözemiyor — derlenmiş çıktıda
// "bare" (çözümlenemeyen, gerçek bir dosyaya karşılık gelmeyen) bir import()
// ifadesi olarak kalıyor, yani üretimde HİÇBİR özel ikon yüklenemezdi (build
// hatasız tamamlanıyor görünse de runtime'da sessizce kırılırdı — build
// çıktısı elle incelenerek fark edildi).
// Doğru çözüm: lucide-react'in KENDİ dynamicIconImports.js'ini (ikon adı ->
// () => import('./icons/{isim}.js') şeklinde ~1463 GERÇEK, literal-string'li
// import() İÇEREN bir eşleme objesi) kullanmak — Vite bunu build zamanında
// düzgün analiz edip HER ikon için gerçek, küçük, ayrı bir chunk üretiyor.
// Bu haritanın kendisi de EKSTRA bir chunk olarak SADECE ilk özel ikon
// istendiğinde indiriliyor (aşağıdaki dinamik import), map'in içindeki
// ~1463 fonksiyon referansı ise sadece GERÇEKTEN çağrılan tekil ikonun
// indirilmesini tetikliyor — diğerleri build çıktısında var ama hiç
// indirilmiyor.
import { lazy } from "react"
import { LUCIDE_ICON_NAMES } from "./lucideIconNames.js"
import {
  Car, Home, Smartphone, User, MapPin, Calendar, Banknote, Percent, Ruler, Gauge, Fuel, Palette,
  Shield, FileText, Tag, Star, Phone, Mail, Clock, Package, Wrench, Layers, Building2, Sofa,
  Laptop, Tablet, Watch, Headphones, Shirt, Baby, Dumbbell, BookOpen, Gamepad2, Camera, Tv,
  Truck, PawPrint, Gem, ShoppingBag, Cpu,
  Bike, Bus, CarFront, Hotel, Key, Palmtree, Store, Trees, Wallet,
} from "lucide-react"

// admin/src/components/categories/fieldIcons.js İLE BİREBİR AYNI — 24'ten
// 40'a çıkarıldı (kategori ikonları form alanı ikonlarından daha geniş bir
// pazaryeri alan setini kapsamalı).
export const FIELD_ICONS = {
  car: Car, home: Home, smartphone: Smartphone, user: User, "map-pin": MapPin, calendar: Calendar,
  banknote: Banknote, percent: Percent, ruler: Ruler, gauge: Gauge, fuel: Fuel, palette: Palette,
  shield: Shield, "file-text": FileText, tag: Tag, star: Star, phone: Phone, mail: Mail,
  clock: Clock, package: Package, wrench: Wrench, layers: Layers, building: Building2, sofa: Sofa,
  laptop: Laptop, tablet: Tablet, watch: Watch, headphones: Headphones, shirt: Shirt, baby: Baby,
  dumbbell: Dumbbell, book: BookOpen, gamepad: Gamepad2, camera: Camera, tv: Tv, truck: Truck,
  "paw-print": PawPrint, gem: Gem, "shopping-bag": ShoppingBag, cpu: Cpu,
  // 2026-11-09: mevcut kategorilerin kullandığı ikonlar — anasayfada 43 KB'lık
  // dinamik ikon haritasının hiç indirilmemesi için sabit listede.
  bike: Bike, bus: Bus, "car-front": CarFront, hotel: Hotel, key: Key, palmtree: Palmtree,
  store: Store, trees: Trees, wallet: Wallet, "building-2": Building2,
}

// dynamicIconImports haritasının kendisi de EN İLK özel ikon talep
// edildiğinde bir kere indirilir (küçük bir dosya — sadece isim -> fonksiyon
// referansları, ikonların kendisini İÇERMEZ), sonraki tüm özel ikonlar aynı
// (önbelleğe alınmış) promise'i paylaşır.
let dynamicIconImportsPromise = null
function loadDynamicIconImportsMap() {
  if (!dynamicIconImportsPromise) {
    dynamicIconImportsPromise = import("lucide-react/dynamicIconImports").then(mod => mod.default)
  }
  return dynamicIconImportsPromise
}

const dynamicIconCache = {}
export function resolveDynamicIcon(name) {
  if (!name || FIELD_ICONS[name] || !LUCIDE_ICON_NAMES.has(name)) return null
  if (!dynamicIconCache[name]) {
    // imports[name]() -> SADECE bu tek ikonun kendi küçük dosyasını indirir
    // (bkz. dosya başı notu) — o an tarayıcıya inen ~1300 diğer ikon değil.
    dynamicIconCache[name] = lazy(() => loadDynamicIconImportsMap().then(imports => imports[name]()))
  }
  return dynamicIconCache[name]
}

// Önce kürate FIELD_ICONS'a bakar (anında, ek indirme yok), yoksa
// resolveDynamicIcon ile lucide'nin tam kütüphanesine düşer. Geçersiz/
// yanlış yazılmış bir isim sessizce hiçbir şey göstermez (ikon opsiyonel
// bir süsleme, formu bozmamalı).
export function fieldIconComponent(name) {
  if (!name) return null
  return FIELD_ICONS[name] || resolveDynamicIcon(name)
}
