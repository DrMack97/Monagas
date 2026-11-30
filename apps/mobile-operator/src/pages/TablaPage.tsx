// src/pages/TablaPage.tsx
//
// Historial de lecturas de la evaluación EN_CURSO del pozo asignado.
// Antes leía un mock con campos que no existen en IPozo (produccion,
// ultimaLectura) — ahora lee lecturas reales de la subcolección
// evaluaciones/{evalId}/lecturas vía useLecturasEvaluacion.

import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiArrowLeft, FiClipboard, FiAlertTriangle, FiTrash2 } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { usePozoInfo } from '../hooks/usePozoInfo'
import { useEvaluacionActual } from '../hooks/useEvaluacionActual'
import { useLecturasEvaluacion } from '../hooks/useLecturasEvaluacion'
import { useConnectivity } from '../hooks/useConnectivity'
import { anularLectura, errorDeAnulacion } from '../utils/anularLectura'
import { fmt, dateFormat } from '../utils/formatters'
import { redondearAHoraEntera, horaEnteraTexto } from '@core/utils/hora'
import { capacidadesZona } from '@core/constants/zonas'
import { resumenTrasegado } from '@core/utils/trasegado'
import { idsConHoraRepetida } from '@core/utils/horasDuplicadas'
import { aysPorcentaje } from '@core/utils/aysPorcentaje'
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
  const columnas = netosEnLecturas ? 7 : 6
  // Resumen del ciclo (encabezado): sale solo de lo ya guardado en las lecturas.
  const resumen = resumenTrasegado(lecturas)

  // Eliminar filas erróneas o duplicadas (requisito 1 del informe 1.0.10): el Operador puede ANULAR cualquier fila de su ciclo
  // abierto (con motivo; la fila no se borra, queda como constancia y deja de contar). Las filas con la misma hora entera que otra
  // se marcan para que sea fácil ver cuál sobra.
  const { isOnline } = useConnectivity()
  const repetidas = useMemo(() => idsConHoraRepetida(lecturas), [lecturas])
  const [anulandoId, setAnulandoId] = useState<string | null>(null) // fila con el formulario de anulación abierto
  const [motivo, setMotivo] = useState('')
  const [enCurso, setEnCurso] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const motivoValido = motivo.trim().length >= 3

  async function confirmarAnulacion(id: string) {
    const lectura = lecturas.find((l) => l.id === id)
    if (!lectura || !evalId || !user || !motivoValido) return
    setEnCurso(true)
    setError(null)
    try {
      await anularLectura({ evalId, lectura, uid: user.uid, motivo: motivo.trim(), enLinea: isOnline })
      setAviso(`Lectura #${lectura.hora} anulada. Ya no cuenta en el promedio, la tabla, el reporte ni el Excel (queda como constancia).`)
      setAnulandoId(null)
      setMotivo('')
    } catch (err: any) {
      setError(errorDeAnulacion(err))
    } finally {
      setEnCurso(false)
    }
  }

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

            {repetidas.size > 0 && (
              <div role="status" className="text-sm text-amber-400 bg-amber-950/40 border border-amber-900 rounded-lg px-3 py-2">
                Hay {repetidas.size} lecturas con la misma hora que otra (marcadas "repetida"): revisa cuál sobra y anúlala con el icono de la papelera.
              </div>
            )}
            {error && <div role="alert" className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-3 py-2">{error}</div>}
            {aviso && <div role="status" className="text-sm text-amber-400 bg-amber-950/40 border border-amber-900 rounded-lg px-3 py-2">{aviso}</div>}

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 pr-1">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-right text-slate-500 border-b border-slate-800 bg-slate-900">
                    <th className="py-2 pl-3 pr-2 text-left font-medium sticky left-0 bg-slate-900">Hora</th>
                    <th className="py-2 px-2 font-medium">BPH (Bls)</th>
                    <th className="py-2 px-2 font-medium">BPD (Bls)</th>
                    <th className="py-2 px-2 font-medium">A&amp;S (%)</th>
                    <th className="py-2 px-2 font-medium">QG (MMSCFD)</th>
                    {netosEnLecturas && <th className="py-2 px-2 font-medium">Netos (Bls)</th>}
                    <th className="py-2 pl-2 pr-3 font-medium"><span className="sr-only">Acciones</span></th>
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
                          <td className="py-2 pl-3 pr-2 sticky left-0 bg-inherit">
                            {horaEnteraTexto(new Date(l.timestamp))}
                            {repetidas.has(l.id) && <span className="block text-[10px] leading-tight text-amber-400">repetida</span>}
                          </td>
                          <td className={num}>{fmt(suma('bph'))}</td>
                          <td className={num}>{fmt(suma('bpd'))}</td>
                          <td className={num}>{aysPorcentaje(l.tanques) === undefined ? '—' : fmt(aysPorcentaje(l.tanques)!, 1)}</td>
                          <td className={num}>{l.gas ? fmt(l.gas.qg, 2) : '—'}</td>
                          {netosEnLecturas && <td className={num}>{fmt(suma('netos'))}</td>}
                          <td className="py-2 pl-2 pr-3 text-right">
                            <button
                              onClick={() => { setAnulandoId(anulandoId === l.id ? null : l.id); setMotivo(''); setError(null); setAviso(null) }}
                              aria-label={`Anular lectura #${l.hora}`}
                              className="text-slate-400 hover:text-red-400 p-1"
                            >
                              <FiTrash2 aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                        {anulandoId === l.id && (
                          <tr className="odd:bg-slate-900 even:bg-slate-900/60">
                            <td colSpan={columnas} className="px-3 pb-3">
                              <div className="space-y-2 bg-slate-950 border border-slate-800 rounded-lg p-3">
                                <p className="text-slate-400">
                                  Anular la lectura #{l.hora}: no se borra (queda como constancia) pero deja de contar en el promedio, la tabla, el reporte y el Excel.
                                </p>
                                {i < lecturas.length - 1 && (
                                  <p className="text-amber-400">
                                    Las lecturas siguientes NO se recalculan: conservan su medida inicial. Revisa el balance de masas en Registro.
                                  </p>
                                )}
                                <label htmlFor={`motivo-${l.id}`} className="block text-slate-500">¿Qué estaba mal? (obligatorio)</label>
                                <input
                                  id={`motivo-${l.id}`}
                                  value={motivo}
                                  onChange={(e) => setMotivo(e.target.value)}
                                  maxLength={200}
                                  placeholder="Ej.: lectura duplicada"
                                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white text-sm"
                                />
                                <div className="grid grid-cols-2 gap-3">
                                  <button onClick={() => { setAnulandoId(null); setMotivo('') }} disabled={enCurso} className="bg-slate-800 border border-slate-700 text-white rounded-lg py-2 disabled:opacity-50">
                                    Cancelar
                                  </button>
                                  <button onClick={() => confirmarAnulacion(l.id)} disabled={enCurso || !motivoValido} className="bg-red-600 text-white font-medium rounded-lg py-2 disabled:opacity-50">
                                    {enCurso ? 'Anulando...' : 'Anular lectura'}
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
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
