// src/hooks/useEvalEnCursoId.ts
//
// Id de la evaluación EN_CURSO del pozo, leído en tiempo real del propio pozo (pozo.evalEnCursoId), SIN crear nada.
//
// El Home necesita ver las lecturas del ciclo abierto, pero useEvaluacionActual CREA una evaluación nueva cuando el pozo no
// tiene ninguna abierta: usarlo en el Home crearía un ciclo vacío solo por abrir la app (y, si el supervisor rechazara después
// el ciclo anterior, esa evaluación vacía quedaría huérfana). Aquí solo se mira: si no hay ciclo abierto devuelve null y el
// Home muestra "sin lecturas".

import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '../services/firebase'

export function useEvalEnCursoId(pozoId: string | undefined) {
  const [evalId, setEvalId] = useState<string | null>(null)
  const [loading, setLoading] = useState(!!pozoId)

  useEffect(() => {
    if (!pozoId) {
      setEvalId(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const cancelar = onSnapshot(
      doc(db, 'pozos', pozoId),
      (snap) => {
        setEvalId(((snap.data()?.evalEnCursoId as string | null | undefined) ?? null) || null)
        setLoading(false)
      },
      // Sin permiso o sin caché ni señal: el Home simplemente no muestra el resumen.
      () => {
        setEvalId(null)
        setLoading(false)
      }
    )
    return cancelar
  }, [pozoId])

  return { evalId, loading }
}
