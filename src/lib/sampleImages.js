// 2026-11-17, Gökay: "temsili resimler ekle" — fotoğrafı olmayan ilanlarda kategoriye uygun
// temsili fotoğraf (Unsplash, ücretsiz lisans; images.unsplash.com'dan doğrudan). Kök kategori
// bilinmiyorsa null döner (çağıran eskisi gibi kategori ikonu gösterir).
// 2026-11-25: VitrinPage'den ortak dosyaya taşındı (vitrin halkaları da kullanıyor); `w` ile
// küçük yerlerde küçük resim iner.
const U = (id, w) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`
const SAMPLE_IDS = {
    vasita: ["1617704548623-340376564e68", "1560958089-b8a1929cea89", "1584345604476-8ec5e12e42dd"],
    emlak: ["1600596542815-ffad4c1539a9", "1600607687920-4e2a09cf159d", "1600566753190-17f0baa2a6c3", "1512917774080-9991f1c4c750"],
}

export function sampleImage(item, w = 800) {
    const root = item?.type === "gayrimenkul" ? "emlak" : item?.type
    const list = SAMPLE_IDS[root]
    return list ? U(list[Number(item?.id || 0) % list.length], w) : null
}
