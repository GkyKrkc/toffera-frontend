// Türkçe yer adı ekleri — ünlü uyumu ve ünsüz benzeşmesine göre.
// 2026-10-13: "Bayburt'de", "Kahramanmaraş'deki" gibi sabit "'de" ekleri
// illerin yarısında yanlış çıkıyordu.
//   locative("Kahramanmaraş") → "Kahramanmaraş'ta"   locative("İzmir") → "İzmir'de"
//   locativeKi("Bayburt")     → "Bayburt'taki"       locativeKi("Ağrı") → "Ağrı'daki"
const BACK = "aıou"
const FRONT = "eiöü"
const HARD = "fstkçşhp" // fıstıkçı şahap — sonrasında d → t

function parts(word) {
    const w = String(word || "").trim()
    const lower = w.toLocaleLowerCase("tr-TR")
    let vowel = null
    for (let i = lower.length - 1; i >= 0; i--) {
        if (BACK.includes(lower[i]) || FRONT.includes(lower[i])) { vowel = lower[i]; break }
    }
    const back = vowel ? BACK.includes(vowel) : false
    const hard = HARD.includes(lower[lower.length - 1])
    return { w, back, hard }
}

export function locative(word) {
    const { w, back, hard } = parts(word)
    if (!w) return ""
    return `${w}'${hard ? "t" : "d"}${back ? "a" : "e"}`
}

export function locativeKi(word) {
    const loc = locative(word)
    return loc ? `${loc}ki` : ""
}
