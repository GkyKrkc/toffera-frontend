import { useState } from "react"
import {
    X, Phone, Mail, Lock, Eye, EyeOff, CheckCircle,
    RefreshCw, AlertCircle, ChevronLeft, ChevronRight, ShieldCheck,
} from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"

// ─────────────────────────────────────────────────────────────
// ForgotPasswordModal.jsx
// 2026-08-19 (Gökay'ın kararı) — "Şifremi Unuttum" linki daha önce hiçbir
// yere bağlı değildi (bkz. AuthPage.jsx eski <a href="#">). İki yoldan
// biri seçilebilir:
//   - TELEFON: tek adım — SMS kodu + yeni şifre birlikte gönderilir,
//     doğrulanır doğrulanmaz şifre HEMEN değişir (backend: /password/
//     send-otp + /password/reset, değişmedi).
//   - E-POSTA: üç adım — e-postaya kod gider, kod+yeni şifre doğrulanır
//     AMA şifre henüz kaydedilmez, güvenlik için kayıtlı telefona bir SMS
//     kodu daha gönderilir, o da girilince şifre gerçekten değişir
//     (backend: /password/email/send-code → verify-code → confirm-sms,
//     bkz. PasswordResetController docblock'u).
// ─────────────────────────────────────────────────────────────

function OtpBoxes({ value, onChange, idPrefix }) {
    const handleChange = (i, val) => {
        if (!/^\d?$/.test(val)) return
        const next = [...value]; next[i] = val; onChange(next)
        if (val && i < 5) document.getElementById(`${idPrefix}-${i + 1}`)?.focus()
    }
    const handleKeyDown = (i, e) => {
        if (e.key === "Backspace" && !value[i] && i > 0)
            document.getElementById(`${idPrefix}-${i - 1}`)?.focus()
    }
    return (
        <div className="flex gap-2 justify-center">
            {value.map((digit, i) => (
                <input key={i} id={`${idPrefix}-${i}`}
                       type="text" inputMode="numeric" maxLength={1} value={digit}
                       onChange={e => handleChange(i, e.target.value)}
                       onKeyDown={e => handleKeyDown(i, e)}
                       className="w-10 h-11 text-center text-lg font-extrabold text-gray-800 bg-gray-50 border border-gray-200 rounded focus:bg-white focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none transition-all"
                />
            ))}
        </div>
    )
}

