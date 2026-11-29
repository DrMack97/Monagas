// src/hooks/useViajesDelCiclo.ts
//
// Viajes de vacuum del reporte ("+ Agregar viaje") que SE CONSERVAN durante todo el ciclo de evaluación (24 H).
//
// Antes la lista vivía solo en la pantalla (useState([])): al volver a abrir el Reporte en la hora siguiente empezaba vacía y
// el operador tenía que reingresar los viajes hora tras hora (requisito 3 del informe técnico 1.0.10).
//
// Cómo se conservan (dos capas, la más reciente manda):
//   1. BORRADOR LOCAL: cada cambio se guarda en localStorage del teléfono, con la clave del ciclo (evalId). Sobrevive a salir de
//      la pantalla, a cerrar la app y a quedarse sin señal, aunque el operador no haya pulsado "Guardar avance".
//   2. LO YA GUARDADO en el ciclo (reporteOperativo.viajesVacuum24h, de "Guardar avance"/envío a supervisión): se usa mientras
//      no haya borrador (por ejemplo, en otro teléfono o con la caché del navegador limpia).
// Como la clave es el evalId, al cerrar el ciclo (o empezar uno nuevo) la lista parte vacía sola: "hasta el cierre del ciclo
// diario o inicio de nuevo período". Los borradores de ciclos viejos se borran al escribir uno nuevo.

import { useCallback, useState } from 'react'
import type { IViajeVacuum } from '@core/types'
import { aInputDatetimeLocal } from '../utils/fechaInput'

/** Un viaje tal como se edita en pantalla (todo texto, la fecha en formato datetime-local). */
export interface ViajeForm {
  fechaHora: string
  empresa: string
  chofer: string
  volumen: string
  destino: string
}

export const VIAJE_VACIO: ViajeForm = { fechaHora: '', empresa: '', chofer: '', volumen: '', destino: '' }

const PREFIJO = 'willytank:viajes:'

function leerBorrador(evalId: string | undefined): ViajeForm[] | null {
  if (!evalId) return null
  try {
    const crudo = localStorage.getItem(PREFIJO + evalId)
    if (!crudo) return null
    const datos = JSON.parse(crudo)
    return Array.isArray(datos) ? (datos as ViajeForm[]) : null
  } catch {
    return null // almacenamiento no disponible o borrador dañado: se ignora
  }
}

function escribirBorrador(evalId: string, viajes: ViajeForm[]): void {
  try {
    // Los borradores de otros ciclos ya no sirven: se borran para que no se acumulen.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const clave = localStorage.key(i)
      if (clave && clave.startsWith(PREFIJO) && clave !== PREFIJO + evalId) localStorage.removeItem(clave)
    }
    localStorage.setItem(PREFIJO + evalId, JSON.stringify(viajes))
  } catch {
    /* sin almacenamiento local: la lista sigue funcionando en pantalla y con "Guardar avance" */
  }
}

/** Viajes ya guardados en el reporte del ciclo (con fechas de Firestore) → forma editable. */
export function viajesGuardadosAForm(guardados: IViajeVacuum[] | undefined): ViajeForm[] {
  return (guardados ?? []).map((v) => ({
    fechaHora: aInputDatetimeLocal(v.fechaHora) ?? '',
    empresa: v.empresa ?? '',
    chofer: v.chofer ?? '',
    volumen: v.volumen ? String(v.volumen) : '',
    destino: v.destino ?? '',
  }))
}

export function useViajesDelCiclo(evalId: string | undefined, guardados: IViajeVacuum[] | undefined) {
  // Lo editado en este ciclo (borrador). null = aún no se ha tocado: se muestra lo guardado.
  const [editados, setEditados] = useState<{ evalId: string | undefined; lista: ViajeForm[] | null }>(() => ({
    evalId,
    lista: leerBorrador(evalId),
  }))

  // Si cambia el ciclo (otro evalId), el estado de pantalla pertenece al ciclo anterior: se vuelve a leer el borrador del nuevo.
  const vigente = editados.evalId === evalId ? editados.lista : leerBorrador(evalId)

  const viajes = vigente ?? viajesGuardadosAForm(guardados)

  const setViajes = useCallback(
    (cambio: (previos: ViajeForm[]) => ViajeForm[]) => {
      setEditados((estado) => {
        const base = (estado.evalId === evalId ? estado.lista : leerBorrador(evalId)) ?? viajesGuardadosAForm(guardados)
        const lista = cambio(base)
        if (evalId) escribirBorrador(evalId, lista)
        return { evalId, lista }
      })
    },
    [evalId, guardados]
  )

  /** Borra el borrador del ciclo (al enviarlo a supervisión: el ciclo se cierra). */
  const limpiar = useCallback(() => {
    if (evalId) {
      try {
        localStorage.removeItem(PREFIJO + evalId)
      } catch {
        /* nada que limpiar */
      }
    }
    setEditados({ evalId, lista: null })
  }, [evalId])

  return { viajes, setViajes, limpiar }
}
