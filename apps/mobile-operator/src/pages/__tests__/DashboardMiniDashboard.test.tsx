// src/pages/__tests__/DashboardMiniDashboard.test.tsx
//
// Requisitos 2 y 6 del informe 1.0.10: el Home del Operador muestra un mini-dashboard con los valores de la última lectura
// (N° de lecturas, BPH, BPD, A&S, QG, Desplazado total y Trasegable) y aloja el panel "Última lectura" con Corregir / Anular.

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../DashboardPage'

const navegarMock = jest.fn()
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useNavigate: () => navegarMock }))
const batchUpdate = jest.fn()
const batchCommit = jest.fn().mockResolvedValue(undefined)
jest.mock('firebase/firestore', () => ({
  doc: jest.fn((...a: unknown[]) => ({ ruta: a.slice(1).join('/') })),
  increment: jest.fn((n: number) => ({ incremento: n })),
  writeBatch: () => ({ update: (...a: unknown[]) => batchUpdate(...a), commit: () => batchCommit() }),
}))
jest.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'op1', email: 'op@x.com' }, pozoAsignado: 'p1', logout: jest.fn() }) }))
jest.mock('../../hooks/useNotifications', () => ({ useNotifications: () => ({ sincronizar: () => Promise.resolve() }) }))
jest.mock('../../hooks/useConnectivity', () => ({ useConnectivity: () => ({ isOnline: true }) }))
const POZO = {
  id: 'p1', nombre: 'SBC-61L', campo: 'Bare', zona: 'MONAGAS', estado: 'EN_CURSO', horasEval: 24,
  tanques: [{ id: 't1', nombre: 'Tanque 1', mi: 0, ft: 5.3 }, { id: 't2', nombre: 'Tanque 2', mi: 0, ft: 5.2 }],
}
jest.mock('../../hooks/usePozoInfo', () => ({ usePozoInfo: () => ({ pozo: POZO, loading: false, error: null }) }))
const evalIdMock = jest.fn()
jest.mock('../../hooks/useEvalEnCursoId', () => ({ useEvalEnCursoId: () => evalIdMock() }))
const lecturasMock = jest.fn()
jest.mock('../../hooks/useLecturasEvaluacion', () => ({ useLecturasEvaluacion: (id: unknown) => lecturasMock(id) }))
const crearEvaluacionMock = jest.fn()
jest.mock('../../hooks/useEvaluacionActual', () => ({ useEvaluacionActual: (...a: unknown[]) => crearEvaluacionMock(...a) }))

const tq = (tanqueId: string, mi: number, mf: number, bph: number, aysBls: number) => ({ tanqueId, mi, mf, dif: mf - mi, th: 1, reductor: 0, bph, bpd: bph * 24, aysBls, netos: bph * 24 - aysBls })
const gas = (qg: number) => ({ pf: 300, hw: 43.5, tGas: 90, gg: 0.65, diam: 3.25, meterRun: 3.826, beta: 0.85, Fc: 1, Fb: 1, Fg: 1, Ftf: 1, qg })
const lectura = (hora: number, t2: ReturnType<typeof tq>, qg?: number) => ({
  id: `l${hora}`, hora, timestamp: new Date(2026, 10, 4, 8 + hora), operativos: { pCab: 540, pSep: 120 },
  tanques: [tq('t1', 0, 0, 0, 0), t2], ...(qg !== undefined ? { gas: gas(qg) } : {}),
})
const CICLO = [
  lectura(1, tq('t2', 0, 1, 5.2, 12.48), 9.5),
  lectura(2, tq('t2', 1, 3, 10.4, 24.96), 9.65),
]

function renderHome(lecturas: unknown[] = CICLO, evalId: string | null = 'ev1') {
  evalIdMock.mockReturnValue({ evalId, loading: false })
  lecturasMock.mockReturnValue({ lecturas, loading: false })
  render(<MemoryRouter><DashboardPage /></MemoryRouter>)
}
const tarjeta = (nombre: string) => screen.getByRole('group', { name: nombre })

beforeEach(() => { navegarMock.mockClear(); batchUpdate.mockClear(); batchCommit.mockClear().mockResolvedValue(undefined); crearEvaluacionMock.mockClear() })

