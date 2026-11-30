// Numeración de las lecturas de un ciclo: nunca se repite aunque se anule una fila intermedia.
import { describe, it, expect } from 'vitest'
import { siguienteHora, ordenarLecturas } from '../src/utils/siguienteHora.js'

describe('siguienteHora', () => {
  it('ciclo vacío: la primera es la #1', () => {
    expect(siguienteHora([])).toBe(1)
  })
  it('sin anulaciones: es la cantidad de lecturas + 1 (como siempre)', () => {
    expect(siguienteHora([{ hora: 1 }, { hora: 2 }, { hora: 3 }])).toBe(4)
  })
  it('anulando una intermedia (la #3 de 10) la siguiente es la #11, NO la #10 que ya existe', () => {
    const todas = Array.from({ length: 10 }, (_, i) => ({ hora: i + 1 }))
    expect(siguienteHora(todas)).toBe(11) // las diez, contando la anulada
    const soloActivas = todas.filter((l) => l.hora !== 3)
    expect(soloActivas.length + 1).toBe(10) // el cálculo viejo: chocaba con la #10 activa
  })
  it('si se anula la última, su número no se reutiliza', () => {
    expect(siguienteHora([{ hora: 1 }, { hora: 2 }, { hora: 3 }])).toBe(4) // la #3 anulada sigue en la lista de "todas"
  })
  it('ignora números inválidos de datos viejos', () => {
    expect(siguienteHora([{ hora: 2 }, { hora: Number.NaN }, {}])).toBe(3)
  })
})

describe('ordenarLecturas', () => {
  it('ordena por número de hora', () => {
    expect(ordenarLecturas([{ hora: 3 }, { hora: 1 }, { hora: 2 }]).map((l) => l.hora)).toEqual([1, 2, 3])
  })
  it('datos antiguos con el mismo número: desempata por el momento en que se tomaron (la más reciente al final)', () => {
    const vieja = { id: 'zzz', hora: 10, timestamp: new Date(2026, 10, 4, 9) }
    const nueva = { id: 'aaa', hora: 10, timestamp: new Date(2026, 10, 4, 14) }
    // por id (orden de Firestore) la "nueva" saldría antes; por tiempo debe salir al final
    expect(ordenarLecturas([nueva, vieja]).map((l) => l.id)).toEqual(['zzz', 'aaa'])
  })
  it('acepta Timestamp de Firestore (toMillis) y no muta el arreglo original', () => {
    const a = { hora: 1, timestamp: { toMillis: () => 200 } }
    const b = { hora: 1, timestamp: { toMillis: () => 100 } }
    const original = [a, b]
    expect(ordenarLecturas(original)).toEqual([b, a])
    expect(original).toEqual([a, b])
  })
})
