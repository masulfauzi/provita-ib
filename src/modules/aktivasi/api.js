import { ensureCsrf, http } from '@/core/http/client'
import { normalisasiKode } from './kode'

/**
 * POST /nasabah/aktivasi/cek — langkah 1 (NISN / No. nasabah + nomor rekening + kode dari teller).
 * `kode_aktivasi` hanya dikirim bila diisi; wajib atau tidaknya ditentukan server.
 */
export async function cekAktivasi({ identitas, no_rekening, kode_aktivasi }) {
  const kode = normalisasiKode(kode_aktivasi)
  await ensureCsrf()
  const { data } = await http.post(
    '/nasabah/aktivasi/cek',
    // Nomor rekening selalu angka; server tidak membuang spasi/tanda baca di tengahnya.
    {
      identitas,
      no_rekening: no_rekening.replace(/\D/g, ''),
      ...(kode && { kode_aktivasi: kode }),
    },
    { skipAuthRedirect: true },
  )
  return data.data
}

/** POST /nasabah/aktivasi — langkah 2 (data pribadi + No. HP + password). Tidak auto-login. */
export async function kirimAktivasi(payload) {
  await ensureCsrf()
  const { data } = await http.post('/nasabah/aktivasi', payload, { skipAuthRedirect: true })
  return { message: data.message, no_hp: data.data?.no_hp }
}
