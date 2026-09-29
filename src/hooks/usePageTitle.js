import { useEffect } from "react"

const SITE_NAME = "Teklif Meydanı"

/**
 * usePageTitle.js
 * 2026-08-24, Gökay: "kullanılabilirlik analizi" — document.title hiçbir
 * yerde set edilmiyordu, hangi sayfada olursanız olun tarayıcı sekmesi hep
 * index.html'deki sabit "TeklifMeydanı — Güvenli Alışveriş" başlığını
 * gösteriyordu. Birden fazla sekme açık bir kullanıcı hangisinin hangi
 * ilan/sayfa olduğunu ayıramıyordu, tarayıcı geçmişi ve yer imleri
 * anlamsızlaşıyordu; Google da her sayfaya AYNI başlığı gösterdiği için
 * bu SEO'ya doğrudan zarar veriyordu.
 *
 * Kullanım: her sayfa component'i kendi başlığını bildirir —
 * `usePageTitle("İletişim")` → sekme başlığı "İletişim | Teklif Meydanı"
 * olur. `usePageTitle(demand?.title)` gibi asenkron/dinamik değerler de
 * desteklenir (veri gelmeden önce boşsa varsayılan site adı kalır, veri
 * gelince otomatik güncellenir).
 */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — Güvenli Alışveriş`
  }, [title])
}