describe('Home del Operador — mini-dashboard (requisito 2)', () => {
  it('muestra los valores de la última lectura y del ciclo', () => {
    renderHome()
    expect(within(tarjeta('N° de lecturas')).getByText('2')).toBeInTheDocument()
    expect(within(tarjeta('QG')).getByText('9.65')).toBeInTheDocument()
    expect(within(tarjeta('BPH')).getByText('10.40')).toBeInTheDocument()
    expect(within(tarjeta('BPD')).getByText('249.60')).toBeInTheDocument()
    // A&S como porcentaje (el que digita el Operador): 24.96 ÷ 249.6 = 10 %
    expect(within(tarjeta('A&S')).getByText('10.0')).toBeInTheDocument()
    expect(within(tarjeta('A&S')).getByText('%')).toBeInTheDocument()
    // existencia: 3 pulg × 5.2 = 15.60 Bls (+ tanque 1 en 0); desplazado: 5.2 + 10.4 = 15.60 (arranca en 0 pulg)
    expect(within(tarjeta('Trasegable')).getByText('15.60')).toBeInTheDocument()
    expect(within(tarjeta('Desplazado total')).getByText('15.60')).toBeInTheDocument()
    expect(screen.getByText('Última lectura: #2')).toBeInTheDocument()
  })

  it('sin lecturas: mensaje claro y "—" en los valores (no ceros inventados), N° de lecturas en 0', () => {
    renderHome([], 'ev1')
    expect(screen.getByText(/Todavía no hay lecturas en este ciclo/)).toBeInTheDocument()
    expect(within(tarjeta('N° de lecturas')).getByText('0')).toBeInTheDocument()
    for (const n of ['QG', 'BPH', 'BPD', 'A&S', 'Trasegable', 'Desplazado total']) {
      expect(within(tarjeta(n)).getByText('—')).toBeInTheDocument()
    }
    expect(screen.queryByRole('region', { name: 'Última lectura' })).toBeNull()
  })

  it('sin gas en la última lectura, QG queda en "—"', () => {
    renderHome([lectura(1, tq('t2', 0, 1, 5.2, 1))])
    expect(within(tarjeta('QG')).getByText('—')).toBeInTheDocument()
  })

  it('lee el ciclo ABIERTO del pozo y NO crea ninguna evaluación solo por abrir el Home', () => {
    renderHome()
    expect(lecturasMock).toHaveBeenCalledWith('ev1')
    expect(crearEvaluacionMock).not.toHaveBeenCalled()
  })

  it('sin ciclo abierto (evalId null) no pide lecturas', () => {
    renderHome([], null)
    expect(lecturasMock).toHaveBeenCalledWith(undefined)
  })

  it('va entre la tarjeta del pozo y los botones (llena el espacio vacío)', () => {
    renderHome()
    const pozo = screen.getByRole('heading', { name: 'SBC-61L' })
    const mini = screen.getByRole('region', { name: 'Resumen de la última lectura' })
    const boton = screen.getByRole('button', { name: 'Registrar Lectura' })
    expect(pozo.compareDocumentPosition(mini) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(mini.compareDocumentPosition(boton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('Home del Operador — Corregir / Anular última lectura (requisito 6)', () => {
  it('el panel "Última lectura" está en el Home, con la última lectura y sus dos acciones', () => {
    renderHome()
    const p = screen.getByRole('region', { name: 'Última lectura' })
    expect(p).toHaveTextContent('Última lectura · #2')
    expect(p).toHaveTextContent('Tanque 2: 3')
    expect(within(p).getByRole('button', { name: 'Corregir' })).toBeInTheDocument()
    expect(within(p).getByRole('button', { name: 'Anular' })).toBeInTheDocument()
  })

  it('anular exige motivo, NO borra la lectura (la marca) y resta su hora, en un solo lote', async () => {
    renderHome()
    const user = userEvent.setup()
    const p = screen.getByRole('region', { name: 'Última lectura' })
    await user.click(within(p).getByRole('button', { name: 'Anular' }))
    expect(within(p).getByRole('button', { name: 'Anular lectura' })).toBeDisabled() // sin motivo
    await user.type(within(p).getByLabelText(/qué estaba mal/i), 'Medí mal el tanque 2')
    await user.click(within(p).getByRole('button', { name: 'Anular lectura' }))

    await waitFor(() => expect(batchCommit).toHaveBeenCalledTimes(1))
    const [refLectura, datos] = batchUpdate.mock.calls[0]
    expect(refLectura.ruta).toBe('evaluaciones/ev1/lecturas/l2')
    expect(datos).toMatchObject({ anulada: true, anuladaPor: 'op1', anuladaMotivo: 'Medí mal el tanque 2' })
    expect(Object.keys(datos).sort()).toEqual(['anulada', 'anuladaEn', 'anuladaMotivo', 'anuladaPor']) // ningún valor medido se toca
    expect(batchUpdate.mock.calls[1][0].ruta).toBe('evaluaciones/ev1')
    expect(batchUpdate.mock.calls[1][1]).toEqual({ horasEvaluadas: { incremento: -1 } })
    expect(await screen.findByText(/Lectura #2 anulada\. Ya no cuenta en el promedio/)).toBeInTheDocument()
    expect(navegarMock).not.toHaveBeenCalled() // anular no sale del Home
  })

  it('corregir anula la lectura y abre Registro con sus datos (state.corregir)', async () => {
    renderHome()
    const user = userEvent.setup()
    const p = screen.getByRole('region', { name: 'Última lectura' })
    await user.click(within(p).getByRole('button', { name: 'Corregir' }))
    await user.type(within(p).getByLabelText(/qué estaba mal/i), 'Medida mal leída')
    await user.click(within(p).getByRole('button', { name: 'Anular y corregir' }))

    await waitFor(() => expect(navegarMock).toHaveBeenCalledTimes(1))
    expect(batchUpdate.mock.calls[0][1]).toMatchObject({ anulada: true, anuladaMotivo: 'Medida mal leída' })
    const [ruta, opciones] = navegarMock.mock.calls[0]
    expect(ruta).toBe('/registro/p1')
    expect(opciones.state.corregir).toMatchObject({ id: 'l2', hora: 2 })
  })

  it('si la escritura falla por permisos se avisa y NO se navega a Registro', async () => {
    batchCommit.mockRejectedValueOnce({ code: 'permission-denied' })
    renderHome()
    const user = userEvent.setup()
    const p = screen.getByRole('region', { name: 'Última lectura' })
    await user.click(within(p).getByRole('button', { name: 'Corregir' }))
    await user.type(within(p).getByLabelText(/qué estaba mal/i), 'prueba')
    await user.click(within(p).getByRole('button', { name: 'Anular y corregir' }))
    expect(await screen.findByText('No tienes permiso para anular esta lectura.')).toBeInTheDocument()
    expect(navegarMock).not.toHaveBeenCalled()
  })
})
