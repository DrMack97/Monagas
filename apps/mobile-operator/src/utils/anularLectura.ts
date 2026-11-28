// src/utils/anularLectura.ts
//
// Anula una lectura del ciclo EN_CURSO del Operador (control de errores de captura). La lectura NO se borra: se marca como
// anulada (quién, cuándo y por qué) y deja de contar en todos los cálculos; además se le resta su hora a horasEvaluadas. Las
// dos escrituras van en un solo lote (o se hacen las dos o ninguna). Las reglas de Firestore solo dejan escribir esos cuatro
// campos al Operador dueño del ciclo (ver canAnularLecturaPropia en firestore.rules).
//
// Sin conexión, Firestore deja el lote en su cola local y lo reenvía al volver la señal: no se espera su confirmación para no
// dejar la pantalla trabada.

import { doc, increment, writeBatch } from 'firebase/firestore'
import { db } from '../services/firebase'
import type { ILectura } from '@core/types'

export interface AnularLecturaParams {
  evalId: string
  lectura: ILectura
  uid: string
  motivo: string
  enLinea: boolean
}

export async function anularLectura({ evalId, lectura, uid, motivo, enLinea }: AnularLecturaParams): Promise<void> {
  const lote = writeBatch(db)
  lote.update(doc(db, 'evaluaciones', evalId, 'lecturas', lectura.id), {
    anulada: true, anuladaEn: new Date(), anuladaPor: uid, anuladaMotivo: motivo,
  })
  lote.update(doc(db, 'evaluaciones', evalId), { horasEvaluadas: increment(-(lectura.tanques[0]?.th ?? 1)) })
  const escritura = lote.commit()
  if (enLinea) await escritura
  else escritura.catch((err) => console.error('Error sincronizando la anulación pendiente:', err))
}

/** Texto de error para el Operador según el código de Firestore. */
export function errorDeAnulacion(err: { code?: string }): string {
  return err.code === 'permission-denied' ? 'No tienes permiso para anular esta lectura.' : 'No se pudo anular la lectura. Intenta de nuevo.'
}
