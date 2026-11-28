import { describe, it, expect } from 'vitest'
import { resumenCiclo, type LecturaParaResumen } from '../src/utils/resumenCiclo.js'

const tanques = [{ id: 't1', nombre: 'Tanque 1', ft: 5.3, mi: 0 }, { id: 't2', nombre: 'Tanque 2', ft: 5.2, mi: 0 }]
const tq = (tanqueId: string, mi: number, mf: number, bph: number, aysBls = 0, trasegado?: number) => ({
  tanqueId, mi, mf, bph, th: 1, bpd: bph * 24, aysBls, ...(trasegado ? { trasegado } : {}),
})
const lectura = (hora: number, t1: ReturnType<typeof tq>, t2: ReturnType<typeof tq>, qg?: number): LecturaParaResumen => ({
  hora, tanques: [t1, t2], ...(qg !== undefined ? { gas: { qg } } : {}),
})

describe('resumenCiclo', () => {
  it('sin lecturas: solo el conteo en 0, nada inventado', () => {
    expect(resumenCiclo(tanques, [])).toEqual({ nLecturas: 0 })
  })

  it('toma BPH, BPD, A&S y QG de la ÚLTIMA lectura (sumando los tanques) y cuenta las lecturas', () => {
    const r = resumenCiclo(tanques, [
      lectura(1, tq('t1', 0, 0, 0), tq('t2', 0, 1, 5.2, 12.48), 9.5),
      lectura(2, tq('t1', 0, 0, 0), tq('t2', 1, 3, 10.4, 24.96), 9.64),
    ])
    expect(r.nLecturas).toBe(2)
    expect(r.ultima?.hora).toBe(2)
    expect(r.ultima?.bph).toBeCloseTo(10.4, 9)
    expect(r.ultima?.bpd).toBeCloseTo(249.6, 9)
    expect(r.ultima?.aysBls).toBeCloseTo(24.96, 9)
    expect(r.ultima?.qg).toBe(9.64)
  })

  it('suma varios tanques de la misma lectura', () => {
    const r = resumenCiclo(tanques, [lectura(1, tq('t1', 0, 2, 10.6, 5), tq('t2', 0, 1, 5.2, 2.5))])
    expect(r.ultima).toMatchObject({ bph: 15.8, aysBls: 7.5 })
    expect(r.ultima?.bpd).toBeCloseTo(379.2, 6)
  })

  it('sin gas en la última lectura, QG queda sin valor (no 0)', () => {
    const r = resumenCiclo(tanques, [lectura(1, tq('t1', 0, 0, 0), tq('t2', 0, 1, 5.2))])
    expect(r.ultima).toBeDefined()
    expect(r.ultima).not.toHaveProperty('qg')
  })

  it('Desplazado total = el de la alerta de balance (medida inicial × factor + Σ BPH × horas)', () => {
    // t2: parte de 2 pulg (10.4 Bls), produce 5.2 + 10.4 Bls en dos horas y termina en 5 pulg (26 Bls)
    const r = resumenCiclo(tanques, [
      lectura(1, tq('t1', 0, 0, 0), tq('t2', 2, 3, 5.2)),
      lectura(2, tq('t1', 0, 0, 0), tq('t2', 3, 5, 10.4)),
    ])
    expect(r.desplazadoTotal).toBeCloseTo(10.4 + 5.2 + 10.4, 6) // 26
  })

  it('Trasegable = existencia medida en la última lectura (Σ medida final × factor)', () => {
    const r = resumenCiclo(tanques, [lectura(1, tq('t1', 0, 2, 10.6), tq('t2', 0, 3, 15.6))])
    expect(r.trasegable).toBeCloseTo(2 * 5.3 + 3 * 5.2, 6) // 26.2
  })

  it('con trasegado, el desplazado sigue incluyendo lo que se llevó el vacuum (producción real)', () => {
    // el tanque 2 baja de 10 a 2 pulg pero un vacuum retiró 70 Bls: producción = (2-10)*5.2+70 = 28.4
    const r = resumenCiclo(tanques, [lectura(1, tq('t1', 0, 0, 0), tq('t2', 10, 2, 28.4, 0, 70))])
    expect(r.desplazadoTotal).toBeCloseTo(10 * 5.2 + 28.4, 6) // 80.4
    expect(r.trasegable).toBeCloseTo(2 * 5.2, 6)
  })
})
