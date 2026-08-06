import axios from "axios"

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
  withCredentials: false,
})

// Her istekte token ekle — SADECE kendi backend'imize (göreli, baseURL
// üzerinden çözülen ya da kendi origin'imize giden) isteklerde. Dinamik
// form alanları artık admin'in serbestçe tanımladığı HARİCİ API'lere de
// (ör. il/ilçe/mahalle için turkiyeapi.dev — bkz. CascadeField'in
// mutlak URL'li "api" kaynak tipi) istek atabiliyor; bu kontrol olmadan
// kullanıcının oturum token'ı üçüncü parti bir sunucuya sızardı.
api.interceptors.request.use(config => {
  const isAbsolute = /^https?:\/\//i.test(config.url || "")
  const isOwnOrigin = !isAbsolute || (typeof window !== "undefined" && config.url.startsWith(window.location.origin))
  if (isOwnOrigin) {
    const token = localStorage.getItem("token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// 401 gelirse oturumu kapat
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      window.location.href = "/"
    }
    return Promise.reject(error)
  }
)

export default api
