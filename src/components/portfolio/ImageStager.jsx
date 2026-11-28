import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Crop, FileImage, Loader2, RotateCcw, RotateCw, Sparkles, Undo2, X, ZoomIn } from "lucide-react"
import api from "@/lib/axios"
import { ASPECTS, DEFAULT_EDIT, clampEdit, cropRect, isEdited, loadImage, processImageForUpload, rotatedCanvas } from "@/lib/imageProcess"

// 2026-11-27, Gökay: fotoğraflar yüklenmeden önce hazırlık penceresi. Seçilen her fotoğraf gerçek
// oranıyla önizlenir; "Kırp" ile seçilen oranda çerçeve içinde sürüklenir, yakınlaştırılır, 90° döndürülür.
// Dokunulmayan fotoğraf ORİJİNAL ORANIYLA yüklenir (kırpma isteğe bağlı; oran: Orijinal/4:3/1:1/16:9).
// Yükle'de hepsi uzun kenarı en fazla 1600px + filigran
// olarak işlenir (lib/imageProcess). Tarayıcının açamadığı (ör. HEIC) dosyalar olduğu gibi gider.
//
// 2026-11-27: "İyileştir" — admin panelde fotoğraf iyileştirme açıksa (GET /image-enhance/config) her
// fotoğrafta yapay zekâ ile netleştirme/büyütme düğmesi; kısa kenarı eşikten küçük olanlar
// "Düşük çözünürlük" diye işaretlenir. Sağlayıcı sunucuda seçilir (ImageEnhanceService).
//
// Kullanım: <ImageStager files={File[]} onCancel={() => …} onConfirm={async (files) => …} />

let seq = 0

