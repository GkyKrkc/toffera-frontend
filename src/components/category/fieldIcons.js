// admin/src/components/categories/fieldIcons.js İLE BİREBİR AYNI anahtar→
// ikon-adı eşlemesi olmalı — admin'de seçilen field.icon string'i burada
// çözülüp canlı formda etiketin yanında gösterilir. İki ayrı repo olduğu
// için elle senkron tutuluyor.
import {
  Car, Home, Smartphone, User, MapPin, Calendar, Banknote, Percent, Ruler, Gauge, Fuel, Palette,
  Shield, FileText, Tag, Star, Phone, Mail, Clock, Package, Wrench, Layers, Building2, Sofa,
} from "lucide-react"

export const FIELD_ICONS = {
  car: Car, home: Home, smartphone: Smartphone, user: User, "map-pin": MapPin, calendar: Calendar,
  banknote: Banknote, percent: Percent, ruler: Ruler, gauge: Gauge, fuel: Fuel, palette: Palette,
  shield: Shield, "file-text": FileText, tag: Tag, star: Star, phone: Phone, mail: Mail,
  clock: Clock, package: Package, wrench: Wrench, layers: Layers, building: Building2, sofa: Sofa,
}
