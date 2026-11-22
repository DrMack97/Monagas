// src/pages/TablaPage.tsx
//
// Historial de lecturas de la evaluación EN_CURSO del pozo asignado.
// Antes leía un mock con campos que no existen en IPozo (produccion,
// ultimaLectura) — ahora lee lecturas reales de la subcolección
// evaluaciones/{evalId}/lecturas vía useLecturasEvaluacion.

import { Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiArrowLeft, FiClipboard, FiAlertTriangle } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { usePozoInfo } from '../hooks/usePozoInfo'
import { useEvaluacionActual } from '../hooks/useEvaluacionActual'
import { useLecturasEvaluacion } from '../hooks/useLecturasEvaluacion'
import { fmt, dateFormat } from '../utils/formatters'
import { redondearAHoraEntera, horaEnteraTexto } from '@core/utils/hora'
import { capacidadesZona } from '@core/constants/zonas'
import { resumenTrasegado } from '@core/utils/trasegado'
import LoadingSpinner from '../components/LoadingSpinner'
import EmptyState from '../components/EmptyState'

export default function TablaPage() {
  const navigate = useNavigate()
  const { user, pozoAsignado } = useAuth()
  const { pozo, loading: loadingPozo } = usePozoInfo(pozoAsignado ?? undefined)
  const { evalId } = useEvaluacionActual(pozoAsignado ?? undefined, user?.uid, pozo?.zona)
  const { lecturas, loading: loadingLecturas } = useLecturasEvaluacion(evalId ?? undefined)

  const loading = loadingPozo || loadingLecturas

  // Norte de Monagas no muestra la columna Netos (Bls); la Faja sí (ver capacidadesZona).
  const { netosEnLecturas } = capacidadesZona(pozo?.zona)
  const columnas = netosEnLecturas ? 6 : 5
  // Resumen del ciclo (encabezado): sale solo de lo ya guardado en las lecturas.
  const resumen = resumenTrasegado(lecturas)

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="p-4 border-b border-slate-800 flex items-center gap-3">
        <button onClick={() => navigate('/dashboard')} className="text-slate-400"><FiArrowLeft aria-label="Volver" /></button>
        <h1 className="text-lg font-bold text-white">Tabla de Lecturas</h1>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-4">
        {loading ? (
          <LoadingSpinner message="Cargando lecturas..." />
        ) : lecturas.length === 0 ? (
          <EmptyState
            icon={<FiClipboard />}
            title="Sin lecturas todavía"
            message="Registra la primera lectura desde la pantalla de Registro."
            actionLabel={pozo ? 'Ir a Registro' : undefined}
            onAction={pozo ? () => navigate(`/registro/${pozo.id}`) : undefined}
          />
        ) : (
          <>
            {/* Resumen del ciclo: Total acarreado (Bls trasegados por vacuum) y Número de viajes */}
            <div className="grid grid-cols-2 gap-3">
              <section aria-label="Total acarreado" className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                <p className="text-xs text-slate-500">Total acarreado</p>
                <p className="text-xl font-bold text-white font-mono">
                  {fmt(resumen.totalBls)} <span className="text-xs font-normal text-slate-500">Bls</span>
                </p>
              </section>
              <section aria-label="Número de viajes" className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                <p className="text-xs text-slate-500">Número de viajes</p>
                <p className="text-xl font-bold text-white font-mono">{resumen.viajes}</p>
              </section>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 pr-1">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-right text-slate-500 border-b border-slate-800 bg-slate-900">
                    <th className="py-2 pl-3 pr-2 text-left font-medium sticky left-0 bg-slate-900">Hora</th>
                    <th className="py-2 px-2 font-medium">BPH (Bls)</th>
                    <th className="py-2 px-2 font-medium">BPD (Bls)</th>
                    <th className="py-2 px-2 font-medium">A&amp;S (Bls)</th>
                    <th className="py-2 px-2 font-medium">QG (MMSCFD)</th>
                    {netosEnLecturas && <th className="py-2 px-2 font-medium">Netos (Bls)</th>}
                  </tr>
                </thead>
                <tbody>
                  {lecturas.map((l, i) => {
                    const suma = (campo: 'bph' | 'bpd' | 'aysBls' | 'netos') => l.tanques.reduce((acc, t) => acc + (t[campo] ?? 0), 0)
                    // La fecha se muestra UNA vez por día (fila separadora), no repetida en cada
                    // fila horaria; la hora va redondeada a la hora entera más cercana.
                    const dia = dateFormat(redondearAHoraEntera(new Date(l.timestamp)))
                    const diaAnterior = i > 0 ? dateFormat(redondearAHoraEntera(new Date(lecturas[i - 1].timestamp))) : null
                    const num = 'py-2 px-2 text-right font-mono text-slate-200'
                    return (
                      <Fragment key={l.id}>
                        {dia !== diaAnterior && (
                          <tr className="text-slate-500 bg-slate-950/60">
                            <td colSpan={columnas} className="px-3 pt-2 pb-1">Fecha: {dia}</td>
                          </tr>
                        )}
                        <tr className="border-t border-slate-800/70 odd:bg-slate-900 even:bg-slate-900/60 text-slate-300">
                          <td className="py-2 pl-3 pr-2 sticky left-0 bg-inherit">{horaEnteraTexto(new Date(l.timestamp))}</td>
                          <td className={num}>{fmt(suma('bph'))}</td>
                          <td className={num}>{fmt(suma('bpd'))}</td>
                          <td className={num}>{fmt(suma('aysBls'))}</td>
                          <td className={num}>{l.gas ? fmt(l.gas.qg, 2) : '—'}</td>
                          {netosEnLecturas && <td className={num}>{fmt(suma('netos'))}</td>}
                        </tr>
                        {l.alertas && l.alertas.length > 0 && (
                          <tr className="odd:bg-slate-900 even:bg-slate-900/60">
                            <td colSpan={columnas} className="px-3 pb-2 text-amber-400">
                              <span className="flex items-start gap-1"><FiAlertTriangle aria-hidden="true" className="mt-0.5 shrink-0" /> {l.alertas.join(', ')}</span>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {pozo && evalId && (
              <button
                onClick={() => navigate(`/reporte/${pozo.id}/${evalId}`)}
                className="w-full bg-amber-500 text-slate-950 font-medium rounded-lg py-3"
              >
                Ver Reporte
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
