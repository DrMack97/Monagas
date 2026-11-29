// src/hooks/useNombresUsuarios.ts
//
// Nombres de los usuarios (supervisores que aprobaron/rechazaron) para rotular los gráficos de Analytics. Mejor esfuerzo: cada
// nombre se pide al perfil /usuarios/{uid}; las reglas dejan leer solo el propio, los de la zona del SUP_AREA y todos al GERENTE,
// así que los que no se pueden leer simplemente no aparecen (el gráfico muestra su rol y el final del uid en su lugar).
// Nunca bloquea ni muestra error.

import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../services/firebase'

export function useNombresUsuarios(uids: string[]): Record<string, string> {
  const [nombres, setNombres] = useState<Record<string, string>>({})
  const clave = [...new Set(uids)].sort().join('|')

  useEffect(() => {
    let cancelado = false
    const pendientes = clave ? clave.split('|') : []
    ;(async () => {
      const leidos: Record<string, string> = {}
      await Promise.all(
        pendientes.map(async (uid) => {
          try {
            const snap = await getDoc(doc(db, 'usuarios', uid))
            const nombre = snap.exists() ? (snap.data()?.nombre as string | undefined) : undefined
            if (nombre && nombre.trim()) leidos[uid] = nombre.trim()
          } catch {
            /* sin permiso para ese perfil: se usa la etiqueta por rol */
          }
        })
      )
      if (!cancelado) setNombres(leidos)
    })()
    return () => {
      cancelado = true
    }
  }, [clave])

  return nombres
}