function PasswordField({ label, value, onChange, show, onToggleShow, error, placeholder }) {
    return (
        <div className="flex flex-col gap-1.5">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</label>
            <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type={show ? "text" : "password"}
                    placeholder={placeholder}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all"
                />
                <button type="button" onClick={onToggleShow}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {show ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
            </div>
            {error && <p className="text-[10px] font-bold text-red-500">{error}</p>}
        </div>
    )
}

export default function ForgotPasswordModal({ onClose }) {
    const toast = useToast()

    // null → yöntem seçimi ekranı, "phone" → tek adım, "email" → üç adım
    const [method, setMethod] = useState(null)
    const [step,   setStep]   = useState(0)
    const [loading, setLoading] = useState(false)
    const [errors,  setErrors]  = useState({})

    // ── Ortak: telefon (yöntem=phone) / e-posta (yöntem=email) girişi ──
    const [phone, setPhone]   = useState("")
    const [email, setEmail]   = useState("")

    // ── Kod + yeni şifre (her iki yöntemde de aynı adımda birlikte) ──
    const [code, setCode] = useState(["", "", "", "", "", ""])
    const [password, setPassword] = useState("")
    const [passwordConfirm, setPasswordConfirm] = useState("")
    const [showPass, setShowPass] = useState(false)
    const [showPassConfirm, setShowPassConfirm] = useState(false)

    // ── Sadece e-posta akışı: adım 3 (telefon SMS onayı) ──
    const [smsCode, setSmsCode] = useState(["", "", "", "", "", ""])
    const [phoneMasked, setPhoneMasked] = useState("")
    const [debugOtp, setDebugOtp] = useState(null)

    const reset = () => {
        setMethod(null); setStep(0); setErrors({})
        setPhone(""); setEmail(""); setCode(["", "", "", "", "", ""])
        setPassword(""); setPasswordConfirm("")
        setSmsCode(["", "", "", "", "", ""]); setPhoneMasked(""); setDebugOtp(null)
    }

    // ── TELEFON — adım 0: kod gönder ──
    const sendPhoneOtp = async () => {
        setErrors({}); setLoading(true)
        try {
            await api.post("/password/send-otp", { phone: "0" + phone })
            setStep(1)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod gönderilemedi.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── TELEFON — adım 1: kod + yeni şifre birlikte, şifre HEMEN değişir ──
    const submitPhoneReset = async () => {
        setErrors({}); setLoading(true)
        try {
            await api.post("/password/reset", {
                phone: "0" + phone,
                otp: code.join(""),
                password,
                password_confirmation: passwordConfirm,
            })
            setStep(2)
        } catch (err) {
            if (err.response?.data?.errors) setErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── E-POSTA — adım 0: e-postaya kod gönder ──
    const sendEmailCode = async () => {
        setErrors({}); setLoading(true)
        try {
            const res = await api.post("/password/email/send-code", { email })
            if (res.data.debug_otp) setCode(String(res.data.debug_otp).padStart(6, "0").split(""))
            setStep(1)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod gönderilemedi.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── E-POSTA — adım 1: kod + yeni şifre doğrula → kayıtlı telefona SMS gider ──
    const submitEmailCode = async () => {
        setErrors({}); setLoading(true)
        try {
            const res = await api.post("/password/email/verify-code", {
                email,
                code: code.join(""),
                password,
                password_confirmation: passwordConfirm,
            })
            setPhoneMasked(res.data.phone_masked || "")
            setDebugOtp(res.data.debug_otp || null)
            if (res.data.debug_otp) setSmsCode(String(res.data.debug_otp).padStart(6, "0").split(""))
            setStep(2)
        } catch (err) {
            if (err.response?.data?.errors) setErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    // ── E-POSTA — adım 2: telefon SMS kodu → şifre GERÇEKTEN kaydedilir ──
    const confirmEmailSms = async () => {
        setErrors({}); setLoading(true)
        try {
            await api.post("/password/email/confirm-sms", { email, otp: smsCode.join("") })
            setStep(3)
        } catch (err) {
            if (err.response?.data?.errors) setErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally {
            setLoading(false)
        }
    }

    const resendEmailSms = async () => {
        try {
            const res = await api.post("/password/email/resend-sms", { email })
            if (res.data.debug_otp) setSmsCode(String(res.data.debug_otp).padStart(6, "0").split(""))
            toast({ message: "Kod tekrar gönderildi." })
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod gönderilemedi.", type: "error" })
        }
    }

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-sm shadow-xl w-full max-w-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
                    <h3 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                        <ShieldCheck size={15} className="text-purple-600" /> Şifremi Unuttum
                    </h3>
                    <button onClick={onClose} className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                        <X size={16} />
                    </button>
                </div>

                <div className="p-6">
                    {/* ── Yöntem seçimi ─────────────────────────────── */}
                    {method === null && (
                        <div className="flex flex-col gap-3">
                            <p className="text-[11px] text-gray-500 font-medium text-center mb-1">
                                Şifrenizi hangi yöntemle sıfırlamak istersiniz?
                            </p>
                            <button onClick={() => { reset(); setMethod("phone") }}
                                    className="flex items-center gap-3 p-3 border border-gray-200 hover:border-purple-400 hover:bg-purple-50 rounded-sm transition-all text-left">
                                <div className="w-9 h-9 rounded bg-gray-100 flex items-center justify-center flex-shrink-0">
                                    <Phone size={16} className="text-gray-500" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-gray-800">Telefon ile</p>
                                    <p className="text-[10px] text-gray-400 font-medium">SMS kodu ile tek adımda sıfırlayın</p>
                                </div>
                            </button>
                            <button onClick={() => { reset(); setMethod("email") }}
                                    className="flex items-center gap-3 p-3 border border-gray-200 hover:border-purple-400 hover:bg-purple-50 rounded-sm transition-all text-left">
                                <div className="w-9 h-9 rounded bg-gray-100 flex items-center justify-center flex-shrink-0">
                                    <Mail size={16} className="text-gray-500" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-gray-800">E-posta ile</p>
                                    <p className="text-[10px] text-gray-400 font-medium">E-posta kodu + kayıtlı telefona SMS onayı</p>
                                </div>
                            </button>
                        </div>
                    )}

                    {/* ── TELEFON, adım 0 ────────────────────────────── */}
                    {method === "phone" && step === 0 && (
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Telefon Numarası</label>
                                <div className="relative flex items-center">
                                    <div className="absolute left-3 flex items-center gap-1.5 pointer-events-none">
                                        <Phone size={13} className="text-gray-400" />
                                        <span className="text-xs font-bold text-gray-500 border-r border-gray-200 pr-2 mr-1">0</span>
                                    </div>
                                    <input type="tel" inputMode="numeric" placeholder="5XX XXX XX XX"
                                           value={phone}
                                           onChange={e => { const d = e.target.value.replace(/\D/g, ""); if (!d.startsWith("0") && d.length <= 10) setPhone(d) }}
                                           className="w-full pl-16 pr-4 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all" />
                                </div>
                            </div>
                            <button onClick={sendPhoneOtp} disabled={loading || phone.length !== 10}
                                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                {loading && <RefreshCw size={14} className="animate-spin" />} Kod Gönder
                            </button>
                            <button onClick={() => setMethod(null)} className="text-[10px] font-bold text-gray-500 hover:text-gray-700 uppercase tracking-wider flex items-center justify-center gap-1">
                                <ChevronLeft size={12} /> Geri
                            </button>
                        </div>
                    )}

                    {/* ── TELEFON, adım 1: kod + yeni şifre ──────────── */}
                    {method === "phone" && step === 1 && (
                        <div className="flex flex-col gap-4">
                            <p className="text-[11px] text-gray-500 font-medium text-center">
                                <span className="font-bold text-gray-800">0{phone}</span> numarasına gönderilen kod
                            </p>
                            <OtpBoxes value={code} onChange={setCode} idPrefix="fp-phone-otp" />
                            {errors.otp && <p className="text-[10px] font-bold text-red-500 text-center">{errors.otp[0]}</p>}
                            <PasswordField label="Yeni Şifre" value={password} onChange={setPassword} show={showPass} onToggleShow={() => setShowPass(v => !v)} error={errors.password?.[0]} placeholder="En az 6 karakter" />
                            <PasswordField label="Yeni Şifre (Tekrar)" value={passwordConfirm} onChange={setPasswordConfirm} show={showPassConfirm} onToggleShow={() => setShowPassConfirm(v => !v)} placeholder="Şifrenizi tekrar girin" />
                            <button onClick={submitPhoneReset} disabled={loading || code.some(d => !d) || !password || !passwordConfirm}
                                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                {loading && <RefreshCw size={14} className="animate-spin" />} Şifreyi Değiştir
                            </button>
                        </div>
                    )}

                    {/* ── E-POSTA, adım 0 ─────────────────────────────── */}
                    {method === "email" && step === 0 && (
                        <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">E-posta Adresi</label>
                                <div className="relative">
                                    <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input type="email" placeholder="ornek@eposta.com" value={email}
                                           onChange={e => setEmail(e.target.value)}
                                           className="w-full pl-9 pr-4 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all" />
                                </div>
                            </div>
                            <button onClick={sendEmailCode} disabled={loading || !email}
                                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                {loading && <RefreshCw size={14} className="animate-spin" />} Kod Gönder
                            </button>
                            <button onClick={() => setMethod(null)} className="text-[10px] font-bold text-gray-500 hover:text-gray-700 uppercase tracking-wider flex items-center justify-center gap-1">
                                <ChevronLeft size={12} /> Geri
                            </button>
                        </div>
                    )}

                    {/* ── E-POSTA, adım 1: kod + yeni şifre ──────────── */}
                    {method === "email" && step === 1 && (
                        <div className="flex flex-col gap-4">
                            <p className="text-[11px] text-gray-500 font-medium text-center">
                                <span className="font-bold text-gray-800">{email}</span> adresine gönderilen kod
                            </p>
                            <OtpBoxes value={code} onChange={setCode} idPrefix="fp-email-otp" />
                            {errors.code && <p className="text-[10px] font-bold text-red-500 text-center">{errors.code[0]}</p>}
                            <PasswordField label="Yeni Şifre" value={password} onChange={setPassword} show={showPass} onToggleShow={() => setShowPass(v => !v)} error={errors.password?.[0]} placeholder="En az 6 karakter" />
                            <PasswordField label="Yeni Şifre (Tekrar)" value={passwordConfirm} onChange={setPasswordConfirm} show={showPassConfirm} onToggleShow={() => setShowPassConfirm(v => !v)} placeholder="Şifrenizi tekrar girin" />
                            <div className="flex items-start gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded">
                                <AlertCircle size={13} className="text-blue-500 flex-shrink-0 mt-0.5" />
                                <p className="text-[10px] text-blue-800 font-medium leading-relaxed">
                                    Bir sonraki adımda güvenliğiniz için kayıtlı telefonunuza da bir kod göndereceğiz — şifreniz ancak o da doğrulanınca değişir.
                                </p>
                            </div>
                            <button onClick={submitEmailCode} disabled={loading || code.some(d => !d) || !password || !passwordConfirm}
                                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                {loading ? <RefreshCw size={14} className="animate-spin" /> : <ChevronRight size={14} />} Devam Et
                            </button>
                        </div>
                    )}

                    {/* ── E-POSTA, adım 2: telefon SMS onayı ─────────── */}
                    {method === "email" && step === 2 && (
                        <div className="flex flex-col gap-4">
                            <div className="text-center">
                                <ShieldCheck size={26} className="text-purple-500 mx-auto mb-2" />
                                <p className="text-xs text-gray-600 font-medium">
                                    Güvenliğiniz için <span className="font-bold text-gray-800">{phoneMasked}</span> numarasına da bir kod gönderdik.
                                </p>
                            </div>
                            <OtpBoxes value={smsCode} onChange={setSmsCode} idPrefix="fp-sms-otp" />
                            {debugOtp && (
                                <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded">
                                    <span className="text-amber-600 text-xs">🔧</span>
                                    <p className="text-[10px] text-amber-700 font-medium">
                                        <span className="font-bold">Test kodu:</span>{" "}
                                        <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">{debugOtp}</code>
                                    </p>
                                </div>
                            )}
                            {errors.otp && <p className="text-[10px] font-bold text-red-500 text-center">{errors.otp[0]}</p>}
                            <button onClick={confirmEmailSms} disabled={loading || smsCode.some(d => !d)}
                                    className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                {loading && <RefreshCw size={14} className="animate-spin" />} Şifreyi Değiştir
                            </button>
                            <button onClick={resendEmailSms} className="text-[10px] font-bold text-gray-500 hover:text-purple-600 uppercase tracking-wider flex items-center justify-center gap-1">
                                <RefreshCw size={11} /> Kodu Tekrar Gönder
                            </button>
                        </div>
                    )}

                    {/* ── Başarılı (her iki yöntem de buraya düşer) ──── */}
                    {((method === "phone" && step === 2) || (method === "email" && step === 3)) && (
                        <div className="text-center py-2 flex flex-col items-center gap-4">
                            <div className="w-14 h-14 rounded-full flex items-center justify-center bg-emerald-100">
                                <CheckCircle size={28} className="text-emerald-500" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 mb-1">Şifreniz güncellendi!</h3>
                                <p className="text-xs text-gray-500 font-medium max-w-xs mx-auto leading-relaxed">
                                    Yeni şifrenizle giriş yapabilirsiniz.
                                </p>
                            </div>
                            <button onClick={onClose}
                                    className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white px-6 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                Giriş Yap
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
