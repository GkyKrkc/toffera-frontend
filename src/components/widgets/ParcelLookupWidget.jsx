// W70 Tapu bilgisiyle getir (2026-11-16, Gökay: "emlak satıcıları ellerindeki gayrimenkulü
// girmek için ada/parsel girsin ve haritadan otomatik çağırsın").
//   - "Ada / parsel": TKGM il → ilçe → mahalle + ada + parsel → Getir
//   - "Haritadan seç": haritada parsele tıkla
//   - Sonuç: mahalle ada/parsel, nitelik, alan (m²), pafta, mevkii + parsel sınırı haritada.
//     Parsel toplulaştırma/ifrazla devredilmişse yeni parseller seçilebilir listelenir.
//   - "Bilgileri ilana aktar" → onApply(sonuç). İlan formu bunu features.tapu_bilgisi'ne
//     yazar, konumu (lat/lng) parsel merkezine koyar, uyan alanları (alan m², nitelik) doldurur.
// Veri backend ara katmanından (TkgmController, giriş + istek sınırı). Servis resmi değil;
// hata olursa açık mesaj, form elle devam eder. Ada/parsel İLANDA HERKESE GÖSTERİLMEZ
// (PortfolioItem::visibleFeatures — sahip, admin, kabul etmiş alıcı).
import { useEffect, useMemo, useState } from "react"
import { MapContainer, Polygon, CircleMarker, TileLayer, useMap, useMapEvents } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import { Landmark, Search, MapPinned, Loader2, Check, AlertCircle, ArrowRight, Lock, Satellite, Map as MapIcon } from "lucide-react"
import api from "@/lib/axios"
import Basemap from "@/components/map/Basemap"
import { SATELLITE } from "@/components/map/mapConfig"
import { TURKEY_PROVINCE_CENTERS, TURKEY_CENTER } from "@/data/turkeyProvinceCenters"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"
import { useAuth } from "@/store/AuthContext"

const fmtM2 = n => n == null ? "—" : `${Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} m²`
const norm = s => String(s || "").toLocaleLowerCase("tr-TR").trim()
const DEMO = {
    il: "Kahramanmaraş", ilce: "Dulkadiroğlu", mahalle: "Abbaslar", mahalle_id: 131785, ada: "220", parsel: "1",
    alan_m2: 36735.64, nitelik: "Tarla", mevkii: null, pafta: "N38-A-06-D", aktif: true, center: [37.4024, 37.0233],
    polygon: [[37.40175, 37.02344], [37.40175, 37.02382], [37.40193, 37.02398], [37.4022, 37.02404], [37.40243, 37.0245], [37.40292, 37.02486], [37.40352, 37.02536], [37.40421, 37.02587], [37.40311, 37.02388], [37.40232, 37.02128], [37.40175, 37.02164], [37.40172, 37.02243], [37.40182, 37.02301], [37.40175, 37.02344]],
}

function FitTo({ polygon, center }) {
    const map = useMap()
    useEffect(() => {
        if (polygon?.length) map.fitBounds(polygon, { padding: [18, 18], maxZoom: 18 })
        else if (center) map.setView(center, 16)
    }, [map, JSON.stringify(polygon?.[0]), center?.[0]]) // eslint-disable-line react-hooks/exhaustive-deps
    return null
}
function ClickPick({ enabled, onPick }) {
    useMapEvents({ click: e => enabled && onPick(e.latlng) })
    return null
}

