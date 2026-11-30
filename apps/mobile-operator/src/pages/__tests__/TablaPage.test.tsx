// src/pages/__tests__/TablaPage.test.tsx
//
// Tabla de lecturas del Operador tras los ajustes del Informe Técnico Willytank (04/11/2026):
//  - la fecha no se repite en cada fila: va una vez por día en una fila separadora;
//  - la hora se muestra redondeada a la hora entera más cercana (8:52 → 09:00, 9:07 → 09:00);
//  - la columna Netos (Bls) solo existe en la Faja, no en Norte de Monagas.
// Las alertas SIGUEN en esta pantalla (es control operativo interno); solo se sacan de los exportables.

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import TablaPage from '../TablaPage'

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => jest.fn(),
}))
jest.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'op1' }, pozoAsignado: 'pozo1' }) }))
jest.mock('../../hooks/useEvaluacionActual', () => ({
  useEvaluacionActual: () => ({ evalId: 'ev1', loading: false, error: null }),
}))

const usePozoInfoMock = jest.fn()
jest.mock('../../hooks/usePozoInfo', () => ({ usePozoInfo: () => usePozoInfoMock() }))
const useLecturasMock = jest.fn()
jest.mock('../../hooks/useLecturasEvaluacion', () => ({ useLecturasEvaluacion: () => useLecturasMock() }))
const anularMock = jest.fn()
jest.mock('../../utils/anularLectura', () => ({
  ...jest.requireActual('../../utils/anularLectura'),
  anularLectura: (...a: unknown[]) => anularMock(...a),
}))
jest.mock('../../hooks/useConnectivity', () => ({ useConnectivity: () => ({ isOnline: true }) }))

function lectura(id: string, fecha: Date, extra: Record<string, unknown> = {}) {
  return {
    id,
    hora: 1,
    timestamp: fecha,
    tanques: [{ tanqueId: 't1', mi: 0, mf: 0, dif: 0, th: 1, reductor: 0, bph: 1, bpd: 24, aysBls: 0, netos: 12.5 }],
    operativos: { pCab: 0, pSep: 0 },
    ...extra,
  }
}

function renderPage(zona: string, lecturas: ReturnType<typeof lectura>[]) {
  usePozoInfoMock.mockReturnValue({ pozo: { id: 'pozo1', nombre: 'SBC-61', zona }, loading: false })
  useLecturasMock.mockReturnValue({ lecturas, loading: false })
  return render(
    <MemoryRouter>
      <TablaPage />
    </MemoryRouter>
  )
}

describe('TablaPage', () => {
  it('muestra la hora entera más cercana, no el minuto real', () => {
    renderPage('MONAGAS', [
      lectura('a', new Date(2026, 10, 4, 8, 52)),
      lectura('b', new Date(2026, 10, 4, 10, 7)),
    ])
    expect(screen.getByText('09:00')).toBeInTheDocument()
    expect(screen.getByText('10:00')).toBeInTheDocument()
    expect(screen.queryByText(/8:52|10:07/)).not.toBeInTheDocument()
  })

  it('no repite la fecha en cada fila: una fila "Fecha:" por día', () => {
    renderPage('MONAGAS', [
      lectura('a', new Date(2026, 10, 4, 22, 5)),
      lectura('b', new Date(2026, 10, 4, 23, 5)),
      lectura('c', new Date(2026, 10, 5, 0, 5)), // cruza la medianoche
      lectura('d', new Date(2026, 10, 5, 1, 5)),
    ])
    expect(screen.getAllByText(/^Fecha:/)).toHaveLength(2)
    expect(screen.getByText('Fecha: 04/11/2026')).toBeInTheDocument()
    expect(screen.getByText('Fecha: 05/11/2026')).toBeInTheDocument()
  })

  it('una lectura 23:52 cuenta como 00:00 del día siguiente (la fecha sigue a la hora redondeada)', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 23, 52))])
    expect(screen.getByText('Fecha: 05/11/2026')).toBeInTheDocument()
    expect(screen.getByText('00:00')).toBeInTheDocument()
  })

  it('Norte de Monagas: sin columna Netos (Bls)', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    expect(screen.queryByRole('columnheader', { name: /netos/i })).not.toBeInTheDocument()
    expect(screen.queryByText('12.50')).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: /qg \(mmscfd\)/i })).toBeInTheDocument()
  })

  it('Faja: conserva la columna Netos (Bls) con su valor', () => {
    renderPage('FAJA', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    expect(screen.getByRole('columnheader', { name: /netos/i })).toBeInTheDocument()
    expect(screen.getByText('12.50')).toBeInTheDocument()
  })

  it('las alertas siguen visibles para el Operador (control interno), en una fila propia bajo su lectura', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0), { alertas: ['Presión estática excede el resorte'] })])
    const fila = screen.getByText('09:00').closest('tr') as HTMLElement
    const filaAlerta = fila.nextElementSibling as HTMLElement
    expect(within(filaAlerta).getByText(/excede el resorte/i)).toBeInTheDocument()
  })
})

