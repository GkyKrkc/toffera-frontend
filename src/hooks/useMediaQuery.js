import { useEffect, useState } from "react"

// CSS medya sorgusunun şu an eşleşip eşleşmediği (ör. "(min-width: 1024px)").
// Aynı içeriği iki yerde (masaüstü sütunu + mobil çekmece) çift render
// etmemek için — bkz. HomePage.jsx.
export default function useMediaQuery(query) {
    const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false)
    const [matches, setMatches] = useState(get)
    useEffect(() => {
        const mq = window.matchMedia(query)
        const onChange = () => setMatches(mq.matches)
        onChange()
        mq.addEventListener("change", onChange)
        return () => mq.removeEventListener("change", onChange)
    }, [query])
    return matches
}