function Select({ id, label, value, onChange, options, disabled, loading }) {
    return (
        <label htmlFor={id} className="block min-w-0">
            <span className="text-label font-medium text-gray-600">{label}</span>
            <select id={id} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
                    className="mt-0.5 w-full h-10 rounded-md border border-gray-200 bg-white px-2 text-body text-gray-900 outline-none focus:border-header disabled:bg-gray-50 disabled:text-gray-400">
                <option value="">{loading ? "Yükleniyor…" : "Seçin"}</option>
                {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
        </label>
    )
}

// 2026-11-17, Gökay: "sol ve sağ sütunlar için ayrı tasarla" — `side` (W71): ~300px yan sütun
// yerleşimi. Seçimler alt alta, ada+parsel yan yana ve Getir tam genişlik, harita daha kısa,
// sonuç iki sütun, açıklama kısa. Geniş hal (W70, ilan formu) değişmedi.
export default function ParcelLookupWidget({ onApply, province, demo = false, applied = null, side = false }) {
    // Parsel sorgusu giriş ister; girişsizken istek HİÇ gönderilmez (401 → site oturumu kapatıp
    // anasayfaya yönlendiriyor, bkz. lib/axios.js). İl/ilçe/mahalle listeleri herkese açık.
    const { isAuthenticated } = useAuth()
    const [mode, setMode] = useState("ada")
    const [lists, setLists] = useState({ il: [], ilce: [], mah: [] })
    const [loadingList, setLoadingList] = useState("")
    const [sel, setSel] = useState({ il: "", ilce: "", mah: "" })
    const [ada, setAda] = useState(""), [parsel, setParsel] = useState("")
    const [result, setResult] = useState(demo ? DEMO : applied)
    const [point, setPoint] = useState(null)
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState("")
    const [done, setDone] = useState(!!applied)
    // 2026-11-16, Gökay: "uydu görünümü de olsun" — Esri World Imagery (PropertyMap ile aynı kaynak).
    const [sat, setSat] = useState(false)

    // 2026-11-16 düzeltme (Gökay: "il, ilçe, mahalle çekmiyor"): `demo` yalnızca ilk açılışta
    // örnek sonucu gösterir; listeler ve sorgular her zaman gerçek (kütüphanede de).
    const load = (key, url) => {
        setLoadingList(key)
        api.get(url).then(r => setLists(l => ({ ...l, [key]: r.data?.data || [] })))
            .catch(e => setErr(e?.response?.status === 401 ? "İl, ilçe ve mahalle listesi alınamadı." : e?.response?.data?.message || "Liste alınamadı, biraz sonra tekrar deneyin."))
            .finally(() => setLoadingList(""))
    }
    useEffect(() => { load("il", "/tkgm/iller") }, []) // eslint-disable-line react-hooks/exhaustive-deps
    // İlan formundaki il ile ön seçim
    useEffect(() => {
        if (sel.il || !province || !lists.il.length) return
        const hit = lists.il.find(x => norm(x.name) === norm(province))
        if (hit) { setSel(s => ({ ...s, il: String(hit.id) })); load("ilce", `/tkgm/ilceler/${hit.id}`) }
    }, [lists.il, province]) // eslint-disable-line react-hooks/exhaustive-deps

    const pickIl = v => { setSel({ il: v, ilce: "", mah: "" }); setLists(l => ({ ...l, ilce: [], mah: [] })); if (v) load("ilce", `/tkgm/ilceler/${v}`) }
    const pickIlce = v => { setSel(s => ({ ...s, ilce: v, mah: "" })); setLists(l => ({ ...l, mah: [] })); if (v) load("mah", `/tkgm/mahalleler/${v}`) }

    const run = (makeReq) => {
        if (!isAuthenticated) { setErr("Parsel sorgusu için giriş yapmanız gerekiyor."); return }
        const req = makeReq()
        setBusy(true); setErr(""); setDone(false)
        req.then(r => setResult(r.data?.data || null))
            .catch(e => { setResult(null); setErr(e?.response?.status === 401 ? "Tapu sorgusu için giriş yapın." : e?.response?.status === 429 ? "Çok sık sorgu yapıldı, bir dakika sonra tekrar deneyin." : e?.response?.data?.message || "Sorgu yapılamadı.") })
            .finally(() => setBusy(false))
    }
    const search = e => {
        e?.preventDefault()
        if (!sel.mah || !ada.trim() || !parsel.trim()) { setErr("Mahalle, ada ve parsel numarasını girin."); return }
        run(() => api.get("/tkgm/parsel", { params: { mahalle_id: sel.mah, ada: ada.trim(), parsel: parsel.trim() } }))
    }
    const pickOnMap = ll => {
        setPoint([ll.lat, ll.lng])
        run(() => api.get("/tkgm/parsel-nokta", { params: { lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6) } }))
    }

    const startCenter = useMemo(() => {
        const name = lists.il.find(x => String(x.id) === sel.il)?.name || province
        return (name && TURKEY_PROVINCE_CENTERS[name]) || TURKEY_CENTER
    }, [sel.il, province, lists.il])
    const shown = result
    const apply = r => { onApply?.(r); setDone(true) }

    return (
        <WidgetShell icon={Landmark} tone="slate" title="Tapu bilgisiyle getir" headingLevel="h3"
                     aside={side ? null : <span className="text-label text-gray-400">TKGM parsel sorgu</span>}>
            <p className="text-meta text-gray-600 leading-relaxed -mt-0.5 mb-2.5">
                {side ? "Ada/parsel girin ya da haritada tıklayın." : "Ada ve parsel numarasını yazın ya da haritada parsele tıklayın; alan, nitelik ve konum otomatik gelsin."}
            </p>

            <div role="tablist" aria-label="Sorgu yöntemi" className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-gray-100 mb-3">
                {[["ada", Search, "Ada / parsel"], ["harita", MapPinned, "Haritadan seç"]].map(([k, I, l]) => (
                    <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setErr("") }}
                            className={`h-8 rounded-md flex items-center justify-center gap-1.5 text-meta font-semibold transition-colors ${mode === k ? "bg-header text-white" : "text-gray-600 hover:text-ink"}`}>
                        <I size={14} aria-hidden="true" /> {l}
                    </button>
                ))}
            </div>

            {mode === "ada" && (
                <form onSubmit={search} className="space-y-2">
                    <div className={`grid grid-cols-1 gap-2 ${side ? "" : "sm:grid-cols-3"}`}>
                        <Select id="tkgm-il" label="İl" value={sel.il} onChange={pickIl} options={lists.il} loading={loadingList === "il"} />
                        <Select id="tkgm-ilce" label="İlçe" value={sel.ilce} onChange={pickIlce} options={lists.ilce} disabled={!sel.il} loading={loadingList === "ilce"} />
                        <Select id="tkgm-mah" label="Mahalle / köy" value={sel.mah} onChange={v => setSel(s => ({ ...s, mah: v }))} options={lists.mah} disabled={!sel.ilce} loading={loadingList === "mah"} />
                    </div>
                    <div className={`grid gap-2 items-end ${side ? "grid-cols-2" : "grid-cols-[1fr_1fr_auto]"}`}>
                        <label className="block"><span className="text-label font-medium text-gray-600">Ada</span>
                            <input inputMode="numeric" value={ada} onChange={e => setAda(e.target.value.replace(/\D/g, ""))} placeholder="ör. 220"
                                   className="mt-0.5 w-full h-10 rounded-md border border-gray-200 px-3 text-body tabular-nums outline-none focus:border-header" /></label>
                        <label className="block"><span className="text-label font-medium text-gray-600">Parsel</span>
                            <input inputMode="numeric" value={parsel} onChange={e => setParsel(e.target.value.replace(/\D/g, ""))} placeholder="ör. 1"
                                   className="mt-0.5 w-full h-10 rounded-md border border-gray-200 px-3 text-body tabular-nums outline-none focus:border-header" /></label>
                        <button type="submit" disabled={busy}
                                className={`h-10 px-4 rounded-md bg-brand hover:bg-brand-hover text-ink text-meta font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 ${side ? "col-span-2" : ""}`}>
                            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Search size={14} aria-hidden="true" />} Getir
                        </button>
                    </div>
                </form>
            )}

            {/* 2026-11-16: yükseklik artırıldı (harita modu 380px, ada/parsel modu 300px). */}
            <div className={`relative mt-3 rounded-lg overflow-hidden border border-gray-200 ${mode === "harita" ? (side ? "h-[280px]" : "h-[380px]") + " cursor-crosshair" : (side ? "h-[200px]" : "h-[300px]")}`}>
                <MapContainer center={shown?.center || startCenter} zoom={shown?.center ? 16 : 12} scrollWheelZoom={mode === "harita"} className="w-full h-full">
                    {sat ? <TileLayer url={SATELLITE.tiles[0]} attribution={SATELLITE.attribution} maxZoom={19} /> : <Basemap key="base" />}
                    <ClickPick enabled={mode === "harita" && !busy} onPick={pickOnMap} />
                    {shown?.polygon && <Polygon positions={shown.polygon} pathOptions={sat ? { color: "#facc15", weight: 3, fillColor: "#facc15", fillOpacity: .2 } : { color: "#111111", weight: 2, fillColor: "#facc15", fillOpacity: .35 }} />}
                    {point && !shown?.polygon && <CircleMarker center={point} radius={6} pathOptions={{ color: "#111111", fillColor: "#facc15", fillOpacity: 1 }} />}
                    <FitTo polygon={shown?.polygon} center={shown?.center} />
                </MapContainer>
                <div role="radiogroup" aria-label="Harita görünümü" className="absolute right-2 top-2 z-[400] flex p-0.5 rounded-md bg-white/95 shadow">
                    {[[false, MapIcon, "Harita"], [true, Satellite, "Uydu"]].map(([v, I, l]) => (
                        <button key={l} type="button" role="radio" aria-checked={sat === v} onClick={e => { e.stopPropagation(); setSat(v) }}
                                className={`h-7 px-2 rounded flex items-center gap-1 text-label font-semibold transition-colors ${sat === v ? "bg-header text-white" : "text-gray-600 hover:text-ink"}`}>
                            <I size={12} aria-hidden="true" /> {l}
                        </button>
                    ))}
                </div>
                {mode === "harita" && !shown && !busy && (
                    <span className="pointer-events-none absolute left-2 bottom-2 z-[400] rounded-full bg-white/95 shadow px-3 py-1 text-label font-semibold text-gray-700">Yakınlaştırıp parselin üzerine tıklayın</span>
                )}
                {busy && <span className="absolute inset-0 z-[400] bg-white/50 flex items-center justify-center"><Loader2 size={22} className="animate-spin text-ink" aria-label="Sorgulanıyor" /></span>}
            </div>

            {err && <p role="alert" className="mt-2.5 flex items-start gap-1.5 text-meta text-red-600"><AlertCircle size={14} className="shrink-0 mt-px" aria-hidden="true" /> {err}</p>}

            {shown && (
                <div className="mt-3 rounded-lg border border-gray-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                            <b className="block text-emph font-semibold text-gray-900">{shown.mahalle} · {shown.ada}/{shown.parsel}</b>
                            <span className="block text-label text-gray-500">{[shown.ilce, shown.il].filter(Boolean).join(", ")}</span>
                        </div>
                        {!shown.aktif && <span className="shrink-0 rounded-full bg-gray-100 text-gray-600 text-label font-semibold px-2 py-0.5">Eski parsel</span>}
                    </div>
                    <dl className={`mt-2.5 grid grid-cols-2 gap-1.5 ${side ? "" : "sm:grid-cols-4"}`}>
                        {[["Nitelik", shown.nitelik], ["Alan", fmtM2(shown.alan_m2)], ["Pafta", shown.pafta], ["Mevkii", shown.mevkii]].map(([l, v]) => (
                            <div key={l} className="rounded-md bg-gray-50 px-2.5 py-1.5 min-w-0">
                                <dt className="text-label text-gray-500">{l}</dt>
                                <dd className="text-meta font-semibold text-gray-900 truncate tabular-nums">{v || "—"}</dd>
                            </div>
                        ))}
                    </dl>
                    {shown.devredildi?.parseller?.length > 0 && (
                        <div className="mt-2.5 rounded-md bg-brand-soft p-2.5">
                            <p className="text-meta text-gray-800"><b>Bu parsel artık geçerli değil.</b> {shown.devredildi.sebep}</p>
                            <p className="mt-1 text-label text-gray-600">Mülkünüzün bulunduğu yeni parseli seçin:</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {shown.devredildi.parseller.map(p => (
                                    <button key={`${p.ada}/${p.parsel}`} type="button" onClick={() => setResult(p)}
                                            className="h-8 px-2.5 rounded-md bg-white border border-gray-200 hover:border-ink text-label font-semibold text-gray-800 flex items-center gap-1">
                                        {p.ada}/{p.parsel} · {fmtM2(p.alan_m2)} <ArrowRight size={11} aria-hidden="true" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {onApply && (shown.aktif || !shown.devredildi) && (
                        <button type="button" onClick={() => apply(shown)}
                                className={`mt-3 w-full h-10 rounded-lg flex items-center justify-center gap-1.5 text-meta font-bold transition-colors ${done ? "bg-green-50 text-green-700" : "bg-brand hover:bg-brand-hover text-ink"}`}>
                            {done ? <><Check size={14} aria-hidden="true" /> İlana aktarıldı</> : <>Bilgileri ilana aktar <ArrowRight size={14} aria-hidden="true" /></>}
                        </button>
                    )}
                </div>
            )}

            <p className="mt-2.5 flex items-start gap-1.5 text-label text-gray-500 leading-relaxed">
                <Lock size={12} className="shrink-0 mt-px" aria-hidden="true" />
                Ada/parsel ilanda herkese gösterilmez; yalnızca teklifi kabul eden alıcı görür. Sorgu, sahipliği kanıtlamaz.
            </p>
        </WidgetShell>
    )
}
