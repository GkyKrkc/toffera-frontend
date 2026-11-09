// Form alanı sınıfları — input/select/textarea aynı görünür (bkz. frontend/DESIGN.md).
export const inputClass =
    "w-full h-10 px-3 rounded-lg border border-gray-300 bg-white text-body text-gray-900 placeholder:text-gray-400 " +
    "focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 disabled:bg-gray-50 disabled:text-gray-400"
export const textareaClass = inputClass.replace("h-10", "min-h-[96px] py-2")
export const labelClass = "block text-meta font-medium text-gray-700 mb-1"
export const errorClass = "text-meta text-red-600 mt-1"
export const hintClass = "text-meta text-gray-500 mt-1"
