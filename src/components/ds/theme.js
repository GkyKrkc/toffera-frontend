// ─────────────────────────────────────────────────────────────
// Tasarım sistemi (ds) — temalar (2026-10-17, Gökay: "tek tip tasarım,
// kurumsal renkler ve fontlar; en iyi tasarımla çıkmak istiyorum").
//
// Her tema aynı CSS değişken setini (--tm-*) tanımlar; bileşenler sadece bu
// değişkenleri kullanır (ör. bg-(--tm-primary)). Tema değişince tüm bileşenler
// birlikte değişir — siteye taşırken tek bir tema seçilecek.
// Önizleme: /tasarim (stil rehberi) ve /tasarim/anasayfa (anasayfa demosu).
// ─────────────────────────────────────────────────────────────

export const THEMES = {
    mor: {
        name: "A · Kurumsal Mor",
        note: "Mevcut marka rengi (koyu menekşe) + sarı vurgu, Inter yazı tipi. En az değişiklik, en çok tutarlılık.",
        font: "Inter",
        vars: {
            "--tm-primary": "#5b21b6", "--tm-primary-hover": "#4c1d95", "--tm-primary-soft": "#f3efff", "--tm-primary-ring": "#c4b5fd",
            "--tm-primary-ink": "#3b1a7a",
            "--tm-accent": "#facc15", "--tm-accent-ink": "#422006", "--tm-accent-soft": "#fef9c3",
            "--tm-header": "linear-gradient(90deg,#1e1b4b 0%,#3b0764 55%,#5b21b6 100%)",
        },
    },
    lacivert: {
        name: "B · Lacivert & Turuncu",
        note: "Güven veren lacivert + enerjik turuncu (satıcı çağrıları zaten turuncu). Plus Jakarta Sans, daha yuvarlak hatlar.",
        font: "Plus Jakarta Sans",
        vars: {
            "--tm-primary": "#1d3a8a", "--tm-primary-hover": "#172f70", "--tm-primary-soft": "#eef3ff", "--tm-primary-ring": "#a5b8f0",
            "--tm-primary-ink": "#122457",
            "--tm-accent": "#f97316", "--tm-accent-ink": "#ffffff", "--tm-accent-soft": "#fff1e6",
            "--tm-header": "linear-gradient(90deg,#0b1a3f 0%,#122d6b 60%,#1d3a8a 100%)",
        },
    },
    modern: {
        name: "C · Modern Menekşe",
        note: "Daha canlı menekşe + koyu nötr zemin başlık, Manrope. Yeni nesil, 'uygulama' hissi.",
        font: "Manrope",
        vars: {
            "--tm-primary": "#6d28d9", "--tm-primary-hover": "#5b21b6", "--tm-primary-soft": "#f4f0ff", "--tm-primary-ring": "#c4b5fd",
            "--tm-primary-ink": "#2e1065",
            "--tm-accent": "#14b8a6", "--tm-accent-ink": "#ffffff", "--tm-accent-soft": "#e6faf7",
            "--tm-header": "linear-gradient(90deg,#0f0f14 0%,#1c1530 60%,#2e1065 100%)",
        },
    },
}

// Tüm temalarda ortak olan nötr ölçüler (tek gri ailesi, durum renkleri, köşe, gölge).
export const BASE_VARS = {
    "--tm-bg": "#f6f6f9", "--tm-surface": "#ffffff", "--tm-ink": "#16151c", "--tm-ink-2": "#4a4757", "--tm-muted": "#7a7787",
    "--tm-border": "#e5e4ec", "--tm-border-strong": "#cfcdd9", "--tm-subtle": "#f1f0f5",
    "--tm-success": "#15803d", "--tm-success-soft": "#ecfdf3", "--tm-warning": "#b45309", "--tm-warning-soft": "#fffbeb",
    "--tm-danger": "#b91c1c", "--tm-danger-soft": "#fef2f2", "--tm-info": "#1d4ed8", "--tm-info-soft": "#eff6ff",
    "--tm-radius": "10px", "--tm-radius-sm": "8px", "--tm-radius-lg": "14px",
    "--tm-shadow": "0 1px 2px rgba(20,16,40,.06), 0 1px 3px rgba(20,16,40,.05)",
    "--tm-shadow-lg": "0 8px 24px rgba(20,16,40,.10)",
}

export function themeStyle(key) {
    const t = THEMES[key] || THEMES.mor
    return { ...BASE_VARS, ...t.vars, fontFamily: `"${t.font}", ui-sans-serif, system-ui, sans-serif` }
}

export const FONT_HREF = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"

// Yazı ölçeği — 21 farklı özel boyut yerine 8 kademe.
export const TYPE_SCALE = [
    { name: "Display", cls: "text-[36px] leading-[44px] font-bold tracking-tight", px: "36 / 44", use: "Anasayfa ana başlığı" },
    { name: "H1", cls: "text-[28px] leading-[36px] font-bold tracking-tight", px: "28 / 36", use: "Sayfa başlığı" },
    { name: "H2", cls: "text-[22px] leading-[30px] font-semibold", px: "22 / 30", use: "Bölüm başlığı" },
    { name: "H3", cls: "text-[18px] leading-[26px] font-semibold", px: "18 / 26", use: "Kart başlığı" },
    { name: "Gövde (büyük)", cls: "text-[16px] leading-[24px]", px: "16 / 24", use: "Önemli metin, mobil gövde" },
    { name: "Gövde", cls: "text-[14px] leading-[22px]", px: "14 / 22", use: "Varsayılan metin, form" },
    { name: "Küçük", cls: "text-[13px] leading-[20px]", px: "13 / 20", use: "Yardım metni, meta" },
    { name: "Etiket", cls: "text-[12px] leading-[16px] font-medium", px: "12 / 16", use: "Rozet, sütun başlığı" },
]
