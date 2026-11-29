import { describe, it, expect } from 'vitest'
import { claveHoraEntera, idsConHoraRepetida, lecturaDeLaMismaHora, textoHoraRepetida } from '../src/utils/horasDuplicadas.js'
import { motivosDeConfirmacion } from '../src/utils/confirmacionGuardado.js'

const l = (id: string, hora: number, ts: Date) => ({ id, hora, timestamp: ts })
const T = (h: number, m: number, dia = 4) => new Date(2026, 10, dia, h, m)

describe('claveHoraEntera', () => {
  it('usa la hora entera MÁS CERCANA (8:52 y 9:07 son de las 09:00)', () => {
    expect(claveHoraEntera(T(8, 52))).toBe('2026-11-04T09')
    expect(claveHoraEntera(T(9, 7))).toBe('2026-11-04T09')
    expect(claveHoraEntera(T(9, 30))).toBe('2026-11-04T10')
  })
  it('23:52 cuenta como 00:00 del día siguiente (la fecha también cuenta)', () => {
    expect(claveHoraEntera(T(23, 52))).toBe('2026-11-05T00')
  })
  it('acepta Timestamps de Firestore', () => {
    expect(claveHoraEntera({ toDate: () => T(14, 10) })).toBe('2026-11-04T14')
  })
})

describe('lecturaDeLaMismaHora (antes de guardar)', () => {
  const lecturas = [l('a', 1, T(8, 52)), l('b', 2, T(10, 3))]
  it('encuentra la lectura que ya cubre esa hora entera', () => {
    expect(lecturaDeLaMismaHora(lecturas, T(9, 5))?.id).toBe('a') // 09:00
    expect(lecturaDeLaMismaHora(lecturas, T(9, 29))?.id).toBe('a')
  })
  it('una hora distinta, o la misma hora de OTRO día, no es duplicado', () => {
    expect(lecturaDeLaMismaHora(lecturas, T(9, 31))?.id).toBe('b') // 9:31 redondea a las 10:00 → coincide con la de las 10:03
    expect(lecturaDeLaMismaHora(lecturas, T(11, 0))).toBeUndefined()
    expect(lecturaDeLaMismaHora(lecturas, T(9, 5, 5))).toBeUndefined()
  })
  it('sin lecturas no hay duplicado', () => {
    expect(lecturaDeLaMismaHora([], T(9, 0))).toBeUndefined()
  })
})

describe('idsConHoraRepetida (marcar en la tabla)', () => {
  it('marca todas las lecturas que comparten hora con otra, y solo esas', () => {
    const ids = idsConHoraRepetida([
      l('a', 1, T(8, 52)), l('b', 2, T(9, 7)), // las dos son de las 09:00
      l('c', 3, T(10, 1)), l('d', 4, T(11, 2)), l('e', 5, T(11, 20)), l('f', 6, T(11, 25)), // d,e,f de las 11:00
    ])
    expect([...ids].sort()).toEqual(['a', 'b', 'd', 'e', 'f'])
  })
  it('sin repetidas, vacío', () => {
    expect(idsConHoraRepetida([l('a', 1, T(8, 0)), l('b', 2, T(9, 0))]).size).toBe(0)
  })
  it('25 lecturas en un ciclo de 24 H: la que sobra queda señalada junto a su par', () => {
    const lecturas = Array.from({ length: 24 }, (_, i) => l(`h${i}`, i + 1, new Date(2026, 10, 4, 9 + i, 5)))
    lecturas.splice(10, 0, l('dup', 11, new Date(2026, 10, 4, 19, 6))) // una repetida de las 19:00
    expect(lecturas).toHaveLength(25)
    const marcadas = idsConHoraRepetida(lecturas)
    expect(marcadas.has('dup')).toBe(true)
    expect(marcadas.size).toBe(2)
  })
})

describe('textoHoraRepetida y la confirmación', () => {
  it('nombra la lectura existente y su hora', () => {
    expect(textoHoraRepetida(l('a', 5, T(8, 52)))).toBe('Ya existe la lectura #5 de las 09:00: esta tendría la misma hora y podría ser un duplicado.')
  })
  it('la hora repetida es un motivo más para pedir confirmación', () => {
    const aviso = textoHoraRepetida(l('a', 5, T(8, 52)))
    expect(motivosDeConfirmacion({ camposEnCero: [], rangos: [], balanceRojo: [], horaRepetida: aviso })).toEqual([aviso])
    expect(motivosDeConfirmacion({ camposEnCero: [], rangos: [], balanceRojo: [] })).toEqual([])
  })
})
