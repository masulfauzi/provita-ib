import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { cekAktivasi } from '@/modules/aktivasi/api'
import { handlers, resetDbMock } from '../handlers'

const server = setupServer(...handlers)
let body
server.events.on('request:start', async ({ request }) => {
  if (request.method === 'POST') body = await request.clone().json()
})

const andi = { identitas: '0090025039', no_rekening: '1100125039' }
const siti = { identitas: '0090025040', no_rekening: '1100225040' }
const osis = { identitas: 'NSB-000005', no_rekening: '1100519005' }
const PESAN_LEMBAGA =
  'Internet Banking dan aplikasi mobile tidak tersedia untuk nasabah lembaga. Hubungi teller Bank Mini.'
const galat = (data) => cekAktivasi(data).catch((e) => e)

describe('mock POST /nasabah/aktivasi/cek', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
  afterAll(() => server.close())
  beforeEach(() => {
    sessionStorage.clear()
    resetDbMock()
  })
  afterEach(() => server.resetHandlers())

  describe('kode tidak wajib (bawaan)', () => {
    it('kode kosong tidak ikut dikirim dan diterima', async () => {
      expect(await cekAktivasi({ ...andi, kode_aktivasi: '' })).toMatchObject({
        nama: 'Andi Pratama',
      })
      expect(body).toEqual(andi)
    })

    it('nomor rekening berspasi / bertanda hubung dikirim sebagai angka saja', async () => {
      expect(await cekAktivasi({ ...andi, no_rekening: '110 012-5039' })).toHaveProperty('nama')
      expect(body.no_rekening).toBe('1100125039')
    })

    it('kode diabaikan, pesan lama tidak berubah', async () => {
      expect(await cekAktivasi({ ...andi, kode_aktivasi: 'ZZZZ-9999' })).toHaveProperty('nama')
      const e = await galat({ ...andi, no_rekening: '999' })
      expect(e.fieldErrors).toEqual({
        identitas: 'NISN/No. nasabah atau nomor rekening tidak cocok.',
      })
    })
  })

  describe('nasabah lembaga', () => {
    it('ditolak 422 di errors.identitas tanpa mengurangi sisa percobaan', async () => {
      for (const data of [osis, { ...osis, identitas: '000005' }, osis]) {
        const e = await galat(data)
        expect(e.tipe).toBe('validasi')
        expect(e.fieldErrors).toEqual({ identitas: PESAN_LEMBAGA })
        expect(e.data).not.toHaveProperty('sisa_percobaan')
      }
    })

    it('rekening salah tetap dijawab pesan umum', async () => {
      const e = await galat({ ...osis, no_rekening: '999' })
      expect(e.fieldErrors).toEqual({
        identitas: 'NISN/No. nasabah atau nomor rekening tidak cocok.',
      })
    })

    it('ditolak juga saat server mewajibkan kode', async () => {
      sessionStorage.setItem('ib-mock:skenario', 'kode-wajib')
      const e = await galat({ ...osis, kode_aktivasi: 'ABCD2345' })
      expect(e.fieldErrors).toEqual({ identitas: PESAN_LEMBAGA })
    })
  })

  describe('kode wajib (?mock=kode-wajib)', () => {
    beforeEach(() => sessionStorage.setItem('ib-mock:skenario', 'kode-wajib'))

    it('kode dikirim tanpa pemisah dan diterima bila cocok', async () => {
      expect(await cekAktivasi({ ...andi, kode_aktivasi: 'abcd-2345' })).toHaveProperty('nama')
      expect(body).toEqual({ ...andi, kode_aktivasi: 'ABCD2345' })
    })

    it('kode kosong → errors.kode_aktivasi, tidak mengurangi sisa percobaan', async () => {
      for (const data of [andi, { ...andi, no_rekening: '999' }]) {
        const e = await galat(data)
        expect(e.fieldErrors).toEqual({
          kode_aktivasi: 'Kode aktivasi wajib diisi. Minta kode ke teller Bank Mini.',
        })
        expect(e.data).not.toHaveProperty('sisa_percobaan')
      }
      const e = await galat({ ...andi, kode_aktivasi: 'ZZZZ9999' })
      expect(e.data.sisa_percobaan).toBe(4)
    })

    it('rekening salah, kode salah, dan kode milik orang lain dijawab sama', async () => {
      const pesan = []
      for (const data of [
        { ...andi, no_rekening: '999', kode_aktivasi: 'ABCD2345' },
        { ...andi, kode_aktivasi: 'ZZZZ9999' },
        { ...andi, kode_aktivasi: 'WXYZ6789' },
      ]) {
        const e = await galat(data)
        expect(Object.keys(e.fieldErrors)).toEqual(['identitas'])
        pesan.push(e.fieldErrors.identitas)
      }
      expect(new Set(pesan)).toEqual(
        new Set([
          'Data aktivasi tidak cocok. Periksa NISN/No. nasabah, nomor rekening, dan kode aktivasi.',
        ]),
      )
    })

    it('akun sudah aktif: 409 bila identitas + rekening cocok, walau kode tidak berlaku', async () => {
      expect((await galat({ ...siti, kode_aktivasi: 'ZZZZ9999' })).kode).toBe('SUDAH_AKTIVASI')
      expect((await galat({ ...siti, no_rekening: '9', kode_aktivasi: 'ZZZZ9999' })).tipe).toBe(
        'validasi',
      )
    })
  })
})