export default function ImageStager({ files, onCancel, onConfirm, title = "Fotoğrafları hazırla" }) {
    const [items, setItems] = useState(() => files.map(file => ({ id: ++seq, file, img: null, error: false, edit: DEFAULT_EDIT, thumb: null })))
    const [editing, setEditing] = useState(null) // düzenlenen öğenin id'si
    const [busy, setBusy] = useState(false)
    const [progress, setProgress] = useState(0)
    const [enhCfg, setEnhCfg] = useState(null) // { enabled, min_side, remaining, daily_limit }
    const [enhError, setEnhError] = useState("")
    const urls = useRef([])

    useEffect(() => {
        api.get("/image-enhance/config").then(r => setEnhCfg(r.data)).catch(() => {})
    }, [])
    // KVKK md.9: fotoğraf yurt dışındaki sağlayıcıya gidebileceği için ilk kullanımda açık rıza alınır
    // (bu tarayıcıda bir kez; KVKK Aydınlatma Metni'nde "Fotoğraf iyileştirme" bölümü).
    const CONSENT_KEY = "tm_enhance_consent_v1"
    const [askConsent, setAskConsent] = useState(null) // bekleyen işlem: () => void
    const hasConsent = () => { try { return localStorage.getItem(CONSENT_KEY) === "1" } catch { return false } }
    const withConsent = fn => (hasConsent() ? fn() : setAskConsent(() => fn))
    const lowRes = it => !!(enhCfg?.enabled && it.img && Math.min(it.img.naturalWidth, it.img.naturalHeight) < (enhCfg.min_side || 1000))
    const enhancing = items.some(it => it.enhancing)
    const canEnhance = !!enhCfg?.enabled && (enhCfg.remaining == null || enhCfg.remaining > 0)

    // Fotoğrafı sunucuya gönderip iyileştirilmiş halini alır; kırpma ayarı korunur (oranlar aynı).
    async function enhance(id) {
        const it = items.find(x => x.id === id)
        if (!it?.img || it.enhancing) return
        setEnhError("")
        patch(id, { enhancing: true })
        try {
            // Maliyet/hız: kısa kenarı 1280'i aşan resim önce küçültülür (çıktı zaten büyütülür).
            const k = Math.min(1, 1280 / Math.max(it.img.naturalWidth, it.img.naturalHeight))
            const c = document.createElement("canvas")
            c.width = Math.round(it.img.naturalWidth * k)
            c.height = Math.round(it.img.naturalHeight * k)
            c.getContext("2d").drawImage(it.img, 0, 0, c.width, c.height)
            const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.92))
            const fd = new FormData()
            fd.append("image", blob, "foto.jpg")
            const res = await api.post("/image-enhance", fd, { responseType: "blob", timeout: 150000 })
            const file = new File([res.data], it.file.name.replace(/\.[^.]+$/, "") + "-iyilestirildi.jpg", { type: res.data.type || "image/jpeg" })
            const img = await loadImage(file)
            const left = Number(res.headers?.["x-enhance-remaining"])
            if (!Number.isNaN(left)) setEnhCfg(c0 => (c0 ? { ...c0, remaining: left } : c0))
            patch(id, { file, img, enhancing: false, enhanced: true, error: false, thumb: await makeThumb(file, img, it.edit) })
        } catch (e) {
            let msg = "Fotoğraf iyileştirilemedi."
            try { msg = JSON.parse(await e.response?.data?.text?.())?.message || msg } catch { /* yok say */ }
            if (e.response?.status === 429) setEnhCfg(c0 => (c0 ? { ...c0, remaining: 0 } : c0))
            setEnhError(msg)
            patch(id, { enhancing: false })
        }
    }
    const enhanceLowRes = async () => {
        for (const it of items.filter(x => lowRes(x) && !x.enhanced)) await enhance(it.id)
    }

    const patch = (id, p) => setItems(list => list.map(it => (it.id === id ? { ...it, ...p } : it)))

    // Resimleri aç + küçük önizlemeleri üret
    useEffect(() => {
        let off = false
        ;(async () => {
            for (const it of items) {
                try {
                    const img = await loadImage(it.file)
                    if (off) return
                    const thumb = await makeThumb(it.file, img, it.edit)
                    if (off) return
                    patch(it.id, { img, thumb })
                } catch {
                    if (!off) patch(it.id, { error: true })
                }
            }
        })()
        return () => { off = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), [])

    async function makeThumb(file, img, edit) {
        const f = await processImageForUpload(file, { img, edit, maxSide: 360, watermarkText: "", quality: 0.8 })
        const u = URL.createObjectURL(f)
        urls.current.push(u)
        return u
    }

    const saveEdit = async (id, edit) => {
        const it = items.find(x => x.id === id)
        setEditing(null)
        if (!it?.img) return
        patch(id, { edit, thumb: await makeThumb(it.file, it.img, edit) })
    }

    const confirm = async () => {
        setBusy(true)
        try {
            const out = []
            for (let i = 0; i < items.length; i++) {
                const it = items[i]
                out.push(it.img ? await processImageForUpload(it.file, { img: it.img, edit: it.edit }) : it.file)
                setProgress(i + 1)
            }
            await onConfirm(out)
        } finally {
            setBusy(false)
        }
    }

    const current = items.find(x => x.id === editing)

    return createPortal(
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 bg-gray-50 shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-emph font-bold text-gray-900">{current ? "Kırp ve döndür" : title}</h3>
                        <p className="text-meta text-gray-500">
                            {current ? "Oranı seçin, fotoğrafı çerçevede sürükleyin, yakınlaştırın veya döndürün." : "Fotoğraflar orijinal oranlarıyla yüklenir. İsterseniz kırpın veya döndürün."}
                        </p>
                    </div>
                    {!busy && (
                        <button type="button" onClick={current ? () => setEditing(null) : onCancel} aria-label="Kapat"
                                className="w-8 h-8 rounded-md flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 shrink-0">
                            <X size={16} />
                        </button>
                    )}
                </div>

                {current ? (
                    <CropEditor key={current.id} item={current} onCancel={() => setEditing(null)} onSave={edit => saveEdit(current.id, edit)} />
                ) : (
                    <>
                        <div className="flex-1 overflow-y-auto p-5">
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                {items.map((it, i) => (
                                    <div key={it.id} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50 group">
                                        {it.thumb ? (
                                            <img src={it.thumb} alt={`Fotoğraf ${i + 1}`} className="w-full h-full object-contain bg-gray-100" />
                                        ) : it.error ? (
                                            <span className="w-full h-full flex flex-col items-center justify-center gap-1 p-2 text-center text-label text-gray-500">
                                                <FileImage size={20} aria-hidden="true" /> Önizleme yok, olduğu gibi yüklenecek
                                            </span>
                                        ) : (
                                            <span className="w-full h-full skeleton block" />
                                        )}
                                        <span className="absolute top-1.5 left-1.5 flex flex-col items-start gap-0.5">
                                            {it.enhanced && <span className="rounded bg-green-600 px-1.5 text-label font-bold text-white">İyileştirildi</span>}
                                            {!it.enhanced && lowRes(it) && <span className="rounded bg-amber-500 px-1.5 text-label font-bold text-white">Düşük çözünürlük</span>}
                                            {isEdited(it.edit) && <span className="rounded bg-brand px-1.5 text-label font-bold text-ink">Düzenlendi</span>}
                                        </span>
                                        {it.enhancing && (
                                            <span className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-1 text-white text-label font-semibold">
                                                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> İyileştiriliyor…
                                            </span>
                                        )}
                                        {!busy && !it.enhancing && (
                                            <>
                                                <button type="button" onClick={() => setItems(list => list.filter(x => x.id !== it.id))} aria-label={`Fotoğraf ${i + 1} çıkar`}
                                                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/55 hover:bg-red-600 text-white flex items-center justify-center">
                                                    <X size={12} />
                                                </button>
                                                {it.img && (
                                                    <span className="absolute bottom-1.5 inset-x-1.5 flex justify-center gap-1">
                                                        <button type="button" onClick={() => setEditing(it.id)}
                                                                className="h-7 px-2.5 rounded-md bg-white/95 hover:bg-brand text-ink text-label font-bold inline-flex items-center gap-1 shadow">
                                                            <Crop size={12} aria-hidden="true" /> Kırp
                                                        </button>
                                                        {canEnhance && !it.enhanced && (
                                                            <button type="button" onClick={() => withConsent(() => enhance(it.id))} title="Yapay zekâ ile netleştir ve büyüt"
                                                                    className="h-7 px-2 rounded-md bg-ink/90 hover:bg-ink text-brand text-label font-bold inline-flex items-center gap-1 shadow">
                                                                <Sparkles size={12} aria-hidden="true" /> İyileştir
                                                            </button>
                                                        )}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                            {items.length === 0 && <p className="text-center text-meta text-gray-500 py-8">Fotoğraf kalmadı.</p>}
                            {enhCfg?.enabled && items.length > 0 && (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2.5">
                                    <p className="text-meta text-gray-600 min-w-0">
                                        <Sparkles size={13} className="inline -mt-0.5 mr-1 text-amber-500" aria-hidden="true" />
                                        <b>İyileştir</b>, bulanık veya küçük fotoğrafları yapay zekâ ile netleştirir.
                                        {enhCfg.remaining != null && <span className="text-gray-500"> Bugün kalan hakkınız: <b className="tabular-nums">{enhCfg.remaining}</b></span>}
                                    </p>
                                    {canEnhance && items.some(x => lowRes(x) && !x.enhanced) && (
                                        <button type="button" onClick={() => withConsent(enhanceLowRes)} disabled={enhancing || busy}
                                                className="h-8 px-3 rounded-md bg-ink hover:bg-gray-800 disabled:opacity-50 text-brand text-label font-bold inline-flex items-center gap-1.5">
                                            <Sparkles size={12} aria-hidden="true" /> Düşük çözünürlüklüleri iyileştir ({items.filter(x => lowRes(x) && !x.enhanced).length})
                                        </button>
                                    )}
                                </div>
                            )}
                            {askConsent && (
                                <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5" role="alertdialog" aria-label="Fotoğraf iyileştirme onayı">
                                    <p className="text-meta text-gray-800 leading-relaxed">
                                        <b>Fotoğraf iyileştirme için onayınız gerekiyor.</b> Seçtiğiniz fotoğraf, netleştirilmek üzere görüntü işleme hizmet
                                        sağlayıcımıza iletilecek; sağlayıcının sunucuları yurt dışında olabilir. Fotoğraf yalnızca bu iş için kullanılır ve
                                        işlem sonrası silinir. Plaka veya kişi yüzü gibi kişisel veri içermemesine özen gösterin.{" "}
                                        <a href="/yasal-metinler" target="_blank" rel="noopener noreferrer" className="font-semibold underline">KVKK Aydınlatma Metni</a>
                                    </p>
                                    <div className="mt-2.5 flex flex-wrap gap-2">
                                        <button type="button" onClick={() => { try { localStorage.setItem(CONSENT_KEY, "1") } catch { /* yok say */ } const fn = askConsent; setAskConsent(null); fn() }}
                                                className="h-8 px-3 rounded-md bg-ink text-brand text-label font-bold">Kabul ediyorum, iyileştir</button>
                                        <button type="button" onClick={() => setAskConsent(null)}
                                                className="h-8 px-3 rounded-md border border-gray-300 text-label font-semibold text-gray-700">Vazgeç</button>
                                    </div>
                                </div>
                            )}
                            {enhError && <p className="mt-2 text-meta font-medium text-red-600" role="alert">{enhError}</p>}
                        </div>
                        <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex items-center justify-end gap-2 shrink-0">
                            <button type="button" onClick={onCancel} disabled={busy}
                                    className="h-10 px-4 text-meta font-bold text-gray-600 hover:text-gray-900 border border-gray-200 hover:bg-gray-100 rounded-lg disabled:opacity-50">
                                Vazgeç
                            </button>
                            <button type="button" onClick={confirm} disabled={busy || enhancing || items.length === 0 || items.some(it => !it.img && !it.error)}
                                    className="h-10 px-5 rounded-lg bg-brand hover:bg-brand-hover disabled:bg-gray-200 disabled:text-gray-400 text-ink text-meta font-bold inline-flex items-center gap-2">
                                {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                                {busy ? `Yükleniyor ${Math.min(progress, items.length)}/${items.length}` : `${items.length} fotoğrafı yükle`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    )
}

// Çerçeve seçilen oranda (Orijinal = fotoğrafın kendi oranı); fotoğraf altında sürüklenir/yakınlaştırılır.
// Döndürmede önizleme yeniden çizilir.
function CropEditor({ item, onCancel, onSave }) {
    const [edit, setEdit] = useState(item.edit)
    const [prev, setPrev] = useState(null) // { url, W, H }
    const [boxW, setBoxW] = useState(420)
    const wrap = useRef(null)
    const drag = useRef(null)

    useEffect(() => {
        const c = rotatedCanvas(item.img, edit.rotate, 1400)
        let url
        c.toBlob(b => { url = URL.createObjectURL(b); setPrev({ url, W: c.width, H: c.height }) }, "image/jpeg", 0.85)
        return () => { if (url) URL.revokeObjectURL(url) }
    }, [item.img, edit.rotate])

    useEffect(() => {
        const el = wrap.current
        if (!el) return
        const ro = new ResizeObserver(() => setBoxW(el.clientWidth))
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    // Çerçeve boyutu: seçilen oran, en fazla wrap genişliği × 380px yükseklik
    const a = edit.aspect || (prev ? prev.W / prev.H : 4 / 3)
    let vw = Math.min(boxW, 520), vh = vw / a
    if (vh > 380) { vh = 380; vw = vh * a }

    const set = next => setEdit(e => (prev ? clampEdit(prev.W, prev.H, { ...e, ...next }) : { ...e, ...next }))
    const rotate = d => setEdit(e => ({ ...e, rotate: (e.rotate + d + 360) % 360, cx: 0.5, cy: 0.5 }))

    let style = { display: "none" }, k = 1
    if (prev) {
        const r = cropRect(prev.W, prev.H, edit)
        k = vw / r.w
        style = { width: prev.W * k, height: prev.H * k, left: -r.x * k, top: -r.y * k }
    }

    const onDown = e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY } }
    const onMove = e => {
        if (!drag.current || !prev) return
        const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y
        drag.current = { x: e.clientX, y: e.clientY }
        set({ cx: edit.cx - dx / (prev.W * k), cy: edit.cy - dy / (prev.H * k) })
    }
    const onUp = () => { drag.current = null }
    const onWheel = e => set({ zoom: Math.min(3, Math.max(1, edit.zoom - e.deltaY * 0.002)) })
    const onKey = e => {
        const step = 0.02
        const map = { ArrowLeft: { cx: edit.cx - step }, ArrowRight: { cx: edit.cx + step }, ArrowUp: { cy: edit.cy - step }, ArrowDown: { cy: edit.cy + step } }
        if (map[e.key]) { e.preventDefault(); set(map[e.key]) }
    }
    const fullFrame = !edit.aspect && edit.zoom <= 1.001

    return (
        <>
            <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center gap-4">
                <div className="flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Kırpma oranı">
                    {ASPECTS.map(o => (
                        <button key={o.label} type="button" role="radio" aria-checked={edit.aspect === o.value}
                                onClick={() => set({ aspect: o.value })}
                                className={`h-8 px-3 rounded-md text-label font-bold border ${edit.aspect === o.value ? "bg-ink text-brand border-ink" : "bg-white text-gray-700 border-gray-300 hover:border-gray-400"}`}>
                            {o.label}
                        </button>
                    ))}
                </div>
                <div ref={wrap} className="w-full flex justify-center">
                    <div tabIndex={0} onKeyDown={onKey} aria-label="Kırpma alanı: sürükleyin veya ok tuşlarıyla kaydırın"
                         className={`relative overflow-hidden rounded-lg bg-gray-900 touch-none select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${fullFrame ? "" : "cursor-grab active:cursor-grabbing"}`}
                         style={{ width: vw, height: vh }}
                         onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
                        {prev ? <img src={prev.url} alt="" draggable={false} className="absolute max-w-none pointer-events-none" style={style} />
                              : <Loader2 size={22} className="absolute inset-0 m-auto text-white/70 animate-spin" />}
                        <span className="absolute inset-0 pointer-events-none" aria-hidden="true"
                              style={{ backgroundImage: "linear-gradient(90deg,transparent calc(33.33% - .5px),rgba(255,255,255,.45) 0,rgba(255,255,255,.45) calc(33.33% + .5px),transparent 0,transparent calc(66.66% - .5px),rgba(255,255,255,.45) 0,rgba(255,255,255,.45) calc(66.66% + .5px),transparent 0),linear-gradient(transparent calc(33.33% - .5px),rgba(255,255,255,.45) 0,rgba(255,255,255,.45) calc(33.33% + .5px),transparent 0,transparent calc(66.66% - .5px),rgba(255,255,255,.45) 0,rgba(255,255,255,.45) calc(66.66% + .5px),transparent 0)" }} />
                    </div>
                </div>
                <p className="text-label text-gray-500 -mt-1">{fullFrame ? "Fotoğrafın tamamı, orijinal oranında yüklenecek." : "Çerçevenin içi yüklenecek; fotoğrafı sürükleyerek konumlandırın."}</p>

                <div className="w-full max-w-[360px] flex items-center gap-2.5">
                    <ZoomIn size={16} className="text-gray-500 shrink-0" aria-hidden="true" />
                    <input type="range" min="1" max="3" step="0.01" value={edit.zoom} onChange={e => set({ zoom: Number(e.target.value) })}
                           aria-label="Yakınlaştır" className="flex-1 accent-[#eab308]" />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                    <button type="button" onClick={() => rotate(-90)} className="h-9 px-3 rounded-md border border-gray-300 hover:border-gray-400 text-meta font-semibold text-gray-700 inline-flex items-center gap-1.5">
                        <RotateCcw size={14} aria-hidden="true" /> Sola döndür
                    </button>
                    <button type="button" onClick={() => rotate(90)} className="h-9 px-3 rounded-md border border-gray-300 hover:border-gray-400 text-meta font-semibold text-gray-700 inline-flex items-center gap-1.5">
                        <RotateCw size={14} aria-hidden="true" /> Sağa döndür
                    </button>
                    <button type="button" onClick={() => setEdit(DEFAULT_EDIT)} className="h-9 px-3 rounded-md text-meta font-semibold text-gray-500 hover:text-gray-900 inline-flex items-center gap-1.5">
                        <Undo2 size={14} aria-hidden="true" /> Sıfırla
                    </button>
                </div>
            </div>
            <div className="px-5 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2 shrink-0">
                <button type="button" onClick={onCancel} className="h-10 px-4 text-meta font-bold text-gray-600 hover:text-gray-900 border border-gray-200 hover:bg-gray-100 rounded-lg">Vazgeç</button>
                <button type="button" onClick={() => onSave(edit)} className="h-10 px-5 rounded-lg bg-brand hover:bg-brand-hover text-ink text-meta font-bold">Tamam</button>
            </div>
        </>
    )
}