describe('TablaPage — columnas BPH, BPD, QG y A&S, y resumen del ciclo', () => {
  const dosTanques = (bph: [number, number], bpd: [number, number], ays: [number, number], trasegado: [number?, number?] = []) => [
    { tanqueId: 't1', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: bph[0], bpd: bpd[0], aysBls: ays[0], netos: bpd[0] - ays[0], ...(trasegado[0] ? { trasegado: trasegado[0] } : {}) },
    { tanqueId: 't2', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: bph[1], bpd: bpd[1], aysBls: ays[1], netos: bpd[1] - ays[1], ...(trasegado[1] ? { trasegado: trasegado[1] } : {}) },
  ]
  const gas = { pf: 300, hw: 43.5, tGas: 90, gg: 0.65, diam: 3.25, meterRun: 3.826, beta: 0.85, Fc: 1, Fb: 1, Fg: 1, Ftf: 1, qg: 9.65 }

  it('muestra las columnas BPH, BPD, A&S y QG', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    for (const nombre of [/^hora$/i, /^bph \(bls\)$/i, /^bpd \(bls\)$/i, /^a&s \(%\)$/i, /^qg \(mmscfd\)$/i]) {
      expect(screen.getByRole('columnheader', { name: nombre })).toBeInTheDocument()
    }
  })

  it('cada lectura suma sus tanques en BPH, BPD y A&S, y muestra el QG', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0), { tanques: dosTanques([5.2, 2.1], [124.8, 50.4], [12.48, 5.04]), gas })])
    const fila = screen.getByText('09:00').closest('tr') as HTMLElement
    const celdas = within(fila).getAllByRole('cell').map((c) => c.textContent)
    expect(celdas).toEqual(['09:00', '7.30', '175.20', '10.0', '9.65', '']) // A&S en % (17.52 ÷ 175.2); la última celda es el botón de anular
  })

  it('sin gas el QG queda en "—"', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    const fila = screen.getByText('09:00').closest('tr') as HTMLElement
    expect(within(fila).getAllByRole('cell')[4]).toHaveTextContent('—')
  })

  it('Faja: Netos va como última columna, después de QG', () => {
    renderPage('FAJA', [lectura('a', new Date(2026, 10, 4, 9, 0), { gas })])
    const cabecera = screen.getAllByRole('columnheader').map((c) => c.textContent)
    expect(cabecera).toEqual(['Hora', 'BPH (Bls)', 'BPD (Bls)', 'A&S (%)', 'QG (MMSCFD)', 'Netos (Bls)', 'Acciones'])
  })

  it('el encabezado resume el ciclo: Total acarreado (Bls) y Número de viajes', () => {
    renderPage('MONAGAS', [
      lectura('a', new Date(2026, 10, 4, 9, 0), { tanques: dosTanques([1, 1], [24, 24], [0, 0], [70, undefined]) }),
      lectura('b', new Date(2026, 10, 4, 10, 0), { tanques: dosTanques([1, 1], [24, 24], [0, 0], [undefined, 45.5]) }),
      lectura('c', new Date(2026, 10, 4, 11, 0)),
    ])
    expect(within(screen.getByRole('region', { name: 'Total acarreado' })).getByText('115.50')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Número de viajes' })).getByText('2')).toBeInTheDocument()
  })

  it('sin trasegados el resumen muestra 0.00 Bls y 0 viajes', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    expect(within(screen.getByRole('region', { name: 'Total acarreado' })).getByText('0.00')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Número de viajes' })).getByText('0')).toBeInTheDocument()
  })
})

