import { describe, expect, it } from 'vitest'
import { formatKode, normalisasiKode, rapikanInputKode } from '../kode'

describe('kode aktivasi', () => {
  it.each([
    ['abcd2345', 'ABCD-2345'],
    [' abcd - 2345\n', 'ABCD-2345'],
    ['ABCD–2345', 'ABCD-2345'],
    ['ab cd 23 45', 'ABCD-2345'],
    ['abcd', 'ABCD'],
    ['abcd2', 'ABCD-2'],
    ['ABCD-', 'ABCD'],
    ['', ''],
    [undefined, ''],
  ])('format %j → %j', (masukan, hasil) => {
    expect(formatKode(masukan)).toBe(hasil)
  })

  it('normalisasi membuang spasi & tanda hubung, kelebihan karakter tidak dipotong', () => {
    expect(normalisasiKode(' abcd-2345 ')).toBe('ABCD2345')
    expect(formatKode('abcd23456')).toBe('ABCD-23456')
  })

  it.each([
    // [isi input, posisi kursor, hasil, posisi kursor baru]
    ['ABCDe', 5, 'ABCD-E', 6],
    ['ABxCD-2345', 3, 'ABXC-D2345', 3],
    ['ABCD2345', 4, 'ABCD-2345', 4],
    ['ABC-2345', 3, 'ABC2-345', 3],
  ])('kursor tetap di tempatnya: %s (%i)', (isi, kursor, hasil, kursorBaru) => {
    const el = document.createElement('input')
    el.value = isi
    el.setSelectionRange(kursor, kursor)
    rapikanInputKode(el)
    expect(el.value).toBe(hasil)
    expect(el.selectionStart).toBe(kursorBaru)
  })
})
