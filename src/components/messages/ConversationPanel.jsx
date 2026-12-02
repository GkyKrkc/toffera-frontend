import ChatView from "./ChatView.jsx"

/**
 * Tek bir konuşmanın sağdan açılan sohbet paneli (teklif detayı, vitrin vb. sayfalarda yerinde sohbet).
 * 2026-12-02: içerik artık ortak ChatView (mesajlaşma v2 — resim/konum/belge, hazır cevaplar, zemin,
 * sonlandır/şikayet/engelle); /mesajlar sayfasıyla aynı davranış.
 *
 * Props:
 * - conversationId: açılacak konuşmanın id'si
 * - conversationMeta: liste satırından gelen özet bilgi ({demand_title, other_party, ...}) — ilk açılışta başlık için
 * - onClose: panel kapatılınca çağrılır
 */
export default function ConversationPanel({ conversationId, conversationMeta, onClose }) {
    if (!conversationId) return null
    return (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-modal="true" aria-label="Sohbet">
            <div className="absolute inset-0 bg-black/30" onClick={onClose} />
            <div className="relative w-full sm:w-[460px] h-full bg-white shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
                <ChatView conversationId={conversationId} conversationMeta={conversationMeta} onClose={onClose} compact />
            </div>
        </div>
    )
}
