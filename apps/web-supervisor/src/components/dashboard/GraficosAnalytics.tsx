// src/components/dashboard/GraficosAnalytics.tsx
//
// Los dos gráficos de Analytics (requisito 7 del informe 1.0.10) con recharts (ya era dependencia del panel):
//   · GraficoProduccionDia  — barras de BPD por día (evaluaciones oficiales).
//   · GraficoAprobaciones   — barras apiladas de aprobadas/rechazadas por supervisor, con una tabla debajo con las mismas cifras.
// Solo dibujan lo que reciben (los cálculos están en utils/graficosAnalytics.ts) y, sin datos, dicen que no hay en vez de dibujar
// un gráfico vacío o inventado. Colores del tema del panel (slate + ámbar; verde = aprobado, rojo = rechazado).

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AprobacionesDeSupervisor, PuntoProduccion } from '../../utils/graficosAnalytics'

const COLOR = { ambar: '#fbbf24', verde: '#10b981', rojo: '#f87171', eje: '#94a3b8', rejilla: '#1e293b', fondo: '#0f172a', borde: '#334155' }
const TOOLTIP = { backgroundColor: COLOR.fondo, border: `1px solid ${COLOR.borde}`, borderRadius: 8, color: '#e2e8f0', fontSize: 12 }

function SinDatos({ texto }: { texto: string }) {
  return <div className="h-48 flex items-center justify-center text-center text-slate-500 text-sm px-6">{texto}</div>
}

export function GraficoProduccionDia({ datos }: { datos: PuntoProduccion[] }) {
  const total = datos.reduce((acc, p) => acc + p.bpd, 0)
  if (datos.length === 0 || total === 0) {
    return <SinDatos texto={`Aún no hay evaluaciones oficiales en los últimos ${datos.length || 14} días.`} />
  }
  const dias = datos.filter((p) => p.evaluaciones > 0).length
  return (
    <div>
      <div role="img" aria-label={`Producción por día: ${total.toFixed(1)} BPD sumados en ${dias} ${dias === 1 ? 'día con cierres' : 'días con cierres'}`} className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke={COLOR.rejilla} vertical={false} />
            <XAxis dataKey="dia" stroke={COLOR.eje} fontSize={11} tickLine={false} />
            <YAxis stroke={COLOR.eje} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: 'rgba(148,163,184,0.12)' }}
              contentStyle={TOOLTIP}
              formatter={(valor: number, _n, props) => [`${Number(valor).toFixed(1)} BPD · ${props.payload.evaluaciones} ${props.payload.evaluaciones === 1 ? 'evaluación' : 'evaluaciones'}`, 'Producción']}
              labelFormatter={(d) => `Día ${d}`}
            />
            <Bar dataKey="bpd" name="BPD" fill={COLOR.ambar} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-slate-500 mt-2">BPD de las evaluaciones oficiales cerradas cada día (suma de los pozos visibles).</p>
    </div>
  )
}

export function GraficoAprobaciones({ filas, etiqueta }: { filas: AprobacionesDeSupervisor[]; etiqueta: (f: AprobacionesDeSupervisor) => string }) {
  if (filas.length === 0) return <SinDatos texto="Todavía no hay aprobaciones ni rechazos registrados." />
  const datos = filas.map((f) => ({ nombre: etiqueta(f), aprobadas: f.aprobadas, rechazadas: f.rechazadas }))
  return (
    <div>
      <div role="img" aria-label="Aprobaciones y rechazos por supervisor" style={{ height: Math.max(170, 48 * datos.length + 96) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid stroke={COLOR.rejilla} horizontal={false} />
            <XAxis type="number" stroke={COLOR.eje} fontSize={11} tickLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="nombre" stroke={COLOR.eje} fontSize={11} tickLine={false} width={112} />
            <Tooltip cursor={{ fill: 'rgba(148,163,184,0.12)' }} contentStyle={TOOLTIP} />
            <Legend wrapperStyle={{ fontSize: 12, color: COLOR.eje }} />
            <Bar dataKey="aprobadas" name="Aprobadas" stackId="a" fill={COLOR.verde} isAnimationActive={false} />
            <Bar dataKey="rechazadas" name="Rechazadas" stackId="a" fill={COLOR.rojo} radius={[0, 4, 4, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="w-full text-xs mt-3">
        <thead>
          <tr className="text-left text-slate-500 border-b border-slate-800">
            <th className="py-1.5 font-medium">Supervisor</th>
            <th className="py-1.5 text-right font-medium">Aprobadas</th>
            <th className="py-1.5 text-right font-medium">Rechazadas</th>
            <th className="py-1.5 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.uid} className="border-b border-slate-900 text-slate-300">
              <td className="py-1.5">{etiqueta(f)}</td>
              <td className="py-1.5 text-right font-mono text-emerald-400">{f.aprobadas}</td>
              <td className="py-1.5 text-right font-mono text-red-400">{f.rechazadas}</td>
              <td className="py-1.5 text-right font-mono">{f.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
