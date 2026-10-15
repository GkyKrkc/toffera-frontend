// ─────────────────────────────────────────────────────────────
// PersonFields.jsx — ad soyad / telefon / e-posta alanları ve kuralları
//
// Kayıt panelindeki (AuthPage.jsx) telefon alanı ve kuralları buradan
// geliyor; 2026-10-07, Gökay: "reklam başvurusu formundaki input validation
// özellikleri register panelindekiler ile aynı özellikte olsun" — reklam
// formu (AdvertisePage) da aynı bileşenleri kullanıyor, kurallar tek yerde.
//
// Telefon: başındaki 0 yazılmadan 10 hane, 5 ile başlar (sunucuya "0" +
// 10 hane gider, backend /^[0-9]{10,11}$/). Ad soyad: kelime başları büyük —
// Türkçe yerel ayarla ("ilker" → "İlker"; eskiden "Ilker" oluyordu).
// ─────────────────────────────────────────────────────────────
import { Phone, CheckCircle, AlertCircle } from "lucide-react"

export function validatePhone(val) {
    if (!val) return "Telefon numarası zorunludur."
    if (!val.startsWith("5")) return "Telefon numarası 5 ile başlamalıdır."
    if (val.length !== 10) return "Telefon numarası 10 haneli olmalıdır."
    return null
}

// Kayıtlı/yapıştırılan numarayı (0532..., +90 532..., 532...) 10 haneye indirger.
export function toPhoneDigits(raw) {
    const d = String(raw || "").replace(/\D/g, "")
    return d.length >= 10 ? d.slice(-10) : d.replace(/^0+/, "")
}

export function formatPersonName(value) {
    return value
        .split(" ")
        .map(w => w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1).toLocaleLowerCase("tr-TR"))
        .join(" ")
}

export function validatePersonName(val) {
    const v = (val || "").trim()
    if (!v) return "Ad Soyad zorunludur."
    if (v.length < 2) return "Ad Soyad en az 2 karakter olmalıdır."
    if (!/^[\p{L}\s.'-]+$/u.test(v)) return "Ad Soyad sadece harf içermelidir."
    return null
}

export function validateEmail(val, { required = false } = {}) {
    const v = (val || "").trim()
    if (!v) return required ? "E-posta adresi zorunludur." : null
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Geçerli bir e-posta adresi yazın (örn: ornek@mail.com)."
    return null
}

export function PhoneInput({ value, onChange, error, id, label = "Telefon Numarası", required = false }) {
    const handleChange = (e) => {
        const digits = e.target.value.replace(/\D/g, "")
        if (digits.startsWith("0")) return
        if (digits.length <= 10) onChange(digits)
    }

    const isValid  = value.length === 10 && value.startsWith("5")
    const showHint = value.length > 0 && !isValid

    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-[12px] font-medium text-gray-700">{label}{required && <span className="text-red-500"> *</span>}</label>
            <div className="relative flex items-center">
                <div className="absolute left-3 flex items-center gap-1.5 pointer-events-none">
                    <Phone size={13} className="text-gray-400" />
                    <span className="text-xs font-bold text-gray-500 border-r border-gray-200 pr-2 mr-1">0</span>
                </div>
                <input
                    id={id}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="5XX XXX XX XX"
                    value={value}
                    onChange={handleChange}
                    aria-invalid={!!error}
                    className={`w-full pl-16 pr-10 min-h-[44px] py-2 bg-white border text-[14px] text-gray-900 placeholder:text-gray-400 rounded-lg outline-none transition-colors focus:ring-2 ${
                        error ? "border-red-400 focus:ring-red-200 focus:border-red-500" :
                            isValid ? "border-emerald-400 focus:ring-emerald-200" :
                                "border-gray-300 hover:border-gray-400 focus:ring-purple-200 focus:border-purple-500"
                    }`}
                />
                {isValid && <CheckCircle size={14} className="absolute right-3 text-emerald-500 pointer-events-none" />}
            </div>

            {error ? (
                <p className="text-[12px] font-medium text-red-600 flex items-center gap-1"><AlertCircle size={11} /> {error}</p>
            ) : showHint ? (
                <p className="text-[12px] font-medium text-amber-700 flex items-center gap-1">
                    <AlertCircle size={11} />
                    {!value.startsWith("5") ? "Telefon numarası 5 ile başlamalıdır" : "Telefon numarası 10 haneli olmalıdır"}
                </p>
            ) : (
                <p className="text-[12px] text-gray-500">Başındaki 0'ı yazmadan girin (örn: 532 123 45 67)</p>
            )}
        </div>
    )
}
