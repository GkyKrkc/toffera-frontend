// Sınıf birleştirici: falsy değerleri atar, kalanları boşlukla birleştirir.
// (tailwind-merge yok — çakışan sınıfları ezmez; ek className çakışmayan
// sınıflar için kullanılmalı.)
export const cn = (...parts) => parts.flat().filter(Boolean).join(" ")
