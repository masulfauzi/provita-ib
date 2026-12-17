/**
 * Kode aktivasi dari teller: 8 karakter, ditampilkan `XXXX-XXXX`.
 * Alfabetnya tanpa huruf/angka yang mirip (I, L, O, 0, 1).
 */
export const PANJANG_KODE = 8
export const POLA_ALFABET_KODE = /^[A-HJKMNP-Z2-9]*$/

/** `" abcd – 2345 "` → `ABCD2345`. Spasi dan semua jenis tanda hubung dibuang. */
export function normalisasiKode(nilai) {
  return String(nilai ?? '')
    .replace(/[\s\p{Pd}]/gu, '')
    .toUpperCase()
}

/** `abcd2345` → `ABCD-2345`. Kelebihan karakter tidak dipotong agar salah tempel tetap terlihat. */
export function formatKode(nilai) {
  const kode = normalisasiKode(nilai)
  return kode.length > 4 ? `${kode.slice(0, 4)}-${kode.slice(4)}` : kode
}

/** Rapikan isi `<input>` saat diketik/ditempel tanpa memindahkan kursor dari karakternya. */
export function rapikanInputKode(el) {
  const rapi = formatKode(el.value)
  if (rapi === el.value) return
  const sebelumKursor = normalisasiKode(el.value.slice(0, el.selectionStart)).length
  const kursor = sebelumKursor > 4 ? sebelumKursor + 1 : sebelumKursor
  el.value = rapi
  el.setSelectionRange(kursor, kursor)
}
