// 2026-11-27, Gökay: portföy fotoğraflarının yükleme öncesi işlenmesi — tek kaynak.
// Kullanıcının seçtiği kırpma/döndürme (ImageStager) uygulanır, uzun kenarı en fazla 1600px olacak
// şekilde küçültülür ve sağ alta "teklifmeydani.com" filigranı gömülür (filigran dosyanın kendisinde).
// Düzenleme yapılmazsa fotoğraf ORİJİNAL ORANIYLA yüklenir (2026-11-27 düzeltme: eskiden zorunlu kareydi).
//
// edit = { rotate: 0|90|180|270, aspect: null | sayı (genişlik/yükseklik), zoom: 1..3, cx: 0..1, cy: 0..1 }
//   aspect null → fotoğrafın kendi oranı. cx/cy: kırpma çerçevesinin merkezi, DÖNDÜRÜLMÜŞ resme oranla.
//   zoom 1 = o oranda resme sığan en büyük çerçeve; 2 = yarısı (yakınlaştırılmış).

export const DEFAULT_EDIT = Object.freeze({ rotate: 0, aspect: null, zoom: 1, cx: 0.5, cy: 0.5 })

export const ASPECTS = [
    { label: "Orijinal", value: null },
    { label: "4:3", value: 4 / 3 },
    { label: "1:1", value: 1 },
    { label: "16:9", value: 16 / 9 },
]

/** Düzenleme fotoğrafı değiştiriyor mu (dokunulmamış = orijinal oran, döndürme/yakınlaştırma yok). */
export const isEdited = e => !!e && (e.rotate || e.aspect || (e.zoom || 1) > 1.001)

/** Dosyayı <img> olarak yükler (EXIF yönü tarayıcı tarafından uygulanır). HEIC gibi çözülemeyenlerde hata. */
export function loadImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Görsel açılamadı.")) }
        img.src = url
    })
}

/** Resmi döndürüp (en uzun kenarı maxDim'i aşmayacak şekilde) yeni bir tuvale çizer. */
export function rotatedCanvas(img, rotate = 0, maxDim = 3200) {
    const k = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k)
    const swap = rotate === 90 || rotate === 270
    const c = document.createElement("canvas")
    c.width = swap ? h : w
    c.height = swap ? w : h
    const ctx = c.getContext("2d")
    ctx.translate(c.width / 2, c.height / 2)
    ctx.rotate((rotate * Math.PI) / 180)
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    return c
}

/** Kırpma çerçevesi (döndürülmüş resmin piksel koordinatlarında, sınırlar içinde). */
export function cropRect(W, H, edit = DEFAULT_EDIT) {
    const a = edit.aspect || W / H
    let w = W, h = W / a
    if (h > H) { h = H; w = H * a }
    const z = Math.max(1, edit.zoom || 1)
    w /= z; h /= z
    const cx = Math.min(W - w / 2, Math.max(w / 2, (edit.cx ?? 0.5) * W))
    const cy = Math.min(H - h / 2, Math.max(h / 2, (edit.cy ?? 0.5) * H))
    return { x: cx - w / 2, y: cy - h / 2, w, h }
}

/** Düzenlemeyi sınırlar içine çeker (çerçeve resmin dışına taşmasın). */
export function clampEdit(W, H, edit) {
    const r = cropRect(W, H, edit)
    return { ...edit, cx: (r.x + r.w / 2) / W, cy: (r.y + r.h / 2) / H }
}

function drawWatermark(ctx, w, h, text) {
    const s = Math.min(w, h)
    const fontSize = Math.round(s * 0.032)
    const padding = Math.round(s * 0.028)
    ctx.font = `700 ${fontSize}px Arial, sans-serif`
    ctx.textAlign = "right"
    ctx.textBaseline = "bottom"
    ctx.shadowColor = "rgba(0,0,0,0.45)"
    ctx.shadowBlur = 6
    ctx.globalAlpha = 0.5
    ctx.fillStyle = "#ffffff"
    ctx.fillText(text, w - padding, h - padding)
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
}

/**
 * JPEG üretir: kırpma/döndürme uygulanır, uzun kenar en fazla `maxSide` (büyütme yapılmaz).
 * `img` verilirse dosya yeniden çözülmez (önizlemelerde hız için).
 * @returns {Promise<File>}
 */
export async function processImageForUpload(file, { edit = DEFAULT_EDIT, maxSide = 1600, watermarkText = "teklifmeydani.com", img = null, quality = 0.85 } = {}) {
    const source = img || await loadImage(file)
    const rc = rotatedCanvas(source, edit.rotate || 0)
    const r = cropRect(rc.width, rc.height, edit)
    const k = Math.min(1, maxSide / Math.max(r.w, r.h))
    const out = document.createElement("canvas")
    out.width = Math.max(1, Math.round(r.w * k))
    out.height = Math.max(1, Math.round(r.h * k))
    const ctx = out.getContext("2d")
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(rc, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height)
    if (watermarkText) drawWatermark(ctx, out.width, out.height, watermarkText)
    const blob = await new Promise(res => out.toBlob(res, "image/jpeg", quality))
    if (!blob) throw new Error("Görsel işlenemedi.")
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })
}
