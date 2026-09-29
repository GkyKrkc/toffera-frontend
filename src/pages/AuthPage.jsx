import { useState, useRef, useEffect } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import {
    User, Phone, Lock, Mail, Eye, EyeOff, CheckCircle,
    ChevronRight, ChevronLeft, RefreshCw, AlertCircle,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import Header from "@/components/layout/Header"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import LegalDocumentModal from "@/components/legal/LegalDocumentModal.jsx"
import ForgotPasswordModal from "@/components/auth/ForgotPasswordModal.jsx"

const LOGIN_TABS = ["SMS ile Giriş", "Şifre ile Giriş"]
// 2026-08-18 (Gökay): Adres/Hesap Türü/Belgeler adımları kayıt formunun
// DIŞINA, giriş SONRASI zorunlu bir profil tamamlama sayfasına taşındı
// (bkz. ProfileSetupPage.jsx, RequireAuth.jsx). Kayıt formu artık sadece
// bu 2 adımdan ibaret — Doğrulama biter bitmez hesap finalize edilir
// (kalıcı auth-token) ve kullanıcı /profil-tamamla'ya yönlendirilir.
const REG_STEPS = ["Bilgiler", "Doğrulama"]

// Doğrulama adımı tarayıcı sekmesi kapanana kadar sessionStorage'da tutulur
// — sayfa yenilenirse/kazara kapanırsa kullanıcı en baştan başlamak zorunda
// kalmasın diye (bkz. backend'deki registration_completed_at notu: aynı
// telefonla register()'a dönüldüğünde sunucu zaten yarım kalan satırı
// yeniden kullanıyor, ama bu olmadan da tarayıcı tarafında token/adım
// kaybolup kullanıcı "Bilgiler" adımına geri düşüyordu). OTP doğrulanınca
// kalıcı giriş token'ı zaten AuthContext/localStorage'a geçiyor, bu anahtar
// temizlenir.
const REG_FLOW_STORAGE_KEY = "toffera_reg_flow"

function saveRegFlow(token, step, phone, google = false) {
    try {
        sessionStorage.setItem(REG_FLOW_STORAGE_KEY, JSON.stringify({ token, step, phone, google }))
    } catch {
        // sessionStorage kullanılamıyorsa (gizli sekme vb.) sessizce yok say —
        // resume özelliği çalışmaz ama kayıt akışının kendisi engellenmez.
    }
}

function loadRegFlow() {
    try {
        const raw = sessionStorage.getItem(REG_FLOW_STORAGE_KEY)
        return raw ? JSON.parse(raw) : null
    } catch {
        return null
    }
}

function clearRegFlow() {
    try {
        sessionStorage.removeItem(REG_FLOW_STORAGE_KEY)
    } catch {
        // yok say
    }
}

function validatePhone(val) {
    if (!val) return "Telefon numarası zorunludur."
    if (!val.startsWith("5")) return "Telefon numarası 5 ile başlamalıdır."
    if (val.length !== 10) return "Telefon numarası 10 haneli olmalıdır."
    return null
}

// ── Telefon Input (her iki taraf da kullanır) ──────────────────
function PhoneInput({ value, onChange, error, id }) {
    const handleChange = (e) => {
        const digits = e.target.value.replace(/\D/g, "")
        if (digits.startsWith("0")) return
        if (digits.length <= 10) onChange(digits)
    }

    const isValid  = value.length === 10 && value.startsWith("5")
    const showHint = value.length > 0 && !isValid

    return (
        <div className="flex flex-col gap-1.5">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Telefon Numarası</label>
            <div className="relative flex items-center">
                <div className="absolute left-3 flex items-center gap-1.5 pointer-events-none">
                    <Phone size={13} className="text-gray-400" />
                    <span className="text-xs font-bold text-gray-500 border-r border-gray-200 pr-2 mr-1">0</span>
                </div>
                <input
                    id={id}
                    type="tel"
                    inputMode="numeric"
                    placeholder="5XX XXX XX XX"
                    value={value}
                    onChange={handleChange}
                    className={`w-full pl-16 pr-10 py-2.5 bg-gray-50 hover:bg-white border text-xs font-medium text-gray-700 rounded outline-none transition-all focus:bg-white focus:ring-1 ${
                        error ? "border-red-300 focus:ring-red-400 focus:border-red-400" :
                            isValid ? "border-emerald-300 focus:ring-emerald-400 bg-emerald-50/30" :
                                "border-gray-200 hover:border-gray-300 focus:ring-purple-400 focus:border-purple-400"
                    }`}
                />
                {isValid && <CheckCircle size={14} className="absolute right-3 text-emerald-500 pointer-events-none" />}
            </div>

            {error ? (
                <p className="text-[10px] font-bold text-red-500 flex items-center gap-1"><AlertCircle size={11} /> {error}</p>
            ) : showHint ? (
                <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1">
                    <AlertCircle size={11} />
                    {!value.startsWith("5") ? "Telefon numarası 5 ile başlamalıdır" : "Telefon numarası 10 haneli olmalıdır"}
                </p>
            ) : (
                <p className="text-[10px] text-gray-400 font-medium">Başındaki 0'ı yazmadan girin (örn: 532 123 45 67)</p>
            )}
        </div>
    )
}

// ── Adım göstergesi (sadece kayıt tarafı) ───────────────────────
function StepBar({ current, steps }) {
    return (
        <div className="flex items-center mb-5">
            {steps.map((label, i) => (
                <div key={i} className="flex items-center flex-1 last:flex-none">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 transition-all ${
                        i < current ? "bg-green-100 text-green-800" :
                            i === current ? "bg-purple-600 text-white ring-4 ring-purple-50" :
                                "bg-gray-100 text-gray-400"
                    }`}>
                        {i < current ? <CheckCircle size={12} className="stroke-[3]" /> : i + 1}
                    </div>
                    {i < steps.length - 1 && (
                        <div className={`flex-1 h-0.5 mx-1 transition-colors ${i < current ? "bg-green-200" : "bg-gray-200"}`} />
                    )}
                </div>
            ))}
        </div>
    )
}

// ── Yasal onaylar (Kullanıcı Sözleşmesi/KVKK zorunlu, ikisi opsiyonel) ──
// Hem normal kayıt formunda (ADIM 1) hem Google akışının telefon adımında
// birebir aynı üç onay kutusu gerekiyor — tek yerde tutuluyor.
function LegalConsentCheckboxes({
    kvkkOnay, setKvkkOnay, acikRizaOnay, setAcikRizaOnay,
    ticariIletiOnay, setTicariIletiOnay, kvkkError, onOpenModal,
}) {
    return (
        <div className="flex flex-col gap-2 pt-1">
            <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={kvkkOnay}
                       onChange={e => setKvkkOnay(e.target.checked)}
                       className="mt-0.5 w-3.5 h-3.5 accent-purple-600 flex-shrink-0" />
                <span className="text-[10px] text-gray-500 font-medium leading-relaxed">
                    <button type="button" onClick={() => onOpenModal("user_agreement")}
                            className="text-purple-700 font-bold hover:underline">Kullanıcı Sözleşmesi</button>
                    {" "}ve{" "}
                    <button type="button" onClick={() => onOpenModal("kvkk_disclosure")}
                            className="text-purple-700 font-bold hover:underline">KVKK Aydınlatma Metni</button>
                    'ni okudum, kabul ediyorum. <span className="text-red-500">*</span>
                </span>
            </label>
            {kvkkError && <p className="text-[10px] font-bold text-red-500 flex items-center gap-1 pl-5"><AlertCircle size={11}/>{kvkkError}</p>}

            <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={acikRizaOnay}
                       onChange={e => setAcikRizaOnay(e.target.checked)}
                       className="mt-0.5 w-3.5 h-3.5 accent-purple-600 flex-shrink-0" />
                <span className="text-[10px] text-gray-500 font-medium leading-relaxed">
                    <button type="button" onClick={() => onOpenModal("explicit_consent")}
                            className="text-purple-700 font-bold hover:underline">Açık Rıza Metni</button>
                    'ni okudum, kabul ediyorum. <span className="text-gray-400 font-normal">(opsiyonel)</span>
                </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={ticariIletiOnay}
                       onChange={e => setTicariIletiOnay(e.target.checked)}
                       className="mt-0.5 w-3.5 h-3.5 accent-purple-600 flex-shrink-0" />
                <span className="text-[10px] text-gray-500 font-medium leading-relaxed">
                    Kampanya, indirim ve duyurulardan{" "}
                    <button type="button" onClick={() => onOpenModal("commercial_electronic_message")}
                            className="text-purple-700 font-bold hover:underline">ticari elektronik ileti</button>
                    {" "}yoluyla haberdar olmak istiyorum. <span className="text-gray-400 font-normal">(opsiyonel)</span>
                </span>
            </label>
        </div>
    )
}

// ── "veya" ayracı + Google butonunun render edileceği boş konteyner ────
// Gerçek buton, GSI script'i yüklendikten sonra bir useEffect ile bu id'li
// div'in içine render ediliyor (bkz. AuthPage içindeki GSI init effect'i).
function GoogleDivider({ containerId }) {
    return (
        <div className="mb-5">
            <div id={containerId} className="w-full flex justify-center [&>div]:w-full" />
            <div className="flex items-center gap-3 mt-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">veya</span>
                <div className="flex-1 h-px bg-gray-200" />
            </div>
        </div>
    )
}

export default function AuthPage() {
    const { login } = useAuth()
    const toast      = useToast()
    const navigate    = useNavigate()
    const location    = useLocation()
    usePageTitle(location.pathname === "/register" ? "Üye Ol" : "Giriş Yap")

    // ═══════════════════════════════════════════════════════════
    // SOL TARAF — GİRİŞ YAP
    // ═══════════════════════════════════════════════════════════
    const [loginTab,       setLoginTab]       = useState(0)
    const [loginStep,      setLoginStep]      = useState(0)
    const [loginLoading,   setLoginLoading]   = useState(false)
    const [loginErrors,    setLoginErrors]    = useState({})
    const [loginShowPass,  setLoginShowPass]  = useState(false)
    const [loginPhone,     setLoginPhone]     = useState("")
    const [loginPassPhone, setLoginPassPhone] = useState("")
    const [showForgotPassword, setShowForgotPassword] = useState(false)
    const [loginPassword,  setLoginPassword]  = useState("")
    const [loginOtp,       setLoginOtp]       = useState(["", "", "", "", "", ""])
    const [loginCountdown, setLoginCountdown] = useState(0)
    const [loginDebugOtp,  setLoginDebugOtp]  = useState(null)

    // Simülasyon/test kolaylığı: SMS_PROVIDER=log iken backend doğrulama
    // kodunu debug_otp olarak da döndürüyor — bu durumda kodu elle
    // yazmaya gerek kalmadan kutucuklara otomatik dolduruyoruz.
    useEffect(() => {
        if (loginDebugOtp) setLoginOtp(String(loginDebugOtp).padStart(6, "0").slice(-6).split(""))
    }, [loginDebugOtp])

    // RequireAuth ile korunan bir sayfadan buraya yönlendirildiyse
    // (bkz. components/auth/RequireAuth.jsx), girişten sonra kaldığı
    // yere geri döner; aksi halde ana sayfaya gider.
    const goHomeAfterLogin = () => {
        toast({ message: "Giriş başarılı. Hoş geldiniz!" })
        const from = location.state?.from
        navigate(from ? `${from.pathname}${from.search || ""}` : "/", { replace: true })
    }

    // Girişten (veya OTP doğrulamadan) sonra nereye gidileceğine karar
    // verir — profil henüz tamamlanmadıysa (hesap türü seçilmediyse)
    // "hiçbir şey yapılamasın" kuralı gereği doğrudan profil tamamlama
    // sayfasına, tamamlanmışsa normal akışa (kaldığı sayfa/ana sayfa).
    const redirectAfterLogin = (user) => {
        if (!user?.profile_complete) {
            toast({ message: "Giriş başarılı. Devam etmek için profilinizi tamamlayın." })
            navigate("/profil-tamamla", { replace: true })
            return
        }
        goHomeAfterLogin()
    }

    const handlePasswordLogin = async () => {
        setLoginErrors({})
        const phoneErr = validatePhone(loginPassPhone)
        if (phoneErr) { setLoginErrors({ phone: [phoneErr] }); return }

        setLoginLoading(true)
        try {
            const res = await api.post("/login", { phone: "0" + loginPassPhone, password: loginPassword })
            login(res.data.token, res.data.user)
            redirectAfterLogin(res.data.user)
        } catch (err) {
            if (err.response?.data?.errors) setLoginErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "Giriş başarısız.", type: "error" })
        } finally {
            setLoginLoading(false)
        }
    }

    const startLoginCountdown = () => {
        setLoginCountdown(60)
        const t = setInterval(() => {
            setLoginCountdown(c => { if (c <= 1) { clearInterval(t); return 0 } return c - 1 })
        }, 1000)
    }

    const sendLoginOtp = async () => {
        setLoginErrors({})
        const phoneErr = validatePhone(loginPhone)
        if (phoneErr) { setLoginErrors({ phone: [phoneErr] }); return }

        setLoginLoading(true)
        try {
            const res = await api.post("/login/send-otp", { phone: "0" + loginPhone })
            setLoginDebugOtp(res.data.debug_otp || null)
            setLoginStep(1)
            startLoginCountdown()
        } catch (err) {
            if (err.response?.data?.errors) setLoginErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "Kod gönderilemedi.", type: "error" })
        } finally {
            setLoginLoading(false)
        }
    }

    const verifyLoginOtp = async () => {
        setLoginErrors({}); setLoginLoading(true)
        try {
            const res = await api.post("/login/verify-otp", { phone: "0" + loginPhone, otp: loginOtp.join("") })
            login(res.data.token, res.data.user)
            redirectAfterLogin(res.data.user)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod hatalı.", type: "error" })
            setLoginOtp(["", "", "", "", "", ""])
        } finally {
            setLoginLoading(false)
        }
    }

    const handleLoginOtpChange = (i, val) => {
        if (!/^\d?$/.test(val)) return
        const next = [...loginOtp]; next[i] = val; setLoginOtp(next)
        if (val && i < 5) document.getElementById(`otp-login-${i + 1}`)?.focus()
    }

    const handleLoginOtpKeyDown = (i, e) => {
        if (e.key === "Backspace" && !loginOtp[i] && i > 0)
            document.getElementById(`otp-login-${i - 1}`)?.focus()
    }

    // ═══════════════════════════════════════════════════════════
    // SAĞ TARAF — HESAP OLUŞTUR
    // ═══════════════════════════════════════════════════════════
    const [regStep,    setRegStep]    = useState(0)
    const [regLoading, setRegLoading] = useState(false)
    const [regErrors,  setRegErrors]  = useState({})

    const [regForm, setRegForm] = useState({
        name: "", phone: "", email: "", password: "", password_confirmation: "",
    })
    const [regShowPass, setRegShowPass] = useState(false)

    // Yasal onaylar — kvkkOnay ZORUNLU (Kullanıcı Sözleşmesi + KVKK
    // Aydınlatma Metni tek onay kutusunda birleşik, bkz. backend
    // RegisterController::register()); diğer ikisi KVKK gereği isteğe
    // bağlı, varsayılan işaretsiz.
    const [regKvkkOnay, setRegKvkkOnay] = useState(false)
    const [regAcikRizaOnay, setRegAcikRizaOnay] = useState(false)
    const [regTicariIletiOnay, setRegTicariIletiOnay] = useState(false)
    const [regLegalModalType, setRegLegalModalType] = useState(null)

    const [regOtp,       setRegOtp]       = useState(["", "", "", "", "", ""])
    const [regCountdown, setRegCountdown] = useState(0)
    const [regDebugOtp,  setRegDebugOtp]  = useState(null)

    // Simülasyon/test kolaylığı: bkz. loginDebugOtp effect'i yukarıda.
    useEffect(() => {
        if (regDebugOtp) setRegOtp(String(regDebugOtp).padStart(6, "0").slice(-6).split(""))
    }, [regDebugOtp])

    // Kayıt akışı boyunca kullanılan geçici (register-flow) token — sadece
    // bellekte/sessionStorage'da tutulur, gerçek giriş token'ı ile karışmaz.
    const regFlowTokenRef = useRef(null)

    // "Google ile devam et" ile başlayan bir kayıt/giriş denemesindeyiz —
    // true iken Bilgiler adımında ad/email Google'dan gelmiş halde
    // (düzenlenebilir/salt-okunur) gösterilir, şifre alanları gizlenir.
    const [regGoogleFlow, setRegGoogleFlow] = useState(false)

    // Sayfa yeniden yüklendiğinde (kaza/yenileme) yarım kalmış bir kayıt
    // akışı varsa kaldığı adımdan devam ettir.
    useEffect(() => {
        const saved = loadRegFlow()
        if (saved?.token && saved.step >= 0 && saved.step <= 1) {
            api.defaults.headers.common["Authorization"] = `Bearer ${saved.token}`
            regFlowTokenRef.current = saved.token
            setRegStep(saved.step)
            setRegGoogleFlow(!!saved.google)
            if (saved.phone) setRegForm(f => ({ ...f, phone: saved.phone }))
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const startRegCountdown = () => {
        setRegCountdown(60)
        const t = setInterval(() => {
            setRegCountdown(c => { if (c <= 1) { clearInterval(t); return 0 } return c - 1 })
        }, 1000)
    }

    const handleRegister = async () => {
        setRegErrors({})
        setRegGoogleFlow(false) // manuel akış — olası eski Google denemesi bayrağını temizle
        const phoneErr = validatePhone(regForm.phone)
        if (phoneErr) { setRegErrors({ phone: [phoneErr] }); return }
        if (!regForm.name.trim()) { setRegErrors({ name: ["Ad Soyad zorunludur."] }); return }
        if (!regKvkkOnay) {
            setRegErrors({ kvkk_onay: ["Kullanıcı Sözleşmesi ve KVKK Aydınlatma Metni'ni onaylamanız gerekiyor."] })
            return
        }

        setRegLoading(true)
        try {
            const payload = {
                ...regForm,
                phone: "0" + regForm.phone,
                kvkk_onay: regKvkkOnay,
                acik_riza_onay: regAcikRizaOnay,
                ticari_ileti_onay: regTicariIletiOnay,
            }
            const res = await api.post("/register", payload)
            api.defaults.headers.common["Authorization"] = `Bearer ${res.data.token}`
            regFlowTokenRef.current = res.data.token
            setRegDebugOtp(res.data.debug_otp || null)
            startRegCountdown()
            saveRegFlow(res.data.token, 1, regForm.phone)
            setRegStep(1) // → Doğrulama
        } catch (err) {
            if (err.response?.data?.errors) setRegErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "Kayıt başarısız.", type: "error" })
        } finally {
            setRegLoading(false)
        }
    }

    // ADIM 2 — OTP doğrulama. Başarılı olursa backend hesabı HEMEN finalize
    // eder (kalıcı auth-token + user) — hesap türü/adres/belge seçimi artık
    // burada değil, girişten sonra /profil-tamamla sayfasında (bkz.
    // RegisterController::verifyOtp() docblock'u, redirectAfterLogin()).
    const verifyRegisterOtp = async () => {
        setRegErrors({}); setRegLoading(true)
        try {
            const res = await api.post("/register/verify-otp", { otp: regOtp.join("") })
            clearRegFlow()
            login(res.data.token, res.data.user)
            redirectAfterLogin(res.data.user)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod hatalı.", type: "error" })
            setRegOtp(["", "", "", "", "", ""])
        } finally {
            setRegLoading(false)
        }
    }

    // ── "Google ile devam et" akışı ─────────────────────────────────
    // GSI (Google Identity Services) tarayıcıda ürettiği id_token'ı
    // backend'e gönderir. Backend token'ı doğrular ve üç sonuçtan biriyle
    // döner: 'login' (mevcut, tamamlanmış hesap — direkt giriş), 'needs_phone'
    // (yeni/telefon eksik — reg akışına ad+email hazır şekilde gir),
    // 'needs_otp' (telefon var ama doğrulanmamış — OTP ekranına atla).
    const handleGoogleAuth = async (credential) => {
        setRegErrors({}); setRegLoading(true)
        try {
            const res = await api.post("/auth/google", { credential })

            if (res.data.status === "login") {
                login(res.data.token, res.data.user)
                redirectAfterLogin(res.data.user)
                return
            }

            api.defaults.headers.common["Authorization"] = `Bearer ${res.data.token}`
            regFlowTokenRef.current = res.data.token
            setRegGoogleFlow(true)
            setRegForm(f => ({
                ...f,
                name:  res.data.name  || f.name,
                email: res.data.email || f.email,
                phone: res.data.phone || f.phone,
            }))

            if (res.data.status === "needs_otp") {
                setRegDebugOtp(null)
                saveRegFlow(res.data.token, 1, res.data.phone, true)
                setRegStep(1) // → Doğrulama
            } else {
                saveRegFlow(res.data.token, 0, "", true)
                setRegStep(0) // → Bilgiler (sadece telefon istenecek)
            }
        } catch (err) {
            toast({ message: err.response?.data?.message || "Google ile devam edilemedi.", type: "error" })
        } finally {
            setRegLoading(false)
        }
    }

    // Google akışında Bilgiler adımının gönderimi — ad/email zaten
    // Google'dan geldi (regForm.name/email), burada sadece telefon +
    // yasal onay backend'e gidiyor (ad da değiştirilmişse birlikte).
    const handleGoogleSetPhone = async () => {
        setRegErrors({})
        const phoneErr = validatePhone(regForm.phone)
        if (phoneErr) { setRegErrors({ phone: [phoneErr] }); return }
        if (!regKvkkOnay) {
            setRegErrors({ kvkk_onay: ["Kullanıcı Sözleşmesi ve KVKK Aydınlatma Metni'ni onaylamanız gerekiyor."] })
            return
        }

        setRegLoading(true)
        try {
            const res = await api.post("/auth/google/set-phone", {
                phone: "0" + regForm.phone,
                name: regForm.name || undefined,
                kvkk_onay: regKvkkOnay,
                acik_riza_onay: regAcikRizaOnay,
                ticari_ileti_onay: regTicariIletiOnay,
            })
            setRegDebugOtp(res.data.debug_otp || null)
            startRegCountdown()
            saveRegFlow(regFlowTokenRef.current, 1, regForm.phone, true)
            setRegStep(1) // → Doğrulama
        } catch (err) {
            if (err.response?.data?.errors) setRegErrors(err.response.data.errors)
            else toast({ message: err.response?.data?.message || "Kayıt başarısız.", type: "error" })
        } finally {
            setRegLoading(false)
        }
    }

    const resendRegisterOtp = async () => {
        try {
            const res = await api.post("/register/resend-otp")
            setRegDebugOtp(res.data.debug_otp || null)
            startRegCountdown()
            toast({ message: "Yeni kod gönderildi." })
        } catch (err) {
            toast({ message: err.response?.data?.message || "Kod gönderilemedi.", type: "error" })
        }
    }

    const handleRegOtpChange = (i, val) => {
        if (!/^\d?$/.test(val)) return
        const next = [...regOtp]; next[i] = val; setRegOtp(next)
        if (val && i < 5) document.getElementById(`otp-reg-${i + 1}`)?.focus()
    }

    const handleRegOtpKeyDown = (i, e) => {
        if (e.key === "Backspace" && !regOtp[i] && i > 0)
            document.getElementById(`otp-reg-${i - 1}`)?.focus()
    }

    // Google Identity Services (GSI) script'i index.html'de async/defer
    // yükleniyor — bu yüzden hazır olana kadar kısa aralıklarla kontrol
    // edip butonları ilgili boş konteynerlerin içine render ediyoruz.
    // VITE_GOOGLE_CLIENT_ID tanımlı değilse (henüz yapılandırılmadıysa)
    // hiçbir şey yapılmaz — butonlar sessizce görünmez.
    useEffect(() => {
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
        if (!clientId) return

        let attempts = 0
        let cancelled = false

        const tryInit = () => {
            if (cancelled) return
            attempts++
            if (window.google?.accounts?.id) {
                window.google.accounts.id.initialize({
                    client_id: clientId,
                    callback: (resp) => handleGoogleAuth(resp.credential),
                })
                const loginEl = document.getElementById("google-btn-login")
                const regEl   = document.getElementById("google-btn-register")
                if (loginEl) window.google.accounts.id.renderButton(loginEl, { theme: "outline", size: "large", width: 280, text: "continue_with", locale: "tr" })
                if (regEl)   window.google.accounts.id.renderButton(regEl,   { theme: "outline", size: "large", width: 280, text: "signup_with",   locale: "tr" })
            } else if (attempts < 25) {
                setTimeout(tryInit, 200)
            }
        }
        tryInit()

        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loginStep, regStep, regGoogleFlow])

    // ═══════════════════════════════════════════════════════════
    // RENDER — 12 kolonlu grid, 6/6 sol-sağ, tek gövde
    // ═══════════════════════════════════════════════════════════
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className="flex-1 max-w-[1200px] mx-auto w-full px-4 py-8 lg:py-10 flex items-center justify-center">
                <div className="w-full bg-white rounded-sm shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-gray-200 relative">

                    {/* ═══════════ SOL: GİRİŞ YAP (col-span-6) ═══════════ */}
                    <div className="lg:col-span-6 flex flex-col bg-white z-10">
                        <div className="border-b border-gray-200 px-6 pt-5 pb-4 bg-white">
                            <h1 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight flex items-center gap-2">
                                <Lock className="w-5 h-5 text-purple-600" /> Tekrar Hoş Geldiniz!
                            </h1>
                            <p className="text-gray-500 text-[11px] sm:text-xs font-medium mt-1 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                                TeklifMeydanı hesabınıza giriş yapın
                            </p>
                        </div>
                        <div className="p-6 sm:p-8 flex-1">
                            <div className="max-w-sm mx-auto w-full">

                            {/* Tabs */}
                            <div className="flex bg-gray-50 border border-gray-200 rounded p-1 mb-6">
                                {LOGIN_TABS.map((t, i) => (
                                    <button key={i} onClick={() => { setLoginTab(i); setLoginStep(0); setLoginErrors({}) }}
                                            className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded transition-all ${
                                                loginTab === i ? "bg-purple-700 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                                            }`}>
                                        {t}
                                    </button>
                                ))}
                            </div>

                            {loginStep === 0 && <GoogleDivider containerId="google-btn-login" />}

                            {/* ── Şifre ile giriş ────────────────────────────── */}
                            {loginTab === 1 && (
                                <div className="flex flex-col gap-4">
                                    <PhoneInput value={loginPassPhone} onChange={setLoginPassPhone} error={loginErrors.phone?.[0]} id="pass-phone" />
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex justify-between items-center">
                                            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Şifre</label>
                                            <button type="button" onClick={() => setShowForgotPassword(true)}
                                                    className="text-[10px] font-bold text-purple-600 hover:text-purple-800 transition-colors uppercase tracking-wider">Şifremi Unuttum</button>
                                        </div>
                                        <div className="relative">
                                            <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type={loginShowPass ? "text" : "password"}
                                                name="login-password"
                                                autoComplete="current-password"
                                                placeholder="Şifreniz"
                                                value={loginPassword}
                                                onChange={e => setLoginPassword(e.target.value)}
                                                onKeyDown={e => e.key === "Enter" && handlePasswordLogin()}
                                                className="w-full pl-9 pr-10 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all"
                                            />
                                            <button type="button" onClick={() => setLoginShowPass(v => !v)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                {loginShowPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                        </div>
                                        {loginErrors.password && <p className="text-[10px] font-bold text-red-500">{loginErrors.password[0]}</p>}
                                    </div>
                                    <button onClick={handlePasswordLogin} disabled={loginLoading}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Giriş Yap
                                    </button>
                                </div>
                            )}

                            {/* ── SMS: Telefon ───────────────────────────────── */}
                            {loginTab === 0 && loginStep === 0 && (
                                <div className="flex flex-col gap-4">
                                    <PhoneInput value={loginPhone} onChange={setLoginPhone} error={loginErrors.phone?.[0]} id="sms-phone" />
                                    <button onClick={sendLoginOtp} disabled={loginLoading || loginPhone.length !== 10 || !loginPhone.startsWith("5")}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Kod Gönder
                                    </button>
                                </div>
                            )}

                            {/* ── SMS: OTP ───────────────────────────────────── */}
                            {loginTab === 0 && loginStep === 1 && (
                                <div className="flex flex-col gap-5">
                                    <div className="text-center">
                                        <CheckCircle size={26} className="text-emerald-500 mx-auto mb-2" />
                                        <p className="text-xs text-gray-600 font-medium">
                                            <span className="font-bold text-gray-800">0{loginPhone}</span> numarasına doğrulama kodu gönderildi.
                                        </p>
                                    </div>
                                    <div className="flex gap-2 justify-center">
                                        {loginOtp.map((digit, i) => (
                                            <input key={i} id={`otp-login-${i}`}
                                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                                   onChange={e => handleLoginOtpChange(i, e.target.value)}
                                                   onKeyDown={e => handleLoginOtpKeyDown(i, e)}
                                                   className="w-10 h-11 text-center text-lg font-extrabold text-gray-800 bg-gray-50 border border-gray-200 rounded focus:bg-white focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none transition-all"
                                            />
                                        ))}
                                    </div>
                                    {loginDebugOtp && (
                                        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded">
                                            <span className="text-amber-600 text-xs">🔧</span>
                                            <p className="text-[10px] text-amber-700 font-medium">
                                                <span className="font-bold">Test kodu:</span>{" "}
                                                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">{loginDebugOtp}</code>
                                            </p>
                                        </div>
                                    )}
                                    {loginErrors.otp && <p className="text-[10px] font-bold text-red-500 text-center">{loginErrors.otp[0]}</p>}
                                    <button onClick={verifyLoginOtp} disabled={loginLoading || loginOtp.some(d => !d)}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Giriş Yap
                                    </button>
                                    <div className="flex items-center justify-between text-[10px] font-bold">
                                        <button onClick={() => setLoginStep(0)} className="text-gray-500 hover:text-gray-700 uppercase tracking-wider">← Geri</button>
                                        <button onClick={sendLoginOtp} disabled={loginCountdown > 0}
                                                className="flex items-center gap-1 text-gray-500 hover:text-purple-600 disabled:opacity-40 uppercase tracking-wider">
                                            <RefreshCw size={12} /> {loginCountdown > 0 ? `${loginCountdown}s` : "Yeni kod gönder"}
                                        </button>
                                    </div>
                                </div>
                            )}
                            </div>
                        </div>
                    </div>

                    {/* ═══════════ AYIRICI ═══════════ */}
                    <div className="hidden lg:block w-px bg-gray-200 absolute left-1/2 top-0 bottom-0 -translate-x-1/2 z-20" />
                    <div className="lg:hidden w-full h-px bg-gray-100 flex items-center justify-center relative">
                        <span className="bg-white px-4 text-[9px] font-bold uppercase tracking-widest text-gray-400 absolute z-10 rounded border border-gray-200 py-1">VEYA</span>
                    </div>

                    {/* ═══════════ SAĞ: HESAP OLUŞTUR (col-span-6) ═══════════ */}
                    <div className="lg:col-span-6 flex flex-col bg-gray-50/50 z-10 relative overflow-hidden">
                        <div className="border-b border-gray-200 px-6 pt-5 pb-4 bg-gray-50/50">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h1 className="text-base sm:text-lg font-bold text-gray-800 tracking-tight flex items-center gap-2">
                                        <User className="w-5 h-5 text-purple-600" /> Hemen Üye Ol
                                    </h1>
                                    <p className="text-gray-500 text-[11px] sm:text-xs font-medium mt-1 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                                        Saniyeler içinde ücretsiz üye olun
                                    </p>
                                </div>
                                <span className="self-start sm:self-center text-[9px] font-bold uppercase tracking-wider px-3 py-1.5 rounded border bg-purple-50 text-purple-700 border-purple-200 flex-shrink-0">
                                    Adım {regStep + 1}/{REG_STEPS.length}
                                </span>
                            </div>
                        </div>
                        <div className="p-6 sm:p-8 flex-1">
                        <div className="max-w-sm mx-auto w-full relative">

                            <StepBar current={regStep} steps={REG_STEPS} />

                            {/* ── ADIM 1: Bilgiler (manuel + Google birleşik) ── */}
                            {regStep === 0 && (
                                <div className="flex flex-col gap-3.5">
                                    {!regGoogleFlow && <GoogleDivider containerId="google-btn-register" />}

                                    {regGoogleFlow && (
                                        <div className="flex items-center gap-2 px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded">
                                            <CheckCircle size={14} className="text-emerald-500 flex-shrink-0" />
                                            <p className="text-[11px] text-emerald-800 font-medium">
                                                Google ile devam ediyorsunuz — bilgileriniz dolduruldu. Devam etmek için telefon numaranızı girin.
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                                            Ad Soyad <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="text"
                                                placeholder="Ahmet Yılmaz"
                                                value={regForm.name}
                                                onChange={e => {
                                                    const val = e.target.value
                                                        .split(" ")
                                                        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
                                                        .join(" ")
                                                    setRegForm(f => ({ ...f, name: val }))
                                                }}
                                                className={`w-full pl-9 pr-4 py-2.5 bg-gray-50 hover:bg-white border text-xs font-medium text-gray-700 rounded outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all ${
                                                    regErrors.name ? "border-red-300" : "border-gray-200 hover:border-gray-300"
                                                }`}
                                            />
                                        </div>
                                        {regErrors.name && <p className="text-[10px] font-bold text-red-500 flex items-center gap-1"><AlertCircle size={11}/>{regErrors.name[0]}</p>}
                                    </div>

                                    <PhoneInput value={regForm.phone} onChange={v => setRegForm(f => ({ ...f, phone: v }))} error={regErrors.phone?.[0]} id="reg-phone" />

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                                            E-posta {!regGoogleFlow && <span className="text-gray-400 font-normal normal-case">(opsiyonel)</span>}
                                        </label>
                                        <div className="relative">
                                            <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input
                                                type="email"
                                                name="register-email"
                                                autoComplete="off"
                                                placeholder="ornek@mail.com"
                                                value={regForm.email}
                                                disabled={regGoogleFlow}
                                                onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))}
                                                className="w-full pl-9 pr-4 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all disabled:opacity-70 disabled:hover:bg-gray-50"
                                            />
                                        </div>
                                        {regGoogleFlow && <p className="text-[10px] text-gray-400 font-medium">Google hesabınızdan doğrulanmış olarak alındı.</p>}
                                        {regErrors.email && <p className="text-[10px] font-bold text-red-500">{regErrors.email[0]}</p>}
                                    </div>

                                    {!regGoogleFlow && (
                                        <>
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Şifre <span className="text-gray-400 font-normal normal-case">(opsiyonel)</span></label>
                                                <div className="relative">
                                                    <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input
                                                        type={regShowPass ? "text" : "password"}
                                                        name="new-password"
                                                        autoComplete="new-password"
                                                        placeholder="En az 6 karakter"
                                                        value={regForm.password}
                                                        onChange={e => setRegForm(f => ({ ...f, password: e.target.value }))}
                                                        className="w-full pl-9 pr-10 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all"
                                                    />
                                                    <button type="button" onClick={() => setRegShowPass(v => !v)}
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                        {regShowPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                                    </button>
                                                </div>
                                                <p className="text-[10px] text-gray-400 font-medium">SMS ile de giriş yapabilirsiniz, şifre zorunlu değil.</p>
                                                {regErrors.password && <p className="text-[10px] font-bold text-red-500">{regErrors.password[0]}</p>}
                                            </div>

                                            {regForm.password && (
                                                <div className="flex flex-col gap-1.5">
                                                    <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">Şifre Tekrar</label>
                                                    <div className="relative">
                                                        <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                        <input
                                                            type="password"
                                                            name="new-password-confirm"
                                                            autoComplete="new-password"
                                                            placeholder="Şifrenizi tekrarlayın"
                                                            value={regForm.password_confirmation}
                                                            onChange={e => setRegForm(f => ({ ...f, password_confirmation: e.target.value }))}
                                                            className="w-full pl-9 pr-4 py-2.5 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 rounded text-xs font-medium text-gray-700 outline-none focus:bg-white focus:ring-1 focus:ring-purple-400 focus:border-purple-400 transition-all"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}

                                    {/* Yasal onaylar — bkz. backend RegisterController::register().
                                        Kullanıcı Sözleşmesi + KVKK Aydınlatma Metni ZORUNLU, tek onay
                                        kutusunda birleşik. Açık Rıza ve Ticari Elektronik İleti KVKK
                                        gereği isteğe bağlı, varsayılan işaretsiz. */}
                                    <LegalConsentCheckboxes
                                        kvkkOnay={regKvkkOnay} setKvkkOnay={setRegKvkkOnay}
                                        acikRizaOnay={regAcikRizaOnay} setAcikRizaOnay={setRegAcikRizaOnay}
                                        ticariIletiOnay={regTicariIletiOnay} setTicariIletiOnay={setRegTicariIletiOnay}
                                        kvkkError={regErrors.kvkk_onay?.[0]} onOpenModal={setRegLegalModalType}
                                    />

                                    <button onClick={regGoogleFlow ? handleGoogleSetPhone : handleRegister} disabled={regLoading}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {regLoading && <RefreshCw size={14} className="animate-spin" />} Devam Et <ChevronRight size={14} />
                                    </button>

                                    {regGoogleFlow && (
                                        <button onClick={() => { setRegGoogleFlow(false); clearRegFlow() }}
                                                className="text-[10px] font-bold text-gray-500 hover:text-gray-700 uppercase tracking-wider text-center">
                                            Farklı bir yöntemle kaydol
                                        </button>
                                    )}

                                    {regLegalModalType && (
                                        <LegalDocumentModal type={regLegalModalType} onClose={() => setRegLegalModalType(null)} />
                                    )}
                                </div>
                            )}

                            {/* ── ADIM 2: Doğrulama ────────────────────────── */}
                            {regStep === 1 && (
                                <div className="flex flex-col gap-5">
                                    <div className="text-center">
                                        <CheckCircle size={26} className="text-emerald-500 mx-auto mb-2" />
                                        <p className="text-xs text-gray-600 font-medium">
                                            <span className="font-bold text-gray-800">0{regForm.phone}</span> numarasına doğrulama kodu gönderildi.
                                        </p>
                                    </div>
                                    <div className="flex gap-2 justify-center">
                                        {regOtp.map((digit, i) => (
                                            <input key={i} id={`otp-reg-${i}`}
                                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                                   onChange={e => handleRegOtpChange(i, e.target.value)}
                                                   onKeyDown={e => handleRegOtpKeyDown(i, e)}
                                                   className="w-10 h-11 text-center text-lg font-extrabold text-gray-800 bg-gray-50 border border-gray-200 rounded focus:bg-white focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none transition-all"
                                            />
                                        ))}
                                    </div>
                                    {regDebugOtp && (
                                        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded">
                                            <span className="text-amber-600 text-xs">🔧</span>
                                            <p className="text-[10px] text-amber-700 font-medium">
                                                <span className="font-bold">Test kodu:</span>{" "}
                                                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">{regDebugOtp}</code>
                                            </p>
                                        </div>
                                    )}
                                    <button onClick={verifyRegisterOtp} disabled={regLoading || regOtp.some(d => !d)}
                                            className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-40 text-white px-5 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                        {regLoading ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle size={14} />} Doğrula
                                    </button>
                                    <div className="flex justify-between text-[10px] font-bold">
                                        <button onClick={() => setRegStep(0)} className="text-gray-500 hover:text-gray-700 uppercase tracking-wider flex items-center gap-1">
                                            <ChevronLeft size={12} /> Geri
                                        </button>
                                        <button onClick={resendRegisterOtp} disabled={regCountdown > 0}
                                                className="flex items-center gap-1 text-gray-500 hover:text-purple-600 disabled:opacity-40 uppercase tracking-wider">
                                            <RefreshCw size={12} /> {regCountdown > 0 ? `${regCountdown}s` : "Yeni kod gönder"}
                                        </button>
                                    </div>
                                </div>
                            )}

                        </div>
                        </div>
                    </div>

                </div>
            </main>

            <Footer />

            {showForgotPassword && (
                <ForgotPasswordModal onClose={() => setShowForgotPassword(false)} />
            )}
        </div>
    )
}