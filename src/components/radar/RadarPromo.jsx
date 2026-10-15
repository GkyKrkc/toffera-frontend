// Radar tanıtım kartı (2026-10-13) — anasayfa sol sütunu. Giriş yapmış
// kullanıcıyı Radarım'a, misafiri Pazaryeri'ne (orada "Radara ekle") götürür.
import { Link } from "react-router-dom"
import { Radar, ChevronRight } from "lucide-react"
import { useAuth } from "@/store/AuthContext"

export default function RadarPromo() {
    const { isAuthenticated } = useAuth()
    return (
        <Link to={isAuthenticated ? "/radarim" : "/market"}
              className="group block bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-shadow">
            <span className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 group-hover:bg-purple-700 group-hover:text-white transition-colors">
                    <Radar size={20} aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold text-gray-900">Radar</span>
                    <span className="block text-[12px] text-gray-600 leading-snug">İlgilendiğiniz şehir ve kategoride yeni talep açılınca haber alın.</span>
                </span>
                <ChevronRight size={16} className="text-gray-400 group-hover:text-purple-700 shrink-0" aria-hidden="true" />
            </span>
        </Link>
    )
}
