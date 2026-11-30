// packages/core/src/utils/siguienteHora.ts
//
// Número (`hora`) de la próxima lectura de un ciclo. Es el mayor número usado en el ciclo MÁS UNO, contando también las
// anuladas: así dos lecturas del mismo ciclo nunca comparten número (como una factura anulada, su número no se reutiliza).
// Antes era "cuántas lecturas activas hay + 1": al anular una fila intermedia (p. ej. la #3 de 10) la siguiente recibía
// el #10 y quedaban dos lecturas con ese número, y "la última lectura" dependía del orden de los ids, no del tiempo.
// Sin imports relativos a propósito: se puede importar suelto (@core/utils/siguienteHora) desde Jest.

export function siguienteHora(todas: { hora?: number }[]): number {
  return todas.reduce((max, l) => (typeof l.hora === 'number' && Number.isFinite(l.hora) && l.hora > max ? l.hora : max), 0) + 1
}

/**
 * Orden estable de las lecturas: por número de hora y, si por datos antiguos dos comparten número, por el momento en que se
 * tomaron (la más reciente al final). Firestore desempata por id, que no tiene relación con el tiempo.
 */
export function ordenarLecturas<T extends { hora?: number; timestamp?: unknown }>(lecturas: T[]): T[] {
  const t = (l: T): number => {
    const ts = l.timestamp as { toMillis?: () => number; getTime?: () => number } | number | string | undefined
    if (ts && typeof ts === 'object' && typeof ts.getTime === 'function') return ts.getTime()
    if (ts && typeof ts === 'object' && typeof ts.toMillis === 'function') return ts.toMillis()
    const n = new Date(ts as string | number).getTime()
    return Number.isFinite(n) ? n : 0
  }
  return [...lecturas].sort((a, b) => (a.hora ?? 0) - (b.hora ?? 0) || t(a) - t(b))
}
