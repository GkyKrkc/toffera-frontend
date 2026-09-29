// ─────────────────────────────────────────────────────────────
// CarIcon.jsx
// 2026-09-29, performans denetimi: sitede Font Awesome'dan SADECE "fa-solid
// fa-car" kullanılıyordu, ama bunun için main.jsx'te paketin TAMAMI
// (all.min.css ≈ 90 KB — ana CSS'in yarısı — + fa-solid-900.woff2 ≈ 120 KB)
// her sayfada yükleniyordu. Aynı glyph burada satır içi SVG — görünüm
// birebir aynı, paket kaldırıldı.
//
// Boyut ve renk eski <i className="fa-solid fa-car text-[14px] text-..."> ile
// AYNI şekilde verilir: yükseklik 1em (font-size'ı takip eder), renk
// currentColor (text-* class'ını takip eder). Sayısal `size` verilirse
// px olarak uygulanır.
//
// İkon: Font Awesome Free 7.3.1 "car" (solid) by @fontawesome —
// https://fontawesome.com — License: https://fontawesome.com/license/free
// (Icons: CC BY 4.0).
// ─────────────────────────────────────────────────────────────
export default function CarIcon({ className = "", size, style, ...rest }) {
    return (
        <svg
            viewBox="0 0 512 512"
            aria-hidden="true"
            focusable="false"
            className={`inline-block shrink-0 ${className}`}
            style={{ width: size ?? "1em", height: size ?? "1em", verticalAlign: "-0.125em", ...style }}
            {...rest}
        >
            <path
                fill="currentColor"
                d="M135.2 117.4l-26.1 74.6 293.8 0-26.1-74.6C372.3 104.6 360.2 96 346.6 96L165.4 96c-13.6 0-25.7 8.6-30.2 21.4zM39.6 196.8L74.8 96.3C88.3 57.8 124.6 32 165.4 32l181.2 0c40.8 0 77.1 25.8 90.6 64.3l35.2 100.5c23.2 9.6 39.6 32.5 39.6 59.2l0 192c0 17.7-14.3 32-32 32l-32 0c-17.7 0-32-14.3-32-32l0-32-320 0 0 32c0 17.7-14.3 32-32 32l-32 0c-17.7 0-32-14.3-32-32L0 256c0-26.7 16.4-49.6 39.6-59.2zM128 304a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zm288 32a32 32 0 1 0 0-64 32 32 0 1 0 0 64z"
            />
        </svg>
    )
}
