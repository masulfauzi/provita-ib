import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { siapkanGlobal, tunggu } from '@/test-utils'
import { cekAktivasi } from '../api'
import VerifikasiPage from '../pages/VerifikasiPage.vue'

const push = vi.fn()
vi.mock('vue-router', () => ({
  RouterLink: { template: '<a><slot /></a>' },
  useRouter: () => ({ push }),
}))
vi.mock('../api', () => ({ cekAktivasi: vi.fn() }))

const HASIL = {
  nama: 'Andi Pratama',
  kelas: 'X PPLG 2',
  jenis_nasabah: 'siswa',
  wajib_wali: true,
  berlaku_sampai: new Date(Date.now() + 900_000).toISOString(),
}

async function kirim({ kode } = {}) {
  const { plugins } = siapkanGlobal()
  const w = mount(VerifikasiPage, { global: { plugins }, attachTo: document.body })
  await w.get('#identitas').setValue('0090025039')
  await w.get('#no_rekening').setValue('1100125039')
  if (kode !== undefined) await w.get('#kode_aktivasi').setValue(kode)
  await w.get('form').trigger('submit')
  await tunggu()
  return w
}

describe('VerifikasiPage: kode aktivasi', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    sessionStorage.clear()
    localStorage.clear()
    document.body.innerHTML = ''
    cekAktivasi.mockResolvedValue(HASIL)
  })

  it('boleh kosong di sisi klien', async () => {
    const w = await kirim()
    expect(cekAktivasi).toHaveBeenCalledTimes(1)
    expect(w.find('[data-testid="konfirmasi-identitas"]').exists()).toBe(true)
  })

  it('dirapikan menjadi XXXX-XXXX, termasuk saat hanya spasi yang ditambahkan', async () => {
    const { plugins } = siapkanGlobal()
    const input = mount(VerifikasiPage, { global: { plugins } }).get('#kode_aktivasi')
    await input.setValue(' abcd 2345 ')
    expect(input.element.value).toBe('ABCD-2345')
    await input.setValue('ABCD-2345 ')
    expect(input.element.value).toBe('ABCD-2345')
  })

  it.each([
    ['abcd', 'terdiri dari 8'],
    ['abcd23456', 'terdiri dari 8'],
    ['abcd234O', 'tanpa I, L, O, 0, dan 1'],
  ])('format salah (%s) → pesan di bawah kolom, tidak dikirim', async (kode, pesan) => {
    const w = await kirim({ kode })
    expect(cekAktivasi).not.toHaveBeenCalled()
    expect(w.get('#kode_aktivasi-error').text()).toContain(pesan)
  })

  it('errors.kode_aktivasi dari server tampil di bawah kolom dan hilang saat diisi', async () => {
    const pesan = 'Kode aktivasi wajib diisi. Minta kode ke teller Bank Mini.'
    cekAktivasi.mockRejectedValueOnce({
      tipe: 'validasi',
      message: pesan,
      fieldErrors: { kode_aktivasi: pesan },
      data: {},
    })
    const w = await kirim()
    expect(w.get('#kode_aktivasi-error').text()).toBe(pesan)
    expect(w.find('[data-testid="galat-verifikasi"]').exists()).toBe(false)
    expect(document.activeElement.id).toBe('kode_aktivasi')

    await w.get('#kode_aktivasi').setValue('abcd2345')
    await tunggu()
    expect(w.find('#kode_aktivasi-error').exists()).toBe(false)
    await w.get('form').trigger('submit')
    await tunggu()
    expect(cekAktivasi).toHaveBeenCalledTimes(2)
  })

  it('errors.identitas tetap tampil sebagai pesan umum + sisa percobaan', async () => {
    cekAktivasi.mockRejectedValueOnce({
      tipe: 'validasi',
      message: 'x',
      fieldErrors: { identitas: 'Data aktivasi tidak cocok.' },
      data: { sisa_percobaan: 4 },
    })
    const w = await kirim({ kode: 'abcd2345' })
    const galat = w.get('[data-testid="galat-verifikasi"]').text()
    expect(galat).toContain('Data aktivasi tidak cocok.')
    expect(galat).toMatch(/Sisa percobaan:\s*4/)
    expect(w.find('#kode_aktivasi-error').exists()).toBe(false)
  })

  it('kode tidak ikut disimpan setelah verifikasi berhasil', async () => {
    const w = await kirim({ kode: 'abcd2345' })
    await w.get('[data-testid="lanjut-aktivasi"]').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'aktivasi-data' })
    const tersimpan = JSON.stringify({ ...sessionStorage, ...localStorage })
    expect(tersimpan).toContain('0090025039')
    expect(tersimpan).not.toMatch(/ABCD-?2345|kode_aktivasi/i)
  })

  it('429: tunggu lama tampil dalam menit, dan tidak berlaku untuk identitas lain', async () => {
    cekAktivasi.mockRejectedValueOnce({ tipe: 'batas', retryAfter: 300 })
    const w = await kirim({ kode: 'abcd2345' })
    expect(w.get('[data-testid="galat-verifikasi"]').text()).toContain('Coba lagi dalam 5 menit.')
    expect(w.get('button[type="submit"]').element.disabled).toBe(true)

    await w.get('#identitas').setValue('0090025040')
    await tunggu()
    expect(w.find('[data-testid="galat-verifikasi"]').exists()).toBe(false)
    expect(w.get('button[type="submit"]').element.disabled).toBe(false)
  })
})
