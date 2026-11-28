// Analytics: Producción por Día y Aprobaciones por Supervisor con gráficos reales (recharts) en lugar de los placeholders.

import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AnalyticsPage from '../AnalyticsPage'

// recharts mide el contenedor; en jsdom mide 0, así que se le da un tamaño fijo para que dibuje.
jest.mock('recharts', () => {
  const R = jest.requireActual('recharts')
  const React = jest.requireActual('react')
  return {
    ...R,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) =>
      React.createElement('div', { style: { width: 600, height: 300 } }, React.cloneElement(children, { width: 600, height: 300 })),
  }
})
jest.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'g1', email: 'g@x.com' }, rol: 'GERENTE', zona: 'TODOS', pozoAsignado: null, logout: jest.fn() }) }))
jest.mock('../../hooks/usePozosVisibles', () => ({ usePozosVisibles: () => ({ pozos: [{ id: 'p1', nombre: 'SBC-61L' }] }) }))
jest.mock('../../hooks/useNombresUsuarios', () => ({ useNombresUsuarios: () => ({ g1: 'Wily Vargas' }) }))
jest.mock('../../components/common/Header', () => ({ __esModule: true, default: () => null }))
jest.mock('../../components/common/Sidebar', () => ({ __esModule: true, default: () => null }))

const hoy = new Date()
const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1, 10)
const aprob = (uid: string, accion: string, rol = 'GERENTE') => ({ uid, accion, rol, timestamp: new Date() })
let evaluaciones: unknown[] = []
let cargando = false
jest.mock('../../hooks/useAnalyticsData', () => ({
  useAnalyticsData: () => ({
    loading: cargando, error: null,
    kpis: { totalEvaluaciones: 0, produccionTotal: 0, aprobacionesHoy: 0, tiempoPromedioAprobacionHoras: null },
    evaluaciones,
  }),
}))

const render_ = () => render(<MemoryRouter><AnalyticsPage /></MemoryRouter>)
const seccion = (titulo: string) => screen.getByRole('heading', { name: titulo }).parentElement as HTMLElement

beforeEach(() => { cargando = false; evaluaciones = [] })

describe('Analytics — gráficos', () => {
  it('sin datos: mensajes claros, ya no el "Gráfico pendiente" (placeholder)', () => {
    render_()
    expect(screen.queryByText(/Gráfico pendiente/)).toBeNull()
    expect(within(seccion('Producción por Día')).getByText(/Aún no hay evaluaciones oficiales en los últimos 14 días/)).toBeInTheDocument()
    expect(within(seccion('Aprobaciones por Supervisor')).getByText(/Todavía no hay aprobaciones ni rechazos/)).toBeInTheDocument()
  })

  it('Producción por Día dibuja las barras (SVG) con los BPD oficiales y lo resume para lectores de pantalla', () => {
    evaluaciones = [
      { id: 'e1', pozoId: 'p1', estado: 'OFICIAL', fechaCierre: ayer, resultados: { bpdPromedio: 124.8 } },
      { id: 'e2', pozoId: 'p1', estado: 'OFICIAL', fechaCierre: hoy, resultados: { bpdPromedio: 100 } },
    ]
    const { container } = render_()
    const s = seccion('Producción por Día')
    expect(s.querySelector('svg.recharts-surface')).not.toBeNull()
    expect(s.querySelectorAll('.recharts-bar-rectangle').length).toBeGreaterThan(0)
    expect(within(s).getByRole('img')).toHaveAttribute('aria-label', 'Producción por día: 224.8 BPD sumados en 2 días con cierres')
    expect(container.textContent).not.toMatch(/Gráfico pendiente/)
  })

  it('Aprobaciones por Supervisor dibuja barras apiladas y una tabla con las mismas cifras, con el nombre real y "(tú)"', () => {
    evaluaciones = [
      { id: 'e1', pozoId: 'p1', estado: 'OFICIAL', aprobaciones: [aprob('g1', 'RECHAZAR'), aprob('g1', 'APROBAR')] },
      { id: 'e2', pozoId: 'p1', estado: 'OFICIAL', aprobaciones: [aprob('g1', 'APROBAR'), aprob('sup9999', 'APROBAR', 'SUP_AREA')] },
    ]
    render_()
    const s = seccion('Aprobaciones por Supervisor')
    expect(s.querySelector('svg.recharts-surface')).not.toBeNull()
    const filas = within(within(s).getByRole('table')).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))
    expect(filas).toEqual([
      ['Wily Vargas (tú)', '2', '1', '3'],
      ['Supervisor de Área …9999', '1', '0', '1'],
    ])
  })

  it('mientras carga muestra "Cargando..." en los dos gráficos', () => {
    cargando = true
    render_()
    expect(within(seccion('Producción por Día')).getByText('Cargando...')).toBeInTheDocument()
    expect(within(seccion('Aprobaciones por Supervisor')).getByText('Cargando...')).toBeInTheDocument()
  })
})
