// ─────────────────────────────────────────────────────────────
// CategoryIcon.jsx
// 2026-09-29, Gökay: "bu alanda kullanılan ikonlar yerine kategori
// menüsündeki ikon paketini kullan" — Anasayfa sol kategori menüsünün
// (CategoryAccordionSidebar.jsx) ikon dili tek yerde: Emlak/Gayrimenkul →
// lucide `Home`, Vasıta → Font Awesome `fa-solid fa-car` (bkz. o dosyanın
// Revizyon 12 notu). Menüde karşılığı olmayan diğer kök kategoriler
// (Elektronik vb.) admin'de seçilen ikona (fieldIconComponent) düşer.
//
// Renk VERMEZ — rengi çağıran yer `className` ile (text-*) belirler; hem
// lucide SVG'si (currentColor) hem FA glyph'i aynı class'a uyar.
//
// Slug NOT: canlıda Emlak'ın slug'ı "emlak", eski seed/test verisinde
// "gayrimenkul" — ikisi de Emlak sayılır (bkz. isRealEstateSlug).
// ─────────────────────────────────────────────────────────────
import { Suspense } from "react"
import { Home } from "lucide-react"
import CarIcon from "@/components/ui/CarIcon.jsx"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"

export const isRealEstateSlug = (slug) => slug === "emlak" || slug === "gayrimenkul"
export const isVehicleSlug = (slug) => slug === "vasita"

// fallback: slug menüde yoksa ve admin ikonu da yoksa gösterilecek lucide
// bileşeni (ör. talep satırında alt kategori geldiğinde) — verilmezse hiçbir
// şey çizilmez.
export default function CategoryIcon({ slug, icon, size = 16, className = "", fallback: FallbackIcon = null }) {
    if (isVehicleSlug(slug)) {
        return <CarIcon size={size} className={className} />
    }
    if (isRealEstateSlug(slug)) {
        return <Home size={size} strokeWidth={2.25} className={className} aria-hidden="true" />
    }
    const Fallback = icon ? fieldIconComponent(icon) : null
    if (!Fallback) {
        return FallbackIcon ? <FallbackIcon size={size} strokeWidth={2.25} className={className} aria-hidden="true" /> : null
    }
    return (
        <Suspense fallback={<span style={{ width: size, height: size }} className="inline-block" />}>
            <Fallback size={size} strokeWidth={2.25} className={className} aria-hidden="true" />
        </Suspense>
    )
}
