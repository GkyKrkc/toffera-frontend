import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "path"
import fs from "fs"

// 2026-11-25 (hız): kodda `import { X } from "lucide-react"` ile kullanılan ikonların dosya adları
// (ArrowRight → arrow-right). Yalnızca bunlar tek "icons" chunk'ında toplanır.
function staticLucideIcons(dir) {
  const names = new Set()
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    const f = path.join(d, e.name)
    if (e.isDirectory()) return walk(f)
    if (!/\.(jsx?|tsx?)$/.test(e.name)) return
    const src = fs.readFileSync(f, "utf8")
    for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']lucide-react["']/g)) {
      m[1].split(",").map(s => s.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]).filter(Boolean)
        .forEach(n => names.add(n.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Za-z])([0-9])/g, "$1-$2").toLowerCase()))
    }
  })
  walk(dir)
  return names
}
const ICONS = staticLucideIcons(path.resolve(__dirname, "./src"))

// 2026-11-25 (ilk açılış): giriş adresine göre o sayfanın kod dosyalarını ana kodla AYNI ANDA
// indirmeye başlat (modulepreload). Eskiden zincirliydi: HTML → index.js → sayfa → parçaları
// (3–4 tur). Yalnızca girilen adrese uyan sayfa önden yüklenir; diğer sayfalara trafik yok.
const ROUTE_PRELOAD = [
  ["^/$", "src/pages/HomePage.jsx"],
  ["^/demands/create/", "src/pages/demands/GenericDemandPage.jsx"],
  ["^/market/[0-9]+/?$", "src/pages/DemandDetailPage.jsx"],
  ["^/(market/?$|talepler/il/)", "src/pages/CityDemandsPage.jsx"],
]
function routePreload() {
  return {
    name: "tm-route-preload",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html
        const chunks = Object.values(bundle).filter(c => c.type === "chunk")
        const entry = chunks.find(c => c.isEntry)
        const skip = new Set([entry?.fileName, ...(entry?.imports || [])])
        const deps = file => {
          const out = new Set(), stack = [file]
          while (stack.length) {
            const f = stack.pop(); if (out.has(f) || skip.has(f)) continue
            out.add(f); (bundle[f]?.imports || []).forEach(i => stack.push(i))
          }
          return [...out]
        }
        const map = ROUTE_PRELOAD.map(([re, src]) => {
          const c = chunks.find(ch => ch.facadeModuleId && ch.facadeModuleId.replace(/\\/g, "/").endsWith(src))
          return c ? [re, deps(c.fileName).map(f => "/" + f)] : null
        }).filter(Boolean)
        const script = `<script>(function(){try{var m=${JSON.stringify(map)},p=location.pathname;for(var i=0;i<m.length;i++){if(new RegExp(m[i][0]).test(p)){m[i][1].forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="anonymous";l.href=h;document.head.appendChild(l)});break}}}catch(e){}})()</script>`
        return html.replace(/<head>/, "<head>\n" + script)
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), routePreload()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Lokalde `npm run dev` ile çalışırken /api istekleri buraya yönlenir.
      // Prod build'de nginx zaten aynı domain üzerinden /api'yi backend'e
      // yönlendirdiği için bu proxy sadece geliştirme ortamı içindir.
      "/api": {
        target: "https://teklifmeydani.com",
        changeOrigin: true,
        secure: true,
      },
    },
  },
  build: {
    reportCompressedSize: false, // Gzip boyutlarını hesaplamayı kapatır
    chunkSizeWarningLimit: 1000, // Uyarı limitini biraz yükseltebilirsiniz
    rollupOptions: {
      output: {
        // 2026-08-24, Gökay: "Türkiye geneline aç" öncesi performans
        // denetimi — sayfalar zaten route bazlı lazy() ile code-split
        // ediliyor (Vite bunları otomatik olarak paylaşılan chunk'lara
        // ayırıyor, doğrulandı). Buradaki tek ek kazanç: react/react-dom/
        // react-router-dom HER sayfada kullanılan, deploy'dan deploy'a
        // neredeyse hiç değişmeyen kütüphaneler — kendi sabit "vendor-react"
        // chunk'ına ayrılınca, uygulama kodun değiştiği her deploy'da
        // kullanıcının tarayıcısı bu chunk'ı YENİDEN İNDİRMEK zorunda
        // kalmıyor (uzun ömürlü tarayıcı cache'i sayesinde). leaflet/echo
        // gibi ağır ama sadece belirli sayfalarda kullanılan kütüphaneler
        // BİLEREK burada zorlanmadı — onlar zaten sadece ilgili lazy
        // route'un chunk'ında yükleniyor, elle vendor'a almak onları
        // GEREKSİZ YERE her sayfada indirilecek hale getirirdi.
        // 2026-11-25 (hız): ikonlar tek "icons" dosyasında. Eskiden her lucide ikonu
        // paylaşılan ayrı bir chunk oluyordu — anasayfa ~60, talep formu ~55 küçük dosya
        // indiriyordu (tıklamada ~1 sn gecikme). Yalnızca koddan STATİK import edilen
        // ikonlar toplanır; admin'de seçilen ikonlar için dynamicIconImports'un 1.463
        // dinamik referansı ayrı (isteğe bağlı) chunk'lar olarak kalır, icons şişmez.
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|@remix-run[\\/]router)[\\/]/.test(id)) return "vendor-react"
          if (id.includes("lucide-react")) {
            const m = id.match(/[\\/]icons[\\/]([a-z0-9-]+)\.js$/)
            if (m) return ICONS.has(m[1]) ? "icons" : undefined
            // Ortak çizim kodu (createLucideIcon, Icon, defaultAttributes, shared). Tüm ikonları
            // dışa aktaran ana dosya (lucide-react.js) ve dynamicIconImports BİLEREK dışarıda:
            // onlar gruba girerse 1.462 ikonun hepsini peşinden sürükler.
            if (/[\\/](createLucideIcon|Icon|defaultAttributes)\.js$|[\\/]shared[\\/]/.test(id)) return "icons"
            return undefined
          }
          return undefined
        },
      },
    },
  }
})
