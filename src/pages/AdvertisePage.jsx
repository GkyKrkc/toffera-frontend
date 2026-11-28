// ─────────────────────────────────────────────────────────────
// AdvertisePage.jsx — /reklam-ver
//
// 2026-10-07, Gökay: "boş reklam alanlarında buraya reklam verebilirsiniz
// diyerek, tıklandığında reklam formuna yönlendirebiliriz". Boş alanlardaki
// bağlantı ?alan=<yerleşim>&il=<il> ile gelir, form bunlarla ön-doldurulur.
// Başvuru → POST /api/ad-inquiries (backend AdInquiry), admin panelde
// İçerik Yönetimi › Reklam Başvuruları.
// ─────────────────────────────────────────────────────────────
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useState, useEffect } from "react"
import { Link, useSearchParams, useNavigate } from "react-router-dom"
import { Send, Loader2, CheckCircle2, MapPin, Target, BarChart3, LayoutGrid, User, Mail, Building2, AlertCircle } from "lucide-react"
import { PhoneInput, validatePhone, toPhoneDigits, formatPersonName, validatePersonName, validateEmail } from "@/components/forms/PersonFields.jsx"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import LegalDocumentModal from "@/components/legal/LegalDocumentModal.jsx"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"
import { TURKEY_PROVINCE_CENTERS } from "@/data/turkeyProvinceCenters"
import api from "@/lib/axios"
import { AdPlacementsWidget } from "@/components/widgets/Placed.jsx"

const TURKEY_PROVINCES = Object.keys(TURKEY_PROVINCE_CENTERS)

// Backend AdCampaign::PLACEMENTS ile aynı anahtarlar.
const PLACEMENTS = [
    { key: "home_sidebar",  label: "Anasayfa yan sütun",     size: "300×250", hint: "Siteye giren herkesin ilk gördüğü sayfa" },
    { key: "list_inline",   label: "Talep listeleri arası",  size: "728×90",  hint: "Anasayfa, pazaryeri ve il sayfalarında" },
    { key: "page_top",      label: "İl sayfası üst bandı",   size: "1170×80", hint: "Şehir talepleri sayfasının en üstünde" },
    { key: "demand_detail", label: "Talep detay sayfası",    size: "300×250", hint: "Alıcının talebini inceleyen satıcılara" },
]
// Backend AdInquiry::BUDGETS ile aynı anahtarlar.
const BUDGETS = [
    ["under_1k", "1.000 ₺ altı"], ["1k_5k", "1.000 – 5.000 ₺"], ["5k_15k", "5.000 – 15.000 ₺"],
    ["over_15k", "15.000 ₺ üzeri"], ["unknown", "Henüz belli değil"],
]
const WHY = [
    { icon: Target,   title: "Tam aradığı anda",  text: "Alıcılar burada ne almak istediğini zaten yazmış oluyor." },
    { icon: MapPin,   title: "İlinize özel",      text: "Reklamınız sadece seçtiğiniz ilin sayfalarında ve taleplerinde çıkabilir." },
    { icon: BarChart3, title: "Ölçülebilir",      text: "Gösterim ve tıklama sayılarınızı düzenli olarak paylaşırız." },
]

const field = "w-full min-h-[44px] px-3 py-2 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 text-emph text-gray-900 rounded-lg outline-none transition-colors placeholder:text-gray-400"
const label = "block text-meta font-medium text-gray-700 mb-1.5"
// Kayıt panelindeki ikonlu alanlarla aynı ölçü/stil (bkz. AuthPage.jsx).
const iconField = "w-full pl-9 pr-4 min-h-[44px] py-2 bg-white border text-emph text-gray-900 placeholder:text-gray-400 rounded-lg outline-none focus:ring-2 focus:ring-purple-200 focus:border-purple-500 transition-colors"

