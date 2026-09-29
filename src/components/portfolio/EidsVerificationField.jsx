import { useState } from "react"
import { ShieldCheck, ShieldAlert, Loader2, CheckCircle2 } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"

// ─────────────────────────────────────────────────────────────
// EidsVerificationField.jsx
// 2026-08-19 (Gökay'ın kararı) — Ticaret Bakanlığı'nın Elektronik İlan
// Doğrulama Sistemi (EİDS) yönetmeliği gereği taşıt/taşınmaz ilanları,
// ilan verenin mülk/araç sahibinden aldığı yetki e-Devlet üzerinden
// doğrulanmadan yayınlanamıyor (entegrasyon sorumluluğu platformda —
// bkz. sohbet notu). Bu bileşen VehicleFormPage.jsx ve
// RealEstateFormPage.jsx'in "Fiyat & Yayın" adımında kullanılıyor:
// kullanıcı sahiplerinden aldığı EİDS yetki kodunu girer, "Doğrula"ya
// basar, POST /eids/verify'a gider (bkz. backend EidsController).
//
// ÖNEMLİ: Bu doğrulama sadece ÖN İZLEME — asıl kayıt PortfolioController::
// store()'da SUNUCU TARAFINDA yeniden doğrulanıyor, buradaki "verified"
// state'i sadece kullanıcıya anlık geri bildirim + submit butonunu
// aktifleştirmek için.
//
// Props:
//   type            "vasita" | "gayrimenkul"
//   code, onCodeChange     kontrollü kod input'u
//   verified, onVerifiedChange   doğrulama sonucu (parent handleSubmit'te
//                                submit'i buna göre kilitler)
// ─────────────────────────────────────────────────────────────

export default function EidsVerificationField({ type, code, onCodeChange, verified, onVerifiedChange }) {
    const toast = useToast()
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState(null)

    const handleVerify = async () => {
        if (!code || code.trim().length < 3) {
            toast({ message: "Lütfen EİDS yetki kodunu girin.", type: "error" })
            return
        }
        setLoading(true)
        setMessage(null)
        try {
            const res = await api.post("/eids/verify", { type, code: code.trim() })
            onVerifiedChange(!!res.data.verified)
            setMessage(res.data.message || (res.data.verified ? "Doğrulandı." : "Doğrulanamadı."))
            if (!res.data.verified) {
                toast({ message: res.data.message || "Doğrulanamadı.", type: "error" })
            }
        } catch (err) {
            onVerifiedChange(false)
            const msg = err.response?.data?.errors?.code?.[0] || err.response?.data?.message || "Doğrulama sırasında hata oluştu."
            setMessage(msg)
            toast({ message: msg, type: "error" })
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className={`border rounded-sm p-3.5 transition-all ${
            verified ? "border-emerald-300 bg-emerald-50/50" : "border-amber-300 bg-amber-50/50"
        }`}>
            <div className="flex items-start gap-2 mb-2.5">
                {verified
                    ? <ShieldCheck size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                    : <ShieldAlert size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />}
                <div>
                    <p className="text-[11px] font-bold text-gray-800">EİDS Yetki Doğrulama <span className="text-red-500">*</span></p>
                    <p className="text-[10px] text-gray-500 font-medium leading-relaxed mt-0.5">
                        Ticaret Bakanlığı yönetmeliği gereği zorunlu — araç/taşınmaz sahibinden e-Devlet üzerinden aldığınız yetki kodunu girin.
                    </p>
                </div>
            </div>

            <div className="flex gap-2">
                <input type="text" value={code}
                       onChange={e => { onCodeChange(e.target.value); if (verified) onVerifiedChange(false) }}
                       placeholder="EİDS yetki kodu"
                       disabled={verified}
                       className={`flex-1 px-3 py-2 border text-xs font-medium text-gray-700 rounded outline-none transition-all ${
                           verified ? "bg-emerald-100/50 border-emerald-200 text-emerald-800" : "bg-white border-gray-200 hover:border-gray-300 focus:border-purple-400"
                       }`} />
                {verified ? (
                    <button type="button" onClick={() => { onVerifiedChange(false); setMessage(null) }}
                            className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white rounded text-[10px] font-bold uppercase tracking-wider">
                        <CheckCircle2 size={13} /> Doğrulandı
                    </button>
                ) : (
                    <button type="button" onClick={handleVerify} disabled={loading}
                            className="flex-shrink-0 flex items-center gap-1.5 px-3.5 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white rounded text-[10px] font-bold uppercase tracking-wider transition-all">
                        {loading ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />} Doğrula
                    </button>
                )}
            </div>

            {message && !verified && (
                <p className="text-[10px] font-bold text-red-600 mt-2">{message}</p>
            )}
        </div>
    )
}
