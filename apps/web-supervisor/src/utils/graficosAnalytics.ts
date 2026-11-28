// src/utils/graficosAnalytics.ts
//
// Datos de los dos gráficos de Analytics (requisito 7 del informe 1.0.10), calculados sobre las evaluaciones REALES: nada de
// cifras inventadas. Funciones puras para poder probarlas sin dibujar nada.
//
//   · produccionPorDia: BPD (Bls/día) de las evaluaciones OFICIALES, sumado por día de cierre en los últimos N días (si ese día
//     cerraron varios pozos se suman: es la producción de todos los pozos visibles). Los días sin cierres salen en 0 para que el
//     eje de tiempo sea continuo.
//   · aprobacionesPorSupervisor: cuántas veces cada supervisor aprobó y rechazó (todas las entradas de `aprobaciones`).

import type { IEvaluacion, Rol } from '@core/types'

export interface PuntoProduccion {
  /** "YYYY-MM-DD" (hora local), clave del día. */
  clave: string
  /** Etiqueta corta para el eje: "04/11". */
  dia: string
  /** Σ BPD promedio de las evaluaciones oficiales cerradas ese día (Bls/día). */
  bpd: number
  /** Cuántas evaluaciones oficiales cerraron ese día. */
  evaluaciones: number
}

export interface AprobacionesDeSupervisor {
  uid: string
  rol: Rol
  aprobadas: number
  rechazadas: number
  total: number
}

const dos = (n: number) => String(n).padStart(2, '0')
export const claveDia = (d: Date): string => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`

function aDate(valor: unknown): Date | null {
  if (!valor) return null
  const v = valor as { toDate?: () => Date }
  const d = typeof v.toDate === 'function' ? v.toDate() : new Date(valor as string | number | Date)
  return Number.isFinite(d.getTime()) ? d : null
}

export function produccionPorDia(evaluaciones: IEvaluacion[], dias = 14, ahora: Date = new Date()): PuntoProduccion[] {
  // Eje continuo: los últimos `dias` días, el más reciente al final.
  const puntos: PuntoProduccion[] = []
  const porClave = new Map<string, PuntoProduccion>()
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i)
    const p: PuntoProduccion = { clave: claveDia(d), dia: `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`, bpd: 0, evaluaciones: 0 }
    puntos.push(p)
    porClave.set(p.clave, p)
  }
  for (const e of evaluaciones) {
    if (e.estado !== 'OFICIAL') continue
    const bpd = e.resultados?.bpdPromedio
    if (typeof bpd !== 'number' || !Number.isFinite(bpd)) continue
    const fecha = aDate(e.fechaCierre) ?? aDate(e.creadoEn)
    const p = fecha ? porClave.get(claveDia(fecha)) : undefined
    if (!p) continue // fuera de la ventana
    p.bpd += bpd
    p.evaluaciones += 1
  }
  return puntos
}

export function aprobacionesPorSupervisor(evaluaciones: IEvaluacion[]): AprobacionesDeSupervisor[] {
  const porUid = new Map<string, AprobacionesDeSupervisor>()
  for (const e of evaluaciones) {
    for (const a of e.aprobaciones ?? []) {
      if (!a?.uid) continue
      const fila = porUid.get(a.uid) ?? { uid: a.uid, rol: a.rol, aprobadas: 0, rechazadas: 0, total: 0 }
      if (a.accion === 'APROBAR') fila.aprobadas += 1
      else if (a.accion === 'RECHAZAR') fila.rechazadas += 1
      else continue
      fila.total += 1
      porUid.set(a.uid, fila)
    }
  }
  return [...porUid.values()].sort((a, b) => b.total - a.total || a.uid.localeCompare(b.uid))
}

/** Nombre a mostrar de un supervisor: el real si se pudo leer; si no, su rol y el final de su uid (nunca el uid entero). */
export function etiquetaSupervisor(fila: Pick<AprobacionesDeSupervisor, 'uid' | 'rol'>, nombres: Record<string, string>, uidActual?: string | null): string {
  if (nombres[fila.uid]) return nombres[fila.uid] + (fila.uid === uidActual ? ' (tú)' : '')
  const rol = fila.rol === 'GERENTE' ? 'Gerente' : fila.rol === 'SUP_AREA' ? 'Supervisor de Área' : fila.rol
  return `${rol} …${fila.uid.slice(-4)}` + (fila.uid === uidActual ? ' (tú)' : '')
}