export default function AdvertisePage() {
    const navigate = useNavigate() // 2026-11-27: sayfa şeridi "Geri dön"
    usePageTitle("Reklam Ver")
    const { user } = useAuth()
    const [params] = useSearchParams()
    const preAlan = PLACEMENTS.some(p => p.key === params.get("alan")) ? params.get("alan") : null
    const preIl = TURKEY_PROVINCES.includes(params.get("il")) ? params.get("il") : ""

    const [form, setForm] = useState({
        name: "", company: "", phone: "", email: "", city: preIl,
        placements: preAlan ? [preAlan] : [], budget_range: "", message: "", kvkk: false, website: "",
    })
    const [errors, setErrors] = useState({})
    const [sending, setSending] = useState(false)
    const [done, setDone] = useState(null)
    const [legalOpen, setLegalOpen] = useState(false)

    // Giriş yapmış kullanıcı: ad / telefon / e-posta hazır gelsin.
    useEffect(() => {
        if (!user) return
        setForm(f => ({ ...f, name: f.name || user.name || "", phone: f.phone || toPhoneDigits(user.phone), email: f.email || user.email || "" }))
    }, [user])

    const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: null })) }
    const togglePlacement = k => set("placements", form.placements.includes(k) ? form.placements.filter(x => x !== k) : [...form.placements, k])

    const submit = async e => {
        e.preventDefault()
        // Kurallar kayıt paneliyle aynı — bkz. components/forms/PersonFields.jsx
        const errs = {}
        const nameErr = validatePersonName(form.name); if (nameErr) errs.name = nameErr
        const phoneErr = validatePhone(form.phone); if (phoneErr) errs.phone = phoneErr
        const emailErr = validateEmail(form.email); if (emailErr) errs.email = emailErr
        if (!form.kvkk) errs.kvkk = "Devam etmek için KVKK Aydınlatma Metni'ni onaylayın."
        setErrors(errs)
        if (Object.keys(errs).length) return
        setSending(true)
        try {
            const res = await api.post("/ad-inquiries", {
                ...form, name: form.name.trim(), email: form.email.trim() || null,
                phone: "0" + form.phone, // kayıt paneliyle aynı biçim: 05XXXXXXXXX
                city: form.city || null, budget_range: form.budget_range || null,
                source: preAlan ? `${preAlan}${preIl ? ` / ${preIl}` : ""}` : null,
            })
            setDone(res.data?.message || "Başvurunuz alındı.")
            window.scrollTo({ top: 0, behavior: "smooth" })
        } catch (err) {
            const be = err.response?.data?.errors
            if (be) setErrors(Object.fromEntries(Object.entries(be).map(([k, v]) => [k.split(".")[0], v[0]])))
            else setErrors({ form: err.response?.status === 429 ? "Çok fazla deneme yapıldı, lütfen bir dakika sonra tekrar deneyin." : (err.response?.data?.message || "Gönderilemedi, lütfen tekrar deneyin.") })
        } finally {
            setSending(false)
        }
    }

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <main className={`max-w-[1000px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-12 flex-1`}>
                <PageStrip onBack={() => navigate(-1)} title="Reklam ver" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Tanıtım */}
                    <section className="lg:col-span-5 space-y-4">
                        <div className="rounded-lg p-6 bg-brand text-ink shadow-sm relative overflow-hidden">
                            <span aria-hidden="true" className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-white/25" />
                            <p className="text-meta font-semibold text-ink/70">Reklam ver</p>
                            <h1 className="text-[24px] font-extrabold leading-tight mt-2">İşletmenizi, alıcılar tam ararken gösterin</h1>
                            <p className="text-body text-ink/75 mt-3 leading-relaxed">
                                Teklif Meydanı'nda alıcılar ne almak istediklerini yazar, satıcılar teklif verir. Reklamınız bu sayfalarda,
                                ilinizdeki alıcılara görünür.
                            </p>
                        </div>
                        <div className="bg-white rounded-lg shadow-sm divide-y divide-gray-100">
                            {WHY.map(w => (
                                <div key={w.title} className="flex gap-3 p-4">
                                    <span className="w-9 h-9 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center shrink-0"><w.icon size={16} /></span>
                                    <div>
                                        <p className="text-body font-semibold text-gray-900">{w.title}</p>
                                        <p className="text-meta text-gray-500 mt-0.5 leading-relaxed">{w.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                        {/* 2026-11-17: W45 reklam alanları özeti. */}
                        <AdPlacementsWidget />
                    </section>

                    {/* Form */}
                    <section className="lg:col-span-7">
                        <div className="bg-white rounded-lg shadow-sm p-5 sm:p-6">
                            {done ? (
                                <div className="text-center py-10">
                                    <CheckCircle2 size={44} className="text-emerald-500 mx-auto" />
                                    <h2 className="text-[18px] font-semibold text-gray-900 mt-3">Teşekkürler!</h2>
                                    <p className="text-body text-gray-600 mt-1.5 max-w-sm mx-auto">{done}</p>
                                    <Link to="/" className="inline-flex mt-6 min-h-[42px] items-center px-5 rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-semibold transition-colors">
                                        Anasayfaya dön
                                    </Link>
                                </div>
                            ) : (
                                <form onSubmit={submit} noValidate className="space-y-4">
                                    <div>
                                        <h2 className="text-[17px] font-semibold text-gray-900">Reklam başvurusu</h2>
                                        <p className="text-body text-gray-500 mt-0.5">Formu doldurun, size fiyat ve uygun alanlarla dönelim.</p>
                                    </div>

                                    {/* Bot tuzağı — gerçek kullanıcılar görmez. */}
                                    <input type="text" name="website" value={form.website} onChange={e => set("website", e.target.value)}
                                           tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] w-px h-px opacity-0" />

                                    {/* Ad / telefon / e-posta — kayıt panelindeki alanlarla aynı görünüm ve kurallar. */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="ad-name" className="text-meta font-medium text-gray-700">Ad Soyad <span className="text-red-500">*</span></label>
                                            <div className="relative">
                                                <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input id="ad-name" type="text" placeholder="Ahmet Yılmaz" autoComplete="name" maxLength={100}
                                                       value={form.name} onChange={e => set("name", formatPersonName(e.target.value))} aria-invalid={!!errors.name}
                                                       className={`${iconField} ${errors.name ? "border-red-400" : "border-gray-300 hover:border-gray-400"}`} />
                                            </div>
                                            {errors.name && <p className="text-meta font-medium text-red-600 flex items-center gap-1"><AlertCircle size={11} />{errors.name}</p>}
                                        </div>
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="ad-company" className="text-meta font-medium text-gray-700">Firma adı <span className="text-gray-500 font-normal">(opsiyonel)</span></label>
                                            <div className="relative">
                                                <Building2 size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input id="ad-company" type="text" placeholder="Yıldız Otomotiv" autoComplete="organization" maxLength={150}
                                                       value={form.company} onChange={e => set("company", e.target.value)}
                                                       className={`${iconField} border-gray-300 hover:border-gray-400`} />
                                            </div>
                                        </div>
                                        <PhoneInput id="ad-phone" required value={form.phone} onChange={v => set("phone", v)} error={errors.phone} />
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="ad-email" className="text-meta font-medium text-gray-700">E-posta <span className="text-gray-500 font-normal">(opsiyonel)</span></label>
                                            <div className="relative">
                                                <Mail size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                <input id="ad-email" type="email" placeholder="ornek@mail.com" autoComplete="email" maxLength={150}
                                                       value={form.email} onChange={e => set("email", e.target.value.trim())} aria-invalid={!!errors.email}
                                                       className={`${iconField} ${errors.email ? "border-red-400" : "border-gray-300 hover:border-gray-400"}`} />
                                            </div>
                                            {errors.email && <p className="text-meta font-medium text-red-600 flex items-center gap-1"><AlertCircle size={11} />{errors.email}</p>}
                                        </div>
                                    </div>

                                    <div>
                                        <label htmlFor="ad-city" className={label}>Hangi ilde reklam vermek istiyorsunuz?</label>
                                        <select id="ad-city" className={field} value={form.city} onChange={e => set("city", e.target.value)}>
                                            <option value="">Tüm Türkiye</option>
                                            {[...TURKEY_PROVINCES].sort((a, b) => a.localeCompare(b, "tr")).map(il => <option key={il} value={il}>{il}</option>)}
                                        </select>
                                    </div>

                                    <fieldset>
                                        <legend className={label}>İlgilendiğiniz alanlar</legend>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {PLACEMENTS.map(p => {
                                                const on = form.placements.includes(p.key)
                                                return (
                                                    <button key={p.key} type="button" onClick={() => togglePlacement(p.key)} aria-pressed={on}
                                                            className={`text-left p-3 rounded-md border transition-colors ${on ? "border-purple-600 bg-purple-50" : "border-gray-200 hover:border-gray-300"}`}>
                                                        <span className="flex items-center gap-1.5 text-body font-semibold text-gray-900"><LayoutGrid size={13} className={on ? "text-purple-700" : "text-gray-400"} /> {p.label}</span>
                                                        <span className="block text-label text-gray-500 mt-0.5">{p.size} · {p.hint}</span>
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </fieldset>

                                    <div>
                                        <label htmlFor="ad-budget" className={label}>Aylık bütçe</label>
                                        <select id="ad-budget" className={field} value={form.budget_range} onChange={e => set("budget_range", e.target.value)}>
                                            <option value="">Seçin (isteğe bağlı)</option>
                                            {BUDGETS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                        </select>
                                    </div>

                                    <div>
                                        <label htmlFor="ad-message" className={label}>Mesajınız</label>
                                        <textarea id="ad-message" rows={3} maxLength={2000} className={`${field} resize-y`} value={form.message} onChange={e => set("message", e.target.value)}
                                                  placeholder="Ne tanıtmak istediğinizi, kampanya tarihlerini vb. yazabilirsiniz." />
                                    </div>

                                    <div>
                                        <label className="flex items-start gap-2.5 text-body text-gray-600 cursor-pointer">
                                            <input type="checkbox" checked={form.kvkk} onChange={e => set("kvkk", e.target.checked)} className="mt-0.5 w-4 h-4 accent-purple-700 shrink-0" />
                                            <span>
                                                <button type="button" onClick={() => setLegalOpen(true)} className="font-semibold text-purple-700 hover:underline">KVKK Aydınlatma Metni</button>'ni
                                                okudum; başvurum için benimle iletişime geçilmesini kabul ediyorum.
                                            </span>
                                        </label>
                                        {errors.kvkk && <p className="text-meta text-red-600 mt-1 pl-6">{errors.kvkk}</p>}
                                    </div>

                                    {errors.form && <p className="text-body font-medium text-red-600">{errors.form}</p>}

                                    <button type="submit" disabled={sending}
                                            className="w-full flex items-center justify-center gap-2 min-h-[46px] bg-brand hover:bg-brand-hover disabled:opacity-60 text-ink rounded-lg text-[13.5px] font-semibold shadow-sm transition-colors">
                                        {sending ? <><Loader2 size={15} className="animate-spin" /> Gönderiliyor...</> : <><Send size={15} /> Başvuruyu gönder</>}
                                    </button>
                                </form>
                            )}
                        </div>
                    </section>
                </div>
            </main>
            <Footer />
            {legalOpen && <LegalDocumentModal type="kvkk_disclosure" onClose={() => setLegalOpen(false)} />}
        </div>
    )
}
