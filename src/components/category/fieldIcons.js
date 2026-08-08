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
// ÖNEMLİ — geçerlilik kontrolü için lucide'nin KENDİ dynamicIconImports.js
// dosyası DEĞİL, bizim ürettiğimiz düz string listesi (lucideIconNames.js)
// kullanılıyor. dynamicIconImports.js'in gövdesinde 1463 adet import()
// ifadesi var — o modülü sadece IMPORT ETMEK bile (fonksiyonları hiç
// çağırmasak dahi) Vite/Rollup'un her ikon için AYRI bir chunk dosyası
// üretmesine yol açıyordu (denendi: deploy edilecek dosya sayısı 5-6'dan
// 1300+'a çıktı). Bunun yerine TÜM ikonları TEK bir toplu dynamic
// import() ile (icons/index.js) lazy yüklüyoruz — sonuç TEK bir ekstra
// chunk dosyası, sadece kürate 24'ün dışında bir isim GERÇEKTEN
// kullanıldığında (müşteri/uzman tarafında) indiriliyor.
import { lazy } from "react"
import { LUCIDE_ICON_NAMES } from "./lucideIconNames.js"
import {
  Car, Home, Smartphone, User, MapPin, Calendar, Banknote, Percent, Ruler, Gauge, Fuel, Palette,
  Shield, FileText, Tag, Star, Phone, Mail, Clock, Package, Wrench, Layers, Building2, Sofa,
  Laptop, Tablet, Watch, Headphones, Shirt, Baby, Dumbbell, BookOpen, Gamepad2, Camera, Tv,
  Truck, PawPrint, Gem, ShoppingBag, Cpu,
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
}

// "car-front" gibi kebab-case bir ikon adını lucide-react'in PascalCase
// named export'una çevirir (ör. "car-front" -> "CarFront") — lucide-react'in
// kendi icons/index.js'i BİREBİR bu kuralı kullanıyor.
function toPascalCase(kebab) {
  return kebab.split("-").filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join("")
}

// TÜM ikonları içeren tek modül — sadece İLK özel ikon talep edildiğinde
// bir kere indirilir, sonraki tüm özel ikonlar aynı (önbelleğe alınmış)
// promise'i paylaşır.
let allIconsModulePromise = null
function loadAllIcons() {
  if (!allIconsModulePromise) allIconsModulePromise = import("lucide-react/dist/esm/icons/index.js")
  return allIconsModulePromise
}

const dynamicIconCache = {}
export function resolveDynamicIcon(name) {
  if (!name || FIELD_ICONS[name] || !LUCIDE_ICON_NAMES.has(name)) return null
  if (!dynamicIconCache[name]) {
    const pascal = toPascalCase(name)
    dynamicIconCache[name] = lazy(() => loadAllIcons().then(mod => ({ default: mod[pascal] })))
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
