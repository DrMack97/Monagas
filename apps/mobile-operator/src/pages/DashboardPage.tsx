// src/pages/DashboardPage.tsx
//
// Vista principal del Operador. A diferencia del panel de supervisión,
// aquí no hay lista de pozos: el Operador tiene UN (1) solo pozo
// asignado (Custom Claim `pozoAsignado`, ver firestore.rules), leído
// vía usePozoInfo. Sin pozo asignado no hay nada que registrar.

import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiSettings, FiDroplet } from 'react-icons/fi'
import { useAuth } from '../hooks/useAuth'
import { usePozoInfo } from '../hooks/usePozoInfo'
import { useNotifications } from '../hooks/useNotifications'
import { useEvalEnCursoId } from '../hooks/useEvalEnCursoId'
import { useLecturasEvaluacion } from '../hooks/useLecturasEvaluacion'
import { useConnectivity } from '../hooks/useConnectivity'
import { resumenCiclo } from '@core/utils/resumenCiclo'
import { anularLectura, errorDeAnulacion } from '../utils/anularLectura'
import MiniDashboard from '../components/MiniDashboard'
import UltimaLecturaPanel from '../components/UltimaLecturaPanel'
import EmptyState from '../components/EmptyState'
import LoadingSpinner from '../components/LoadingSpinner'

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user, pozoAsignado, logout } = useAuth()
  const { pozo, loading } = usePozoInfo(pozoAsignado ?? undefined)
  const { sincronizar } = useNotifications()

  // Mini-dashboard: lecturas del ciclo abierto (se lee la evaluación del pozo SIN crearla; ver useEvalEnCursoId).
  const { evalId } = useEvalEnCursoId(pozo?.id)
  const { lecturas } = useLecturasEvaluacion(evalId ?? undefined)
  const { isOnline } = useConnectivity()
  const resumen = useMemo(
    () => resumenCiclo((pozo?.tanques ?? []).map((t) => ({ id: t.id, nombre: t.nombre, ft: t.ft, mi: t.mi })), lecturas),
    [pozo, lecturas]
  )
  const ultimaLectura = lecturas[lecturas.length - 1]
  const nombresTanque = Object.fromEntries((pozo?.tanques ?? []).map((t) => [t.id, t.nombre]))

  // "Corregir/Anular última lectura" vive aquí (requisito 6): anular se hace en el lugar; corregir anula y abre Registro con los
  // datos de la lectura cargados para capturar los valores correctos.
  const [anulando, setAnulando] = useState(false)
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null)
  const [avisoAnulacion, setAvisoAnulacion] = useState<string | null>(null)
  async function anular(motivo: string, corregir: boolean) {
    if (!ultimaLectura || !evalId || !user || !pozo) return
    setAnulando(true)
    setErrorAnulacion(null)
    setAvisoAnulacion(null)
    try {
      await anularLectura({ evalId, lectura: ultimaLectura, uid: user.uid, motivo, enLinea: isOnline })
      if (corregir) {
        navigate(`/registro/${pozo.id}`, { state: { corregir: ultimaLectura } })
      } else {
        setAvisoAnulacion(`Lectura #${ultimaLectura.hora} anulada. Ya no cuenta en el promedio, la tabla, el reporte ni el Excel (queda como constancia).`)
      }
    } catch (err: any) {
      setErrorAnulacion(errorDeAnulacion(err))
    } finally {
      setAnulando(false)
    }
  }

  // Al abrir la app: registra el dispositivo para recibir avisos de aprobación
  // (pide el permiso de Android la primera vez). No hace nada en navegador.
  useEffect(() => {
    sincronizar().catch((err) => console.error('No se pudo activar las notificaciones:', err))
  }, [sincronizar])

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <img src="/logo.jpg" alt="WillyTank" className="h-9 w-9 rounded-lg object-cover mb-1" />
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/ajustes')} className="text-slate-400 text-sm">
            <FiSettings aria-label="Ajustes" />
          </button>
          <button onClick={() => logout()} className="text-slate-400 text-sm">
            Salir
          </button>
        </div>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-4">
        {loading ? (
          <LoadingSpinner message="Cargando pozo asignado..." />
        ) : !pozoAsignado || !pozo ? (
          <EmptyState
            icon={<FiDroplet />}
            title="Sin pozo asignado"
            message="Todavía no tienes un pozo asignado. Contacta a tu Supervisor de Área."
          />
        ) : (
          <>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold text-white">{pozo.nombre}</h2>
                <span className="px-2 py-1 text-xs rounded bg-amber-950/40 text-amber-400 border border-amber-900">
                  {pozo.estado}
                </span>
              </div>
              <p className="text-sm text-slate-400">
                Campo: {pozo.campo} · Zona: {pozo.zona}
              </p>
              <p className="text-sm text-slate-400 mt-1">
                Ciclo de evaluación: {pozo.horasEval}H
              </p>
            </div>

            <MiniDashboard resumen={resumen} />

            {ultimaLectura && (
              <UltimaLecturaPanel
                key={ultimaLectura.id}
                lectura={ultimaLectura}
                nombresTanque={nombresTanque}
                ocupado={anulando}
                onAnular={(m) => anular(m, false)}
                onCorregir={(m) => anular(m, true)}
              />
            )}
            {errorAnulacion && (
              <div role="alert" className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-3 py-2">{errorAnulacion}</div>
            )}
            {avisoAnulacion && (
              <div role="status" className="text-sm text-amber-400 bg-amber-950/40 border border-amber-900 rounded-lg px-3 py-2">{avisoAnulacion}</div>
            )}

            <button
              onClick={() => navigate(`/registro/${pozo.id}`)}
              className="w-full bg-amber-500 text-slate-950 font-medium rounded-lg py-3"
            >
              Registrar Lectura
            </button>

            <button
              onClick={() => navigate('/tabla')}
              className="w-full bg-slate-900 border border-slate-800 text-white font-medium rounded-lg py-3"
            >
              Ver Tabla de Lecturas
            </button>
          </>
        )}
      </div>
    </div>
  )
}
