import { useState, useEffect } from "react"

// Genel amaçlı debounce hook'u — 2026-08-21, Gökay: talepler/il sayfasında
// "429 Too Many Requests" + kategoriler/talepler bazen kayboluyor şikayeti.
// Kök sebep: bütçe aralığı gibi metin girdilerine bağlı fetch effect'leri
// HER TUŞ VURUŞUNDA API'ye istek atıyordu — backend'de anonim ziyaretçiler
// için TÜM /api/* uçları PAYLAŞIMLI dakikada limitli (bkz. backend
// RouteServiceProvider::configureRateLimiting, throttle:api), bu yüzden
// hızlı art arda istekler limiti hemen dolduruyor, sonraki (ilgisiz)
// istekler de 429 alıyor ve .catch() handler'ları listeleri boşaltıyordu.
//
// value değişikliğinden `delay` ms sonra hâlâ aynı değerse gerçek
// (debounce'lu) değer güncellenir — kullanıcı yazmayı bitirene kadar
// hiçbir istek atılmaz.
export function useDebouncedValue(value, delay = 400) {
    const [debounced, setDebounced] = useState(value)

    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delay)
        return () => clearTimeout(id)
    }, [value, delay])

    return debounced
}
