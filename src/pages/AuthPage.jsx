import { useState, useRef, useEffect } from "react"
import { PhoneInput, validatePhone, formatPersonName } from "@/components/forms/PersonFields.jsx"
import { useNavigate, useLocation } from "react-router-dom"
import {
    User, Phone, Lock, Mail, Eye, EyeOff, CheckCircle,
    ChevronRight, ChevronLeft, RefreshCw, AlertCircle,
    FileText, BadgeCheck, ShieldCheck, Tag,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import LegalDocumentModal from "@/components/legal/LegalDocumentModal.jsx"
import ForgotPasswordModal from "@/components/auth/ForgotPasswordModal.jsx"
import { demandDraftPath } from "@/lib/demandDraft"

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

// Telefon alanı ve kuralı ortak bileşende (reklam formu da aynısını kullanıyor) —
// bkz. components/forms/PersonFields.jsx.

// ── Adım göstergesi (sadece kayıt tarafı) ───────────────────────
function StepBar({ current, steps }) {
    return (
        <div className="flex items-center mb-5">
            {steps.map((label, i) => (
                <div key={i} className="flex items-center flex-1 last:flex-none">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-meta font-bold flex-shrink-0 transition-all ${
                        i < current ? "bg-green-100 text-green-800" :
                            i === current ? "bg-brand text-ink ring-4 ring-purple-50" :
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
                <span className="text-meta text-gray-600 leading-relaxed">
                    <button type="button" onClick={() => onOpenModal("user_agreement")}
                            className="text-purple-700 font-bold hover:underline">Kullanıcı Sözleşmesi</button>
                    {" "}ve{" "}
                    <button type="button" onClick={() => onOpenModal("kvkk_disclosure")}
                            className="text-purple-700 font-bold hover:underline">KVKK Aydınlatma Metni</button>
                    'ni okudum, kabul ediyorum. <span className="text-red-500">*</span>
                </span>
            </label>
            {kvkkError && <p className="text-meta font-medium text-red-600 flex items-center gap-1 pl-5"><AlertCircle size={11}/>{kvkkError}</p>}

            <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={acikRizaOnay}
                       onChange={e => setAcikRizaOnay(e.target.checked)}
                       className="mt-0.5 w-3.5 h-3.5 accent-purple-600 flex-shrink-0" />
                <span className="text-meta text-gray-600 leading-relaxed">
                    <button type="button" onClick={() => onOpenModal("explicit_consent")}
                            className="text-purple-700 font-bold hover:underline">Açık Rıza Metni</button>
                    'ni okudum, kabul ediyorum. <span className="text-gray-500 font-normal">(opsiyonel)</span>
                </span>
            </label>

            <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={ticariIletiOnay}
                       onChange={e => setTicariIletiOnay(e.target.checked)}
                       className="mt-0.5 w-3.5 h-3.5 accent-purple-600 flex-shrink-0" />
                <span className="text-meta text-gray-600 leading-relaxed">
                    Kampanya, indirim ve duyurulardan{" "}
                    <button type="button" onClick={() => onOpenModal("commercial_electronic_message")}
                            className="text-purple-700 font-bold hover:underline">ticari elektronik ileti</button>
                    {" "}yoluyla haberdar olmak istiyorum. <span className="text-gray-500 font-normal">(opsiyonel)</span>
                </span>
            </label>
        </div>
    )
}

// ── "veya" ayracı + Google butonunun render edileceği boş konteyner ────
// Gerçek buton, GSI script'i yüklendikten sonra bir useEffect ile bu id'li
// div'in içine render ediliyor (bkz. AuthPage içindeki GSI init effect'i).
// ── Sosyal giriş seçenekleri (2026-10-01, Gökay: "Google, e-Devlet, Apple
// ile giriş seçenekleri olsun, butonlar daha profesyonel görünsün").
// Google: resmi GSI butonu (id_token akışı, bkz. GoogleAuthController) —
// diğer butonlar onunla aynı boy/çerçevede (40 px, #dadce0, 4 px köşe).
// Apple: VITE_APPLE_CLIENT_ID tanımlı değilse "Yakında" (Apple Developer
// hesabı + Services ID gerekiyor). e-Devlet: Kapı kimlik doğrulama hizmeti
// kurumsal başvuru/onay gerektiriyor — onaya kadar "Yakında".
// Çalışmayan bir butonu çalışıyormuş gibi göstermemek için pasif + etiketli.
const APPLE_ENABLED = !!import.meta.env.VITE_APPLE_CLIENT_ID

function AppleLogo() {
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M16.37 12.64c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.88c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.05-.52 2.69-1.28z" />
        </svg>
    )
}

function EdevletLogo() {
    return (
        <span aria-hidden="true" className="w-[18px] h-[18px] rounded-[4px] bg-[#e30a17] text-white text-label font-bold leading-none flex items-center justify-center">e</span>
    )
}

function GoogleLogo() {
    return (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
        </svg>
    )
}

// Tek satırda üçlü sosyal giriş (Google · Apple · e-Devlet).
function SocialButton({ icon, label, soon, onClick, disabled, ariaLabel }) {
    const off = soon || disabled
    return (
        <button type="button" onClick={off ? undefined : onClick} disabled={off} aria-label={ariaLabel || label}
                title={soon ? `${label} ile giriş yakında aktif olacak` : ariaLabel}
                className="relative w-full h-11 flex items-center justify-center gap-1.5 sm:gap-2 px-1 sm:px-2 bg-white border border-[#dadce0] rounded-lg text-body sm:text-emph font-medium text-[#3c4043] transition-colors hover:bg-[#f8faff] hover:border-[#c6d4f5] focus-visible:outline-2 focus-visible:outline-purple-500 disabled:hover:bg-white disabled:hover:border-[#dadce0] disabled:cursor-not-allowed">
            <span className={`flex items-center ${off ? "opacity-50" : ""}`}>{icon}</span>
            <span className={`truncate ${off ? "text-gray-400" : ""}`}>{label}</span>
            {soon && <span className="absolute -top-2 right-1.5 text-meta font-semibold text-gray-600 bg-gray-100 border border-white rounded px-1.5 leading-4">Yakında</span>}
        </button>
    )
}

function GoogleDivider({ mode = "login", googleReady, onGoogle }) {
    return (
        <div className="mt-6">
            <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-meta text-gray-500">{mode === "register" ? "veya şununla kaydolun" : "veya şununla devam edin"}</span>
                <div className="flex-1 h-px bg-gray-200" />
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                <SocialButton icon={<GoogleLogo />} label="Google" onClick={onGoogle} disabled={!googleReady}
                              ariaLabel={mode === "register" ? "Google ile kaydol" : "Google ile devam et"} />
                <SocialButton icon={<AppleLogo />} label="Apple" soon={!APPLE_ENABLED}
                              ariaLabel={mode === "register" ? "Apple ile kaydol" : "Apple ile devam et"} />
                <SocialButton icon={<EdevletLogo />} label="e-Devlet" soon ariaLabel="e-Devlet ile giriş yap" />
            </div>
        </div>
    )
}

const AUTH_BENEFITS = [
    { Icon: FileText, title: "Ücretsiz talep oluşturun", text: "Aradığınız aracı ya da evi anlatın; ilan aramakla vakit kaybetmeyin." },
    { Icon: BadgeCheck, title: "Onaylı satıcılardan teklif", text: "Kimliği ve yetki belgesi doğrulanmış galeri ve emlakçılar size teklif gönderir." },
    { Icon: Tag, title: "Bireysel olarak da satın", text: "Size ait vasıta, emlak, elektronik gibi ürünleri sınırlı sayıda portföye ekleyip taleplere bireysel teklif verebilirsiniz." },
    { Icon: EyeOff, title: "İletişim bilgileriniz gizli", text: "Bir teklifi kabul edene kadar telefonunuz kimseyle paylaşılmaz." },
]

export default function AuthPage() {
    const { login } = useAuth()
    const toast      = useToast()
    const navigate    = useNavigate()
    const location    = useLocation()
    const mode = location.pathname === "/register" ? "register" : "login"
    const googleClientRef = useRef(null)
    const [googleReady, setGoogleReady] = useState(false)
    const startGoogle = () => googleClientRef.current?.requestAccessToken({ prompt: "select_account" })
    // Token client bir kez kuruluyor; geri çağırma her zaman GÜNCEL işleyiciyi
    // (form/onay durumunu okuyan) çağırsın diye ref üzerinden.
    const googleHandlerRef = useRef(null)
    usePageTitle(mode === "register" ? "Üye Ol" : "Giriş Yap")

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
    // 2026-10-07: geldiği bir sayfa yoksa (ör. üst menüden "Giriş") ama yarım
    // kalan bir talep taslağı varsa (bkz. lib/demandDraft.js) o talep formuna
    // gider — orada "devam etmek ister misiniz?" kartı çıkar.
    const goHomeAfterLogin = () => {
        toast({ message: "Giriş başarılı. Hoş geldiniz!" })
        const from = location.state?.from
        navigate(from ? `${from.pathname}${from.search || ""}` : (demandDraftPath() || "/"), { replace: true })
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
    // body: { credential } (GSI id_token) ya da { access_token } (OAuth2 token client)
    const handleGoogleAuth = async (body) => {
        setRegErrors({}); setRegLoading(true)
        try {
            const res = await api.post("/auth/google", typeof body === "string" ? { credential: body } : body)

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
    googleHandlerRef.current = handleGoogleAuth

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

        // GSI script'i sadece bu sayfada yüklenir (2026-10-17 denetim: her sayfada 270 KB).
        if (!document.getElementById("gsi-client")) {
            const s = document.createElement("script")
            s.id = "gsi-client"; s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true
            document.head.appendChild(s)
        }

        let attempts = 0
        let cancelled = false

        const tryInit = () => {
            if (cancelled) return
            attempts++
            if (window.google?.accounts?.oauth2) {
                // 2026-10-01: Google, Apple, e-Devlet tek satırda üçlü — GSI'nin
                // hazır butonu en az 200 px çizildiği ve stili değiştirilemediği
                // için kendi butonumuz + resmi OAuth2 token client (Google'ın
                // özel buton için önerdiği akış). Backend erişim anahtarını
                // aud = client_id kontrolüyle doğruluyor (GoogleAuthController).
                googleClientRef.current = window.google.accounts.oauth2.initTokenClient({
                    client_id: clientId,
                    scope: "openid email profile",
                    callback: (resp) => {
                        if (resp?.access_token) googleHandlerRef.current?.({ access_token: resp.access_token })
                    },
                    error_callback: (err) => {
                        if (err?.type !== "popup_closed") toast({ message: "Google ile giriş başlatılamadı.", type: "error" })
                    },
                })
                setGoogleReady(true)
            } else if (attempts < 50) {
                setTimeout(tryInit, 200)
            }
        }
        tryInit()

        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // ═══════════════════════════════════════════════════════════
    // RENDER — 12 kolonlu grid, 6/6 sol-sağ, tek gövde
    // ═══════════════════════════════════════════════════════════
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            {/* 2026-10-01, Gökay: "login ve register kısımlarını tasarıma uygun hale
                getir" — giriş ve kayıt eskiden aynı sayfada yan yana duruyordu (/login
                ve /register aynı görüntü; mobilde "Üye Ol"a gelen kişi önce giriş
                formunu geçmek zorundaydı). Artık tek kart + adresle senkron sekmeler,
                masaüstünde solda tanıtım paneli. Form mantığı aynen korunuyor. */}
            <main className={`flex-1 max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-8 lg:pb-10`}>
                <div className="w-full bg-white rounded-lg shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">

                    {/* Arka plan: ev maketi + anahtar fotoğrafı (Unsplash Lisansı — ticari
                        kullanım serbest, atıf gerekmiyor; public/images/auth-panel.*).
                        Üstte marka moru koyulaştırma: yazı okunur, fotoğraf altta görünür. */}
                    <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden flex-col justify-between text-white p-10 bg-black">
                        <picture className="absolute inset-0">
                            <source srcSet="/images/auth-panel.webp" type="image/webp" />
                            <img src="/images/auth-panel.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async"
                                 className="absolute inset-0 w-full h-full object-cover" />
                        </picture>
                        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/90 via-black/70 to-black/30" />
                        <div className="relative">
                            <p className="text-body font-medium text-white/80">Teklif Meydanı</p>
                            <h2 className="text-[26px] font-semibold leading-snug mt-2">
                                Ne aradığınızı yazın,<br />satıcılar size teklif getirsin.
                            </h2>
                            <ul className="mt-8 space-y-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]">
                                {AUTH_BENEFITS.map(b => (
                                    <li key={b.title} className="flex gap-3">
                                        <span className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm ring-1 ring-white/20 flex items-center justify-center shrink-0"><b.Icon size={18} aria-hidden="true" /></span>
                                        <span>
                                            <span className="block text-emph font-semibold">{b.title}</span>
                                            <span className="block text-body text-white/80 leading-relaxed mt-0.5">{b.text}</span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <p className="relative text-meta text-white/75 flex items-center gap-2 mt-10">
                            <ShieldCheck size={15} aria-hidden="true" /> Bilgileriniz KVKK kapsamında korunur.
                        </p>
                    </aside>

                    <section className="lg:col-span-7 px-5 py-8 sm:px-10 sm:py-10">
                        {/* 400 px: Google'ın resmi butonunun en fazla genişliği — tüm alanlar aynı hizada. */}
                        <div className="max-w-[400px] mx-auto w-full">
                            <h1 className="text-[22px] font-semibold text-gray-900">
                                {mode === "login" ? "Tekrar hoş geldiniz" : "Ücretsiz üye olun"}
                            </h1>
                            <p className="text-body text-gray-500 mt-1">
                                {mode === "login" ? "Teklif Meydanı hesabınıza giriş yapın." : "Bir dakikada hesabınızı oluşturun; talep oluşturmak ücretsiz."}
                            </p>

                            <div role="tablist" aria-label="Giriş veya kayıt" className="grid grid-cols-2 border-b border-gray-200 mt-6 mb-6">
                                {[["login", "Giriş Yap", "/login"], ["register", "Üye Ol", "/register"]].map(([key, label, path]) => (
                                    <button key={key} type="button" role="tab" aria-selected={mode === key}
                                            onClick={() => navigate(path, { replace: true, state: location.state })}
                                            className={`min-h-[44px] -mb-px border-b-2 text-emph font-semibold transition-colors ${mode === key ? "border-purple-700 text-gray-900" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
                                        {label}
                                    </button>
                                ))}
                            </div>

                            {mode === "login" && (
                                <div role="tabpanel" aria-label="Giriş Yap">
                            {/* Tabs */}
                            <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
                                {LOGIN_TABS.map((t, i) => (
                                    <button key={i} onClick={() => { setLoginTab(i); setLoginStep(0); setLoginErrors({}) }}
                                            className={`flex-1 min-h-[36px] text-body font-medium rounded-md transition-colors ${
                                                loginTab === i ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
                                            }`}>
                                        {t}
                                    </button>
                                ))}
                            </div>


                            {/* ── Şifre ile giriş ────────────────────────────── */}
                            {loginTab === 1 && (
                                <div className="flex flex-col gap-4">
                                    <PhoneInput value={loginPassPhone} onChange={setLoginPassPhone} error={loginErrors.phone?.[0]} id="pass-phone" />
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex justify-between items-center">
                                            <label className="text-meta font-medium text-gray-700">Şifre</label>
                                            <button type="button" onClick={() => setShowForgotPassword(true)}
                                                    className="text-meta font-medium text-purple-700 hover:text-purple-900 transition-colors">Şifremi Unuttum</button>
                                        </div>
                                        <div className="relative">
                                            <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input aria-label="Şifre"
                                                type={loginShowPass ? "text" : "password"}
                                                name="login-password"
                                                autoComplete="current-password"
                                                placeholder="Şifreniz"
                                                value={loginPassword}
                                                onChange={e => setLoginPassword(e.target.value)}
                                                onKeyDown={e => e.key === "Enter" && handlePasswordLogin()}
                                                className="w-full pl-9 pr-10 min-h-[44px] py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-emph text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors"
                                            />
                                            <button aria-label={loginShowPass ? "Şifreyi gizle" : "Şifreyi göster"} type="button" onClick={() => setLoginShowPass(v => !v)}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                {loginShowPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                        </div>
                                        {loginErrors.password && <p className="text-meta font-medium text-red-600">{loginErrors.password[0]}</p>}
                                    </div>
                                    <button onClick={handlePasswordLogin} disabled={loginLoading}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover disabled:opacity-60 text-ink px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Giriş Yap
                                    </button>
                                </div>
                            )}

                            {/* ── SMS: Telefon ───────────────────────────────── */}
                            {loginTab === 0 && loginStep === 0 && (
                                <div className="flex flex-col gap-4">
                                    <PhoneInput value={loginPhone} onChange={setLoginPhone} error={loginErrors.phone?.[0]} id="sms-phone" />
                                    <button onClick={sendLoginOtp} disabled={loginLoading || loginPhone.length !== 10 || !loginPhone.startsWith("5")}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-ink px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Kod Gönder
                                    </button>
                                </div>
                            )}

                            {/* ── SMS: OTP ───────────────────────────────────── */}
                            {loginTab === 0 && loginStep === 1 && (
                                <div className="flex flex-col gap-5">
                                    <div className="text-center">
                                        <CheckCircle size={26} className="text-emerald-500 mx-auto mb-2" />
                                        <p className="text-meta text-gray-600 font-medium">
                                            <span className="font-bold text-gray-800">0{loginPhone}</span> numarasına doğrulama kodu gönderildi.
                                        </p>
                                    </div>
                                    <div className="flex gap-2 justify-center">
                                        {loginOtp.map((digit, i) => (
                                            <input key={i} id={`otp-login-${i}`}
                                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                                   onChange={e => handleLoginOtpChange(i, e.target.value)}
                                                   onKeyDown={e => handleLoginOtpKeyDown(i, e)}
                                                   className="w-11 h-12 text-center text-title font-semibold text-gray-900 bg-white border border-gray-300 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-colors"
                                            />
                                        ))}
                                    </div>
                                    {loginDebugOtp && (
                                        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded">
                                            <span className="text-amber-600 text-meta">🔧</span>
                                            <p className="text-meta text-amber-700">
                                                <span className="font-bold">Test kodu:</span>{" "}
                                                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">{loginDebugOtp}</code>
                                            </p>
                                        </div>
                                    )}
                                    {loginErrors.otp && <p className="text-meta font-medium text-red-600 text-center">{loginErrors.otp[0]}</p>}
                                    <button onClick={verifyLoginOtp} disabled={loginLoading || loginOtp.some(d => !d)}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-ink px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {loginLoading && <RefreshCw size={14} className="animate-spin" />} Giriş Yap
                                    </button>
                                    <div className="flex items-center justify-between text-meta font-medium">
                                        <button onClick={() => setLoginStep(0)} className="text-gray-600 hover:text-gray-900">← Geri</button>
                                        <button onClick={sendLoginOtp} disabled={loginCountdown > 0}
                                                className="flex items-center gap-1 text-gray-600 hover:text-purple-700 disabled:opacity-40">
                                            <RefreshCw size={12} /> {loginCountdown > 0 ? `${loginCountdown}s` : "Yeni kod gönder"}
                                        </button>
                                    </div>
                                </div>
                            )}
                            {/* Sosyal giriş — ana butonun ALTINDA (2026-10-01, Gökay) */}
                            {loginStep === 0 && <GoogleDivider mode="login" googleReady={googleReady} onGoogle={startGoogle} />}
                                </div>
                            )}

                            {mode === "register" && (
                                <div role="tabpanel" aria-label="Üye Ol">
                            <StepBar current={regStep} steps={REG_STEPS} />

                            {/* ── ADIM 1: Bilgiler (manuel + Google birleşik) ── */}
                            {regStep === 0 && (
                                <div className="flex flex-col gap-3.5">

                                    {regGoogleFlow && (
                                        <div className="flex items-center gap-2 px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded">
                                            <CheckCircle size={14} className="text-emerald-500 flex-shrink-0" />
                                            <p className="text-label text-emerald-800 font-medium">
                                                Google ile devam ediyorsunuz — bilgileriniz dolduruldu. Devam etmek için telefon numaranızı girin.
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-meta font-medium text-gray-700">
                                            Ad Soyad <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input aria-label="Ad Soyad"
                                                type="text"
                                                placeholder="Ahmet Yılmaz"
                                                value={regForm.name}
                                                onChange={e => {
                                                    // Türkçe büyük/küçük harf ("ilker" → "İlker") — bkz. PersonFields.jsx
                                                    const val = formatPersonName(e.target.value)
                                                    setRegForm(f => ({ ...f, name: val }))
                                                }}
                                                className={`w-full pl-9 pr-4 min-h-[44px] py-2 bg-white border text-emph text-gray-900 placeholder:text-gray-400 rounded-lg outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors ${
                                                    regErrors.name ? "border-red-400" : "border-gray-300 hover:border-gray-400"
                                                }`}
                                            />
                                        </div>
                                        {regErrors.name && <p className="text-meta font-medium text-red-600 flex items-center gap-1"><AlertCircle size={11}/>{regErrors.name[0]}</p>}
                                    </div>

                                    <PhoneInput value={regForm.phone} onChange={v => setRegForm(f => ({ ...f, phone: v }))} error={regErrors.phone?.[0]} id="reg-phone" />

                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-meta font-medium text-gray-700">
                                            E-posta {!regGoogleFlow && <span className="text-gray-500 font-normal normal-case">(opsiyonel)</span>}
                                        </label>
                                        <div className="relative">
                                            <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input aria-label="E-posta"
                                                type="email"
                                                name="register-email"
                                                autoComplete="off"
                                                placeholder="ornek@mail.com"
                                                value={regForm.email}
                                                disabled={regGoogleFlow}
                                                onChange={e => setRegForm(f => ({ ...f, email: e.target.value }))}
                                                className="w-full pl-9 pr-4 min-h-[44px] py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-emph text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors disabled:opacity-70 disabled:hover:bg-gray-50"
                                            />
                                        </div>
                                        {regGoogleFlow && <p className="text-meta text-gray-500">Google hesabınızdan doğrulanmış olarak alındı.</p>}
                                        {regErrors.email && <p className="text-meta font-medium text-red-600">{regErrors.email[0]}</p>}
                                    </div>

                                    {!regGoogleFlow && (
                                        <>
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-meta font-medium text-gray-700">Şifre <span className="text-gray-500 font-normal normal-case">(opsiyonel)</span></label>
                                                <div className="relative">
                                                    <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input aria-label="Şifre"
                                                        type={regShowPass ? "text" : "password"}
                                                        name="new-password"
                                                        autoComplete="new-password"
                                                        placeholder="En az 6 karakter"
                                                        value={regForm.password}
                                                        onChange={e => setRegForm(f => ({ ...f, password: e.target.value }))}
                                                        className="w-full pl-9 pr-10 min-h-[44px] py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-emph text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors"
                                                    />
                                                    <button aria-label={regShowPass ? "Şifreyi gizle" : "Şifreyi göster"} type="button" onClick={() => setRegShowPass(v => !v)}
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                        {regShowPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                                    </button>
                                                </div>
                                                <p className="text-meta text-gray-500">SMS ile de giriş yapabilirsiniz, şifre zorunlu değil.</p>
                                                {regErrors.password && <p className="text-meta font-medium text-red-600">{regErrors.password[0]}</p>}
                                            </div>

                                            {regForm.password && (
                                                <div className="flex flex-col gap-1.5">
                                                    <label className="text-meta font-medium text-gray-700">Şifre Tekrar</label>
                                                    <div className="relative">
                                                        <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                        <input aria-label="Şifre Tekrar"
                                                            type="password"
                                                            name="new-password-confirm"
                                                            autoComplete="new-password"
                                                            placeholder="Şifrenizi tekrarlayın"
                                                            value={regForm.password_confirmation}
                                                            onChange={e => setRegForm(f => ({ ...f, password_confirmation: e.target.value }))}
                                                            className="w-full pl-9 pr-4 min-h-[44px] py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-emph text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors"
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
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover disabled:opacity-60 text-ink px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {regLoading && <RefreshCw size={14} className="animate-spin" />} Devam Et <ChevronRight size={14} />
                                    </button>

                                    {/* Sosyal kayıt — Devam Et butonunun ALTINDA */}
                                    {!regGoogleFlow && <div className="-mt-1"><GoogleDivider mode="register" googleReady={googleReady} onGoogle={startGoogle} /></div>}

                                    {regGoogleFlow && (
                                        <button onClick={() => { setRegGoogleFlow(false); clearRegFlow() }}
                                                className="text-meta font-medium text-gray-600 hover:text-gray-900 text-center">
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
                                        <p className="text-meta text-gray-600 font-medium">
                                            <span className="font-bold text-gray-800">0{regForm.phone}</span> numarasına doğrulama kodu gönderildi.
                                        </p>
                                    </div>
                                    <div className="flex gap-2 justify-center">
                                        {regOtp.map((digit, i) => (
                                            <input key={i} id={`otp-reg-${i}`}
                                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                                   onChange={e => handleRegOtpChange(i, e.target.value)}
                                                   onKeyDown={e => handleRegOtpKeyDown(i, e)}
                                                   className="w-11 h-12 text-center text-title font-semibold text-gray-900 bg-white border border-gray-300 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-colors"
                                            />
                                        ))}
                                    </div>
                                    {regDebugOtp && (
                                        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded">
                                            <span className="text-amber-600 text-meta">🔧</span>
                                            <p className="text-meta text-amber-700">
                                                <span className="font-bold">Test kodu:</span>{" "}
                                                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">{regDebugOtp}</code>
                                            </p>
                                        </div>
                                    )}
                                    <button onClick={verifyRegisterOtp} disabled={regLoading || regOtp.some(d => !d)}
                                            className="w-full flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-ink px-5 rounded-lg text-emph font-semibold transition-colors">
                                        {regLoading ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle size={14} />} Doğrula
                                    </button>
                                    <div className="flex justify-between text-meta font-medium">
                                        <button onClick={() => setRegStep(0)} className="text-gray-600 hover:text-gray-900 flex items-center gap-1">
                                            <ChevronLeft size={12} /> Geri
                                        </button>
                                        <button onClick={resendRegisterOtp} disabled={regCountdown > 0}
                                                className="flex items-center gap-1 text-gray-600 hover:text-purple-700 disabled:opacity-40">
                                            <RefreshCw size={12} /> {regCountdown > 0 ? `${regCountdown}s` : "Yeni kod gönder"}
                                        </button>
                                    </div>
                                </div>
                            )}
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </main>

            <Footer />

            {showForgotPassword && (
                <ForgotPasswordModal onClose={() => setShowForgotPassword(false)} />
            )}
        </div>
    )
}