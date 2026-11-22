// src/pages/__tests__/TablaPage.test.tsx
//
// Tabla de lecturas del Operador tras los ajustes del Informe Técnico Willytank (04/11/2026):
//  - la fecha no se repite en cada fila: va una vez por día en una fila separadora;
//  - la hora se muestra redondeada a la hora entera más cercana (8:52 → 09:00, 9:07 → 09:00);
//  - la columna Netos (Bls) solo existe en la Faja, no en Norte de Monagas.
// Las alertas SIGUEN en esta pantalla (es control operativo interno); solo se sacan de los exportables.

import { render, screen, within } from '@testing-library/react'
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
    { tanqueId: 't1', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: bph[0], bpd: bpd[0], aysBls: ays[0], netos: 1, ...(trasegado[0] ? { trasegado: trasegado[0] } : {}) },
    { tanqueId: 't2', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: bph[1], bpd: bpd[1], aysBls: ays[1], netos: 1, ...(trasegado[1] ? { trasegado: trasegado[1] } : {}) },
  ]
  const gas = { pf: 300, hw: 43.5, tGas: 90, gg: 0.65, diam: 3.25, meterRun: 3.826, beta: 0.85, Fc: 1, Fb: 1, Fg: 1, Ftf: 1, qg: 9.65 }

  it('muestra las columnas BPH, BPD, A&S y QG', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    for (const nombre of [/^hora$/i, /^bph \(bls\)$/i, /^bpd \(bls\)$/i, /^a&s \(bls\)$/i, /^qg \(mmscfd\)$/i]) {
      expect(screen.getByRole('columnheader', { name: nombre })).toBeInTheDocument()
    }
  })

  it('cada lectura suma sus tanques en BPH, BPD y A&S, y muestra el QG', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0), { tanques: dosTanques([5.2, 2.1], [124.8, 50.4], [12.48, 5.04]), gas })])
    const fila = screen.getByText('09:00').closest('tr') as HTMLElement
    const celdas = within(fila).getAllByRole('cell').map((c) => c.textContent)
    expect(celdas).toEqual(['09:00', '7.30', '175.20', '17.52', '9.65'])
  })

  it('sin gas el QG queda en "—"', () => {
    renderPage('MONAGAS', [lectura('a', new Date(2026, 10, 4, 9, 0))])
    const fila = screen.getByText('09:00').closest('tr') as HTMLElement
    expect(within(fila).getAllByRole('cell')[4]).toHaveTextContent('—')
  })

  it('Faja: Netos va como última columna, después de QG', () => {
    renderPage('FAJA', [lectura('a', new Date(2026, 10, 4, 9, 0), { gas })])
    const cabecera = screen.getAllByRole('columnheader').map((c) => c.textContent)
    expect(cabecera).toEqual(['Hora', 'BPH (Bls)', 'BPD (Bls)', 'A&S (Bls)', 'QG (MMSCFD)', 'Netos (Bls)'])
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