describe('TablaPage — eliminar filas erróneas o duplicadas (requisito 1)', () => {
  beforeEach(() => { anularMock.mockReset().mockResolvedValue(undefined) })
  const tres = () => [
    lectura('a', new Date(2026, 10, 4, 9, 0), { hora: 1 }),
    lectura('b', new Date(2026, 10, 4, 10, 0), { hora: 2 }),
    lectura('c', new Date(2026, 10, 4, 11, 0), { hora: 3 }),
  ]

  it('cada fila tiene su botón para anularla (no solo la última)', () => {
    renderPage('MONAGAS', tres())
    for (const n of [1, 2, 3]) expect(screen.getByRole('button', { name: `Anular lectura #${n}` })).toBeInTheDocument()
  })

  it('anular una fila intermedia: exige motivo, avisa que las siguientes NO se recalculan y llama a la anulación con el motivo', async () => {
    renderPage('MONAGAS', tres())
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Anular lectura #2' }))
    expect(screen.getByText(/Las lecturas siguientes NO se recalculan/)).toBeInTheDocument()
    const confirmar = screen.getByRole('button', { name: 'Anular lectura' })
    expect(confirmar).toBeDisabled() // sin motivo
    await user.type(screen.getByLabelText(/qué estaba mal/i), 'Lectura duplicada')
    await user.click(confirmar)

    await waitFor(() => expect(anularMock).toHaveBeenCalledTimes(1))
    const params = anularMock.mock.calls[0][0]
    expect(params).toMatchObject({ evalId: 'ev1', uid: 'op1', motivo: 'Lectura duplicada', enLinea: true })
    expect(params.lectura.id).toBe('b')
    expect(await screen.findByText(/Lectura #2 anulada\. Ya no cuenta en el promedio/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/qué estaba mal/i)).toBeNull() // el formulario se cierra
  })

  it('anular la ÚLTIMA fila no muestra la advertencia de las siguientes (no hay siguientes)', async () => {
    renderPage('MONAGAS', tres())
    await userEvent.setup().click(screen.getByRole('button', { name: 'Anular lectura #3' }))
    expect(screen.queryByText(/Las lecturas siguientes NO se recalculan/)).toBeNull()
  })

  it('"Cancelar" cierra el formulario sin anular nada', async () => {
    renderPage('MONAGAS', tres())
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Anular lectura #1' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText(/qué estaba mal/i)).toBeNull()
    expect(anularMock).not.toHaveBeenCalled()
  })

  it('si la anulación falla por permisos se avisa y el formulario sigue abierto', async () => {
    anularMock.mockRejectedValueOnce({ code: 'permission-denied' })
    renderPage('MONAGAS', tres())
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Anular lectura #1' }))
    await user.type(screen.getByLabelText(/qué estaba mal/i), 'prueba')
    await user.click(screen.getByRole('button', { name: 'Anular lectura' }))
    expect(await screen.findByText('No tienes permiso para anular esta lectura.')).toBeInTheDocument()
    expect(screen.getByLabelText(/qué estaba mal/i)).toBeInTheDocument()
  })

  it('las filas con la misma hora entera que otra salen marcadas "repetida" y hay un aviso general', () => {
    renderPage('MONAGAS', [
      lectura('a', new Date(2026, 10, 4, 8, 52), { hora: 1 }), // 09:00
      lectura('b', new Date(2026, 10, 4, 9, 7), { hora: 2 }), //  09:00 otra vez
      lectura('c', new Date(2026, 10, 4, 10, 0), { hora: 3 }),
    ])
    expect(screen.getAllByText('repetida')).toHaveLength(2)
    expect(screen.getByText(/Hay 2 lecturas con la misma hora que otra/)).toBeInTheDocument()
    const filaC = screen.getByText('10:00').closest('tr') as HTMLElement
    expect(within(filaC).queryByText('repetida')).toBeNull()
  })

  it('sin horas repetidas no hay marcas ni aviso', () => {
    renderPage('MONAGAS', tres())
    expect(screen.queryByText('repetida')).toBeNull()
    expect(screen.queryByText(/con la misma hora que otra/)).toBeNull()
  })

  it('se puede anular una de las filas repetidas (la que sobra, sea cual sea)', async () => {
    renderPage('MONAGAS', [
      lectura('a', new Date(2026, 10, 4, 8, 52), { hora: 1 }),
      lectura('b', new Date(2026, 10, 4, 9, 7), { hora: 2 }),
    ])
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Anular lectura #1' }))
    await user.type(screen.getByLabelText(/qué estaba mal/i), 'duplicada')
    await user.click(screen.getByRole('button', { name: 'Anular lectura' }))
    await waitFor(() => expect(anularMock.mock.calls[0][0].lectura.id).toBe('a'))
  })
})
