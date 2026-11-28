import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ExternalLink, ImagePlus, Loader2, Store } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"

// 2026-11-28, Gökay: Hesabım › Mağaza Sayfam — satıcının teklifmeydani.com/satici/{adres} sayfasını düzenlediği yer.
// İş iletişim bilgileri giriş telefonundan ayrıdır: yalnızca buraya yazılanlar mağaza sayfasında görünür.
const input = "w-full h-10 px-3 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-body text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
const SOCIAL = [["website", "Web sitesi", "https://"], ["instagram", "Instagram", "https://instagram.com/…"], ["facebook", "Facebook", "https://facebook.com/…"], ["youtube", "YouTube", "https://youtube.com/…"], ["x", "X (Twitter)", "https://x.com/…"]]

export default function StoreSettings() {
    const toast = useToast()
    const [d, setD] = useState(null)
    const [saving, setSaving] = useState(false)
    const [uploading, setUploading] = useState(null)
    const coverRef = useRef(null), logoRef = useRef(null)

    useEffect(() => { api.get("/my-store").then(r => setD({ ...r.data.data, store_social: r.data.data.store_social || {} })).catch(() => setD(false)) }, [])
    const set = (k, v) => setD(x => ({ ...x, [k]: v }))
    const setSocial = (k, v) => setD(x => ({ ...x, store_social: { ...x.store_social, [k]: v } }))

    const save = async e => {
        e.preventDefault(); setSaving(true)
        try {
            const r = await api.put("/my-store", { store_slug: d.slug, store_about: d.store_about, store_phone: d.store_phone, store_email: d.store_email, store_social: d.store_social })
            setD({ ...r.data.data, store_social: r.data.data.store_social || {} }); toast({ message: r.data.message })
        } catch (err) {
            const errs = err.response?.data?.errors
            toast({ message: errs ? Object.values(errs).flat()[0] : (err.response?.data?.message || "Kaydedilemedi."), type: "error" })
        } finally { setSaving(false) }
    }
    const upload = async (type, file) => {
        if (!file) return
        setUploading(type)
        try {
            const fd = new FormData(); fd.append("type", type); fd.append("image", file)
            const r = await api.post("/my-store/image", fd)
            setD(x => ({ ...x, cover_url: r.data.data.cover_url, logo_url: r.data.data.logo_url })); toast({ message: r.data.message })
        } catch (err) { toast({ message: err.response?.data?.message || "Yüklenemedi.", type: "error" }) }
        finally { setUploading(null) }
    }

    if (d === null) return <div className="flex justify-center py-10"><Loader2 className="animate-spin text-gray-400" /></div>
    if (d === false) return <p className="text-body text-gray-600">Mağaza ayarları yüklenemedi.</p>

    return (
        <form onSubmit={save} className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-emph font-semibold text-gray-900 flex items-center gap-2"><Store size={16} className="text-gray-400" /> Mağaza Sayfam</h2>
                    <p className="text-meta text-gray-500 mt-0.5">Firmanızın Teklif Meydanı'ndaki tanıtım sayfası: kapak, logo, tanıtım, iletişim ve tüm vitrin ilanlarınız.</p>
                </div>
                <Link to={d.url} target="_blank" className="h-9 px-3 inline-flex items-center gap-1.5 rounded-md bg-ink text-brand text-meta font-bold"><ExternalLink size={14} /> Sayfamı gör</Link>
            </div>
            {!d.is_seller && <p className="rounded-md bg-amber-50 text-amber-900 text-meta p-3">Mağaza sayfanız, onaylı ilk ilanınız yayınlanınca herkese açılır.</p>}

            {/* Kapak + logo */}
            <div className="rounded-lg border border-gray-200 overflow-hidden">
                <div className="relative aspect-[16/5] min-h-[110px] bg-gradient-to-br from-header to-ink">
                    {d.cover_url && <img src={d.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                    <button type="button" onClick={() => coverRef.current?.click()} className="absolute right-3 bottom-3 h-8 px-3 inline-flex items-center gap-1.5 rounded-md bg-white/95 hover:bg-white text-meta font-semibold text-gray-800 shadow">
                        {uploading === "cover" ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Kapak görseli
                    </button>
                    <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={e => { upload("cover", e.target.files?.[0]); e.target.value = "" }} />
                </div>
                <div className="flex items-center gap-3 px-4 py-3">
                    <button type="button" onClick={() => logoRef.current?.click()} className="relative w-16 h-16 rounded-lg border-2 border-dashed border-gray-300 hover:border-gray-500 overflow-hidden flex items-center justify-center text-gray-400 shrink-0" aria-label="Logo yükle">
                        {d.logo_url ? <img src={d.logo_url} alt="" className="w-full h-full object-cover" /> : uploading === "logo" ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={18} />}
                    </button>
                    <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={e => { upload("logo", e.target.files?.[0]); e.target.value = "" }} />
                    <p className="text-meta text-gray-500">Logo (kare önerilir) ve kapak görseli (geniş, 1600×500 önerilir). En fazla 8 MB.</p>
                </div>
            </div>

            <label className="block">
                <span className="text-meta font-semibold text-gray-700">Sayfa adresi</span>
                <span className="mt-1 flex items-center rounded-md border border-gray-300 bg-gray-50 overflow-hidden focus-within:ring-2 focus-within:ring-purple-500/20 focus-within:border-purple-500">
                    <span className="px-3 text-meta text-gray-500 whitespace-nowrap">teklifmeydani.com/satici/</span>
                    <input value={d.slug || ""} onChange={e => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} className="flex-1 h-10 px-2 bg-white text-body outline-none" />
                </span>
            </label>

            <label className="block">
                <span className="text-meta font-semibold text-gray-700">Hakkımızda</span>
                <textarea rows={5} maxLength={3000} value={d.store_about || ""} onChange={e => set("store_about", e.target.value)}
                          placeholder="Firmanızı tanıtın: kaç yıldır hizmet verdiğiniz, uzmanlık alanlarınız, sunduğunuz garantiler…" className={`${input} h-auto py-2`} />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
                <label className="block"><span className="text-meta font-semibold text-gray-700">İş telefonu</span>
                    <input value={d.store_phone || ""} onChange={e => set("store_phone", e.target.value)} placeholder="0 (344) 000 00 00" className={`${input} mt-1`} /></label>
                <label className="block"><span className="text-meta font-semibold text-gray-700">İş e-postası</span>
                    <input type="email" value={d.store_email || ""} onChange={e => set("store_email", e.target.value)} placeholder="info@firmaniz.com" className={`${input} mt-1`} /></label>
                <label className="block"><span className="text-meta font-semibold text-gray-700">WhatsApp hattı</span>
                    <input value={d.store_social?.whatsapp || ""} onChange={e => setSocial("whatsapp", e.target.value)} placeholder="05XX XXX XX XX" className={`${input} mt-1`} /></label>
                {SOCIAL.map(([k, label, ph]) => (
                    <label key={k} className="block"><span className="text-meta font-semibold text-gray-700">{label}</span>
                        <input value={d.store_social?.[k] || ""} onChange={e => setSocial(k, e.target.value)} placeholder={ph} className={`${input} mt-1`} /></label>
                ))}
            </div>
            <p className="text-label text-gray-500">Yalnızca burada girdiğiniz iletişim bilgileri mağaza sayfanızda görünür; giriş telefonunuz gösterilmez. Konum, <b>Adreslerim</b>'deki varsayılan adresinizden alınır.</p>

            <div className="flex justify-end">
                <button type="submit" disabled={saving} className="h-10 px-5 rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-semibold inline-flex items-center gap-2 disabled:opacity-60">
                    {saving && <Loader2 size={14} className="animate-spin" />} Kaydet
                </button>
            </div>
        </form>
    )
}
