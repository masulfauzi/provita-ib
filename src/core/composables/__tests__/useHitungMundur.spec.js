import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { useHitungMundur } from '../useHitungMundur'

function pasang(selesai) {
  let hitung
  mount({ setup: () => ((hitung = useHitungMundur(selesai)), () => null) })
  return hitung
}

describe('useHitungMundur', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('menghitung sampai 0 lalu memanggil `selesai` sekali', () => {
    const selesai = vi.fn()
    const { sisa, mulai } = pasang(selesai)
    mulai(3)
    vi.advanceTimersByTime(1000)
    expect(sisa.value).toBe(2)
    vi.advanceTimersByTime(10_000)
    expect(sisa.value).toBe(0)
    expect(selesai).toHaveBeenCalledTimes(1)
  })

  it('tunggu satu jam tetap tepat walau timer tertahan di tab latar belakang', () => {
    const { sisa, mulai } = pasang()
    mulai(3600)
    vi.setSystemTime(Date.now() + 30 * 60_000) // jam jalan, timer tidak
    vi.advanceTimersByTime(1000)
    expect(sisa.value).toBe(1799)
  })

  it('berhenti: sisa kembali 0 tanpa memanggil `selesai`', () => {
    const selesai = vi.fn()
    const { sisa, mulai, berhenti } = pasang(selesai)
    mulai(60)
    berhenti()
    vi.advanceTimersByTime(120_000)
    expect(sisa.value).toBe(0)
    expect(selesai).not.toHaveBeenCalled()
  })
})
