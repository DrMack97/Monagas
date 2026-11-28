// Datos de los gráficos de Analytics: producción por día y aprobaciones por supervisor (sobre evaluaciones reales).

import { aprobacionesPorSupervisor, claveDia, etiquetaSupervisor, produccionPorDia } from '../graficosAnalytics'

const AHORA = new Date(2026, 10, 20, 15, 0) // 20/11/2026
const ev = (id: string, estado: string, bpd: number | undefined, cierre: Date | undefined, extra: Record<string, unknown> = {}) =>
  ({ id, estado, pozoId: 'p', zona: 'MONAGAS', ...(cierre ? { fechaCierre: cierre } : {}), ...(bpd !== undefined ? { resultados: { bpdPromedio: bpd } } : {}), ...extra }) as any

describe('produccionPorDia', () => {
  it('devuelve un eje continuo de N días terminando hoy, con ceros donde no hubo cierres', () => {
    const p = produccionPorDia([], 14, AHORA)
    expect(p).toHaveLength(14)
    expect(p[13]).toMatchObject({ clave: '2026-11-20', dia: '20/11', bpd: 0, evaluaciones: 0 })
    expect(p[0].clave).toBe('2026-11-07')
  })

  it('suma el BPD de las evaluaciones OFICIALES por día de cierre (varios pozos el mismo día se suman)', () => {
    const p = produccionPorDia([
      ev('a', 'OFICIAL', 120, new Date(2026, 10, 19, 8)),
      ev('b', 'OFICIAL', 80.5, new Date(2026, 10, 19, 22)),
      ev('c', 'OFICIAL', 100, new Date(2026, 10, 20, 7)),
    ], 14, AHORA)
    expect(p.find((x) => x.clave === '2026-11-19')).toMatchObject({ bpd: 200.5, evaluaciones: 2 })
    expect(p.find((x) => x.clave === '2026-11-20')).toMatchObject({ bpd: 100, evaluaciones: 1 })
  })

  it('ignora las que no son oficiales, las sin resultados y las fuera de la ventana', () => {
    const p = produccionPorDia([
      ev('a', 'EN_CURSO', 500, new Date(2026, 10, 20)),
      ev('b', 'PENDIENTE_SUPERVISOR', 500, new Date(2026, 10, 20)),
      ev('c', 'OFICIAL', undefined, new Date(2026, 10, 20)),
      ev('d', 'OFICIAL', 999, new Date(2026, 9, 1)), // hace mucho
      ev('e', 'OFICIAL', 999, new Date(2026, 10, 25)), // futuro
    ], 14, AHORA)
    expect(p.reduce((acc, x) => acc + x.bpd, 0)).toBe(0)
  })

  it('sin fecha de cierre usa la de creación; lee Timestamps de Firestore', () => {
    const p = produccionPorDia([
      ev('a', 'OFICIAL', 70, undefined, { creadoEn: new Date(2026, 10, 18, 9) }),
      ev('b', 'OFICIAL', 30, { toDate: () => new Date(2026, 10, 18, 23, 59) } as unknown as Date),
    ], 14, AHORA)
    expect(p.find((x) => x.clave === '2026-11-18')).toMatchObject({ bpd: 100, evaluaciones: 2 })
  })

  it('claveDia usa la hora local (23:59 sigue siendo ese día)', () => {
    expect(claveDia(new Date(2026, 10, 4, 23, 59))).toBe('2026-11-04')
  })
})

const aprob = (uid: string, accion: 'APROBAR' | 'RECHAZAR', rol = 'GERENTE') => ({ uid, accion, rol, timestamp: new Date() })

describe('aprobacionesPorSupervisor', () => {
  it('cuenta aprobadas y rechazadas por supervisor, de mayor a menor actividad', () => {
    const filas = aprobacionesPorSupervisor([
      ev('1', 'OFICIAL', 1, undefined, { aprobaciones: [aprob('g1', 'RECHAZAR'), aprob('g1', 'APROBAR')] }),
      ev('2', 'OFICIAL', 1, undefined, { aprobaciones: [aprob('g1', 'APROBAR'), aprob('s1', 'APROBAR', 'SUP_AREA')] }),
    ])
    expect(filas).toEqual([
      { uid: 'g1', rol: 'GERENTE', aprobadas: 2, rechazadas: 1, total: 3 },
      { uid: 's1', rol: 'SUP_AREA', aprobadas: 1, rechazadas: 0, total: 1 },
    ])
  })

  it('sin aprobaciones devuelve una lista vacía; ignora entradas incompletas', () => {
    expect(aprobacionesPorSupervisor([ev('1', 'EN_CURSO', undefined, undefined)])).toEqual([])
    expect(aprobacionesPorSupervisor([ev('1', 'OFICIAL', 1, undefined, { aprobaciones: [{ accion: 'APROBAR' }, { uid: 'x', accion: 'OTRA' }] })])).toEqual([])
  })
})

describe('etiquetaSupervisor', () => {
  it('usa el nombre real y marca "(tú)" al usuario actual', () => {
    expect(etiquetaSupervisor({ uid: 'g1', rol: 'GERENTE' }, { g1: 'Wily Vargas' }, 'g1')).toBe('Wily Vargas (tú)')
    expect(etiquetaSupervisor({ uid: 'g1', rol: 'GERENTE' }, { g1: 'Wily Vargas' }, 'otro')).toBe('Wily Vargas')
  })
  it('sin nombre muestra el rol y solo el final del uid (nunca el uid completo)', () => {
    expect(etiquetaSupervisor({ uid: 'zkGJQMuCiSSSzfblNMZMtdNUf4D3', rol: 'GERENTE' }, {})).toBe('Gerente …f4D3')
    expect(etiquetaSupervisor({ uid: 'abcd1234', rol: 'SUP_AREA' }, {})).toBe('Supervisor de Área …1234')
  })
})
