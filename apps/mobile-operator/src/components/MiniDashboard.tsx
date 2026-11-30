// src/components/MiniDashboard.tsx
//
// Mini-dashboard del Home del Operador (requisito 2 del informe 1.0.10): llena el espacio entre la tarjeta del pozo y los botones
// con lo más útil de un vistazo: N° de lecturas, BPH, BPD, A&S, QG de la última lectura, el Desplazado total y lo Trasegable del
// ciclo. Solo muestra; los cálculos viven en @core/utils/resumenCiclo.

import type { ResumenCiclo } from '@core/utils/resumenCiclo'

const num = (n: number | undefined, dec = 2): string => (n === undefined || !Number.isFinite(n) ? '—' : n.toFixed(dec))

function Tarjeta({ etiqueta, valor, unidad, ancha = false }: { etiqueta: string; valor: string; unidad?: string; ancha?: boolean }) {
  return (
    <div role="group" aria-label={etiqueta} className={`bg-slate-900 border border-slate-800 rounded-xl p-3 ${ancha ? 'col-span-2' : ''}`}>
      <p className="text-xs text-slate-500">{etiqueta}</p>
      <p className="text-lg font-bold text-white font-mono leading-tight">
        {valor} {unidad && valor !== '—' && <span className="text-xs font-normal text-slate-500">{unidad}</span>}
      </p>
    </div>
  )
}

export default function MiniDashboard({ resumen }: { resumen: ResumenCiclo }) {
  const u = resumen.ultima
  return (
    <section aria-label="Resumen de la última lectura" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-300">Resumen del ciclo</h2>
        {u && <span className="text-xs text-slate-500">Última lectura: #{u.hora}</span>}
      </div>
      {resumen.nLecturas === 0 && (
        <p className="text-xs text-slate-500">Todavía no hay lecturas en este ciclo: los valores aparecerán al registrar la primera.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Tarjeta etiqueta="N° de lecturas" valor={String(resumen.nLecturas)} />
        <Tarjeta etiqueta="QG" valor={num(u?.qg)} unidad="MMSCFD" />
        <Tarjeta etiqueta="BPH" valor={num(u?.bph)} unidad="Bls" />
        <Tarjeta etiqueta="BPD" valor={num(u?.bpd)} unidad="Bls" />
        <Tarjeta etiqueta="A&S" valor={num(u?.aysPct, 1)} unidad="%" />
        <Tarjeta etiqueta="Trasegable" valor={num(resumen.trasegable)} unidad="Bls" />
        <Tarjeta etiqueta="Desplazado total" valor={num(resumen.desplazadoTotal)} unidad="Bls" ancha />
      </div>
    </section>
  )
}
