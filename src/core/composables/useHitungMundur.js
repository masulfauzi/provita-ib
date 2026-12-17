import { onBeforeUnmount, ref } from 'vue'

/**
 * Hitung mundur per detik (mis. setelah 429 "terlalu banyak percobaan"). Sisa dihitung dari jam,
 * bukan jumlah tik, karena peramban melambatkan timer di tab yang tidak dibuka dan tunggunya bisa
 * sampai satu jam.
 * @param {() => void} [selesai] dipanggil saat hitungan mencapai 0
 */
export function useHitungMundur(selesai) {
  const sisa = ref(0)
  let timer = null
  let akhir = 0

  function berhenti() {
    clearInterval(timer)
    timer = null
    sisa.value = 0
  }

  function perbarui() {
    sisa.value = Math.max(0, Math.ceil((akhir - Date.now()) / 1000))
    if (sisa.value > 0) return
    berhenti()
    selesai?.()
  }

  function mulai(detik) {
    berhenti()
    sisa.value = Math.max(0, Math.ceil(Number(detik) || 0))
    if (sisa.value <= 0) return
    akhir = Date.now() + sisa.value * 1000
    timer = setInterval(perbarui, 1000)
  }

  onBeforeUnmount(berhenti)
  return { sisa, mulai, berhenti }
}
