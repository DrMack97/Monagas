// packages/core/src/utils/horasDuplicadas.ts
//
// Marcas horarias DUPLICADAS (requisito 1 del informe 1.0.10): en un ciclo de 24 H salían 25 lecturas porque el operador guardaba
// dos veces la misma hora (por ejemplo, un toque doble o reabrir y volver a guardar). Dos lecturas son "de la misma hora" si su
// hora entera más cercana (la que se muestra en la tabla y en los reportes: 8:52 → 09:00, 9:07 → 09:00) coincide en fecha y hora.
//
//   · lecturaDeLaMismaHora: antes de guardar, ¿ya hay una lectura de la hora a la que se va a registrar esta? → pide confirmar.
//   · idsConHoraRepetida:   en la tabla, ¿cuáles lecturas comparten hora con otra? → se marcan para que el operador anule la que sobra.
//
// Las lecturas anuladas no cuentan (el que llama pasa solo las activas). Sin imports relativos a propósito (Jest suelto).

import { redondearAHoraEntera } from './hora.js'

interface ConMarca {
  id: string
  hora: number
  timestamp: Date | { toDate(): Date }
}

function aDate(t: Date | { toDate(): Date }): Date {
  return t instanceof Date ? t : t.toDate()
}

/** "2026-11-04T09": día y hora entera (hora local) a la que pertenece la lectura. */
export function claveHoraEntera(t: Date | { toDate(): Date }): string {
  const d = redondearAHoraEntera(aDate(t))
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}`
}

/** La lectura activa que ya cubre la hora entera de `ahora`, si hay una (la más reciente si hubiera varias). */
export function lecturaDeLaMismaHora<T extends ConMarca>(lecturas: T[], ahora: Date): T | undefined {
  const clave = claveHoraEntera(ahora)
  for (let i = lecturas.length - 1; i >= 0; i--) {
    if (claveHoraEntera(lecturas[i].timestamp) === clave) return lecturas[i]
  }
  return undefined
}

/** Ids de las lecturas que comparten su hora entera con otra del mismo ciclo. */
export function idsConHoraRepetida(lecturas: ConMarca[]): Set<string> {
  const porClave = new Map<string, string[]>()
  for (const l of lecturas) {
    const clave = claveHoraEntera(l.timestamp)
    porClave.set(clave, [...(porClave.get(clave) ?? []), l.id])
  }
  const repetidas = new Set<string>()
  for (const ids of porClave.values()) if (ids.length > 1) ids.forEach((id) => repetidas.add(id))
  return repetidas
}

/** Texto del aviso al guardar una lectura de una hora que ya tiene lectura. */
export function textoHoraRepetida(existente: Pick<ConMarca, 'hora' | 'timestamp'>): string {
  const d = redondearAHoraEntera(aDate(existente.timestamp))
  const hh = `${String(d.getHours()).padStart(2, '0')}:00`
  return `Ya existe la lectura #${existente.hora} de las ${hh}: esta tendría la misma hora y podría ser un duplicado.`
}
