// Corrección del 2026-11-30: A&S como % y BPH/BPD por nivel (el trasegado ya no los altera, pero SÍ cuenta en el desplazado).
import { describe, it, expect } from 'vitest'
import { aysPorcentaje } from '../src/utils/aysPorcentaje.js'
import { balanceMasas } from '../src/utils/balanceMasas.js'
import { desplazadoDeLectura } from '../src/utils/exportesExcel.js'
import { resumenCiclo } from '../src/utils/resumenCiclo.js'
import { calcTanque } from '../src/calculos/tanque.js'

describe('aysPorcentaje', () => {
  it('un tanque: es el % que digitó el Operador (aysBls ÷ bruto sin diluyente)', () => {
    expect(aysPorcentaje([{ aysBls: 12, netos: 108 }])).toBeCloseTo(10, 9)
  })
  it('varios tanques: promedio ponderado por lo que aportó cada uno', () => {
    // t1: 100 bruto al 10 % = 10; t2: 300 bruto al 20 % = 60  →  70 ÷ 400 = 17.5 %
    expect(aysPorcentaje([{ aysBls: 10, netos: 90 }, { aysBls: 60, netos: 240 }])).toBeCloseTo(17.5, 9)
  })
  it('sin producción en el intervalo no hay con qué ponderar: usa el % digitado (promedio simple)', () => {
    expect(aysPorcentaje([{ aysBls: 0, netos: 0, aysPct: 12 }, { aysBls: 0, netos: 0, aysPct: 8 }])).toBeCloseTo(10, 9)
  })
  it('sin ningún dato devuelve undefined (nada inventado)', () => {
    expect(aysPorcentaje([])).toBeUndefined()
    expect(aysPorcentaje([{ aysBls: 0, netos: 0 }])).toBeUndefined()
  })
})

describe('resumenCiclo — A&S en %', () => {
  it('la última lectura trae aysPct; si no hay dato no se inventa', () => {
    const tanques = [{ id: 't1', nombre: 'T1', ft: 5.2, mi: 0 }]
    const l = (aysBls: number, netos: number) => ({ hora: 1, tanques: [{ tanqueId: 't1', mi: 0, mf: 1, bph: 5, th: 1, bpd: 120, aysBls, netos }] })
    expect(resumenCiclo(tanques, [l(12, 108)]).ultima?.aysPct).toBeCloseTo(10, 9)
    expect(resumenCiclo(tanques, [l(0, 0)]).ultima?.aysPct).toBeUndefined()
  })
})

describe('trasegado: no altera el BPH/BPD de la hora, pero sí el desplazado', () => {
  // El caso del cliente: primera lectura, el nivel sube 1 pulgada (5.2 Bls) y se declararon 117 Bls trasegados.
  const base = { mi: 0, mf: 1, ft: 5.2, th: 1, reductor: 0, aysPct: 0 }

  it('por nivel: BPH = 5.2 y BPD = 124.8 (lo que ve el Operador y se reporta)', () => {
    const r = calcTanque(base)
    expect(r.bph).toBeCloseTo(5.2, 9)
    expect(r.bpd).toBeCloseTo(124.8, 9)
  })

  it('con trasegado (lo desplazado): 5.2 + 117 = 122.2 Bls en la hora', () => {
    expect(calcTanque({ ...base, trasegado: 117 }).bph * 1).toBeCloseTo(122.2, 9)
  })

  it('lectura nueva: el desplazado guardado suma el trasegado aunque el bph no', () => {
    const lectura = { tanques: [{ tanqueId: 't1', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: 5.2, bpd: 124.8, aysBls: 0, netos: 124.8, trasegado: 117, desplazado: 122.2 }] } as any
    expect(desplazadoDeLectura(lectura)).toBeCloseTo(122.2, 9)
  })

  it('lectura vieja (sin `desplazado`): su bph ya incluía el trasegado, se usa bph × horas como siempre', () => {
    const vieja = { tanques: [{ tanqueId: 't1', mi: 0, mf: 1, dif: 1, th: 2, reductor: 0, bph: 61.1, bpd: 1466.4, aysBls: 0, netos: 1466.4, trasegado: 117 }] } as any
    expect(desplazadoDeLectura(vieja)).toBeCloseTo(122.2, 9)
  })

  it('el balance de masas sigue cuadrando: usa el desplazado (nivel + trasegado), no el bph por nivel', () => {
    const tanques = [{ id: 't1', nombre: 'T1', ft: 5.2, mi: 0 }]
    // nivel baja de 30 a 10 pulg (−104 Bls) con 117 Bls trasegados: se produjeron 13 Bls en la hora
    const lect = { tanques: [{ tanqueId: 't1', mi: 30, mf: 10, bph: 0, th: 1, trasegado: 117, desplazado: 13 }] }
    const b = balanceMasas(tanques, [lect])
    expect(b.residuoTotal).toBeCloseTo(0, 9)
    expect(b.nivel).toBe('OK')
  })
})
