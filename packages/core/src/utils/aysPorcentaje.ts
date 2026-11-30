// packages/core/src/utils/aysPorcentaje.ts
//
// A&S (agua y sedimentos) como PORCENTAJE, tal como lo digita el Operador en su toma de datos (corrección del 2026-11-30: la
// Tabla, el mini-dashboard y el WhatsApp mostraban Bls). Con varios tanques es el promedio ponderado por lo que aportó cada uno:
//   % = Σ aysBls ÷ Σ (aysBls + netos) × 100        (aysBls + netos = bruto sin diluyente, base sobre la que se aplicó el %)
// Si ningún tanque tuvo producción en el intervalo (el bruto es 0) no hay con qué ponderar: se usa el % que digitó el Operador
// (promedio simple de los que lo guardaron). Sin ningún dato devuelve undefined (la pantalla muestra "—" o lo deja en blanco).

export interface TanqueParaAys {
  aysBls: number
  netos?: number
  aysPct?: number
}

const finito = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

export function aysPorcentaje(tanques: TanqueParaAys[]): number | undefined {
  const ays = tanques.reduce((a, t) => a + (finito(t.aysBls) ? t.aysBls : 0), 0)
  const bruto = tanques.reduce((a, t) => a + (finito(t.aysBls) ? t.aysBls : 0) + (finito(t.netos) ? t.netos : 0), 0)
  if (bruto > 0) return (ays / bruto) * 100
  const digitados = tanques.map((t) => t.aysPct).filter(finito)
  if (digitados.length > 0) return digitados.reduce((a, b) => a + b, 0) / digitados.length
  return undefined
}
