// packages/core/src/utils/resumenCiclo.ts
//
// Resumen del ciclo en curso para el mini-dashboard del Home del Operador (requisito 2 del informe 1.0.10): los valores de la
// ÚLTIMA lectura cargada más el desplazado total y lo trasegable del ciclo. Todo sale de lo ya capturado; sin lecturas no se
// inventa nada (los valores quedan undefined y la pantalla muestra "—").
//
//   · N° de lecturas   = lecturas que cuentan (las anuladas no están: el que llama pasa solo las activas).
//   · BPH / BPD / A&S  = suma de los tanques de la última lectura. A&S se muestra como PORCENTAJE (`aysPct`, el que digita el
//                        Operador; ver aysPorcentaje); `aysBls` queda como dato complementario.
//   · QG               = Qg de la última lectura con gas (MMSCFD), si el pozo tiene Placa y Meter Run.
//   · Desplazado total = el mismo "Desplazamiento total" de la alerta de balance de masas (Σ por tanque de: medida inicial del
//                        ciclo × factor + Σ BPH × horas), así lo que ve en el Home coincide con la pantalla Registro.
//   · Trasegable       = existencia medida en los tanques en la última lectura (Σ medida final × factor): lo que queda por
//                        trasegar. Es el mismo valor que la ventana Existencia/Trasegable del Reporte precarga.

import { balanceMasas } from './balanceMasas.js'
import type { TanqueBalanceInput, LecturaBalance } from './balanceMasas.js'
import { aysPorcentaje } from './aysPorcentaje.js'

export interface LecturaParaResumen extends LecturaBalance {
  hora: number
  tanques: (LecturaBalance['tanques'][number] & { bpd: number; aysBls: number; netos?: number; aysPct?: number })[]
  gas?: { qg: number }
}

export interface ResumenCiclo {
  nLecturas: number
  /** Solo si hay al menos una lectura. */
  ultima?: { hora: number; bph: number; bpd: number; aysBls: number; /** A&S en % (undefined si no hay dato). */ aysPct?: number; qg?: number }
  desplazadoTotal?: number
  trasegable?: number
}

export function resumenCiclo(tanquesPozo: TanqueBalanceInput[], lecturas: LecturaParaResumen[]): ResumenCiclo {
  if (lecturas.length === 0) return { nLecturas: 0 }
  const u = lecturas[lecturas.length - 1]
  const suma = (campo: 'bph' | 'bpd' | 'aysBls') => u.tanques.reduce((acc, t) => acc + (Number.isFinite(t[campo]) ? t[campo] : 0), 0)
  const balance = balanceMasas(tanquesPozo, lecturas)
  return {
    nLecturas: lecturas.length,
    ultima: { hora: u.hora, bph: suma('bph'), bpd: suma('bpd'), aysBls: suma('aysBls'), ...(aysPorcentaje(u.tanques) !== undefined && { aysPct: aysPorcentaje(u.tanques) }), ...(u.gas && Number.isFinite(u.gas.qg) && { qg: u.gas.qg }) },
    desplazadoTotal: balance.desplazamientoTotal,
    trasegable: balance.existenteTotal,
  }
}
