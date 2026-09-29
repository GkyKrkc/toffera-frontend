import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "path"

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  }
})
