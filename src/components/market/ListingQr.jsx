import { useEffect, useState } from "react"

// 2026-11-28, Gökay: ilan numarasının yanında küçük karekod — telefonla okutulunca ilanın sayfası açılır.
// qrcode kütüphanesi yalnızca bu bileşen göründüğünde yüklenir (ilk açılışı ağırlaştırmasın).
export default function ListingQr({ url, size = 44, label }) {
    const [svg, setSvg] = useState("")
    useEffect(() => {
        let off = false
        import("qrcode")
            .then(m => (m.default || m).toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } }))
            .then(s => { if (!off) setSvg(s) })
            .catch(() => {})
        return () => { off = true }
    }, [url])
    if (!svg) return <span className="inline-block rounded bg-gray-100" style={{ width: size, height: size }} aria-hidden="true" />
    return (
        <a href={url} title={label || "İlanın karekodu — telefonla okutun"} aria-label={label || "İlanın karekodu"}
           className="inline-block bg-white p-1 rounded border border-gray-200 hover:border-gray-400 shrink-0"
           style={{ width: size + 10, height: size + 10 }}
           dangerouslySetInnerHTML={{ __html: svg.replace("<svg", `<svg width="${size}" height="${size}"`) }} />
    )
}
