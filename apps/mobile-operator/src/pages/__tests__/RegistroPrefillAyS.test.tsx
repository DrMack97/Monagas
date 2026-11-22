// src/pages/__tests__/RegistroPrefillAyS.test.tsx
//
// AyS (%) "sticky" (precarga): al abrir Registro, cada tanque muestra el AyS de la lectura de la hora anterior; el operador
// lo puede editar si hace un nuevo análisis de agua y sedimentos, y ese valor queda para las lecturas siguientes.

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import RegistroPage from '../RegistroPage'
import { guardarLectura } from '../../testing/guardarLectura'

const addDocMock = jest.fn().mockResolvedValue({ id: 'l' })
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(), collection: jest.fn(), updateDoc: jest.fn().mockResolvedValue(undefined), increment: jest.fn(),
  addDoc: (...a: unknown[]) => addDocMock(...a),
}))
jest.mock('react-router-dom', () => ({ ...jest.requireActual('react-router-dom'), useParams: () => ({ pozoId: 'p1' }), useNavigate: () => jest.fn() }))
jest.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { uid: 'op1' } }) }))
jest.mock('../../hooks/useEvaluacionActual', () => ({ useEvaluacionActual: () => ({ evalId: 'ev1', loading: false, error: null }) }))
const lecturasMock = jest.fn()
jest.mock('../../hooks/useLecturasEvaluacion', () => ({ useLecturasEvaluacion: () => lecturasMock() }))
const previaMock = jest.fn()
jest.mock('../../hooks/useLecturaPrevia', () => ({ useLecturaPrevia: (...a: unknown[]) => previaMock(...a) }))
jest.mock('../../hooks/useConnectivity', () => ({ useConnectivity: () => ({ isOnline: true }) }))
jest.mock('../../hooks/usePozoInfo', () => ({
  usePozoInfo: () => ({
    pozo: {
      id: 'p1', nombre: 'SBC-61L', campo: 'Bare', zona: 'MONAGAS', diamOrif: 3.25, meterRun: 3.826,
      tanques: [{ id: 't1', nombre: 'Tanque 1', mi: 0, ft: 5.3 }, { id: 't2', nombre: 'Tanque 2', mi: 0, ft: 5.2 }],
    },
    loading: false, error: null,
  }),
}))

type TQ = Record<string, unknown>
const tanque = (id: string, extra: TQ = {}): TQ => ({ tanqueId: id, mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: 5, bpd: 120, aysBls: 12, netos: 108, ...extra })
const lectura = (hora: number, tanques: TQ[]) => ({ id: `l${hora}`, hora, timestamp: new Date(2026, 10, 4, 8 + hora), operativos: { pCab: 540, pSep: 120 }, tanques })

function renderPage({ lecturas = [] as unknown[], previas = [] as unknown[] } = {}) {
  lecturasMock.mockReturnValue({ lecturas, loading: false })
  previaMock.mockReturnValue({ previas })
  render(<MemoryRouter><RegistroPage /></MemoryRouter>)
}
const ays = (i: number) => screen.getAllByText('AyS (%)')[i].parentElement!.querySelector('input') as HTMLInputElement
const AVISO = 'De la lectura anterior; cámbialo si hiciste un nuevo análisis.'

beforeEach(() => { addDocMock.mockClear(); previaMock.mockReset() })

describe('Registro — AyS (%) con precarga ("sticky")', () => {
  it('muestra el AyS de la última lectura (el guardado desde la 1.0.9), marcado como precarga y con aviso', () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { aysPct: 5 }), tanque('t2', { aysPct: 8 })]), lectura(2, [tanque('t1', { aysPct: 12 }), tanque('t2', { aysPct: 7.5 })])] })
    expect(ays(0)).toHaveValue(12)
    expect(ays(1)).toHaveValue(7.5)
    expect(ays(0)).toHaveAttribute('data-prefill', 'true')
    expect(screen.getAllByText(AVISO)).toHaveLength(2)
  })

  it('en lecturas anteriores a la 1.0.9 (sin aysPct guardado) lo deduce de AyS ÷ Bpd', () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { bpd: 124.8, aysBls: 12.48 }), tanque('t2')])] })
    expect(ays(0)).toHaveValue(10)
  })

  it('una lectura sin dato de AyS (Bpd 0 y sin valor guardado) NO manda 0: toma el de la lectura anterior que sí lo tenga', () => {
    renderPage({
      lecturas: [
        lectura(1, [tanque('t1', { aysPct: 9 }), tanque('t2')]),
        lectura(2, [tanque('t1', { bpd: 0, bph: 0, aysBls: 0 }), tanque('t2')]),
      ],
    })
    expect(ays(0)).toHaveValue(9)
  })

  it('sin ninguna lectura previa queda en 0, sin marca de precarga ni aviso', () => {
    renderPage()
    expect(ays(0)).toHaveValue(0)
    expect(ays(0)).toHaveAttribute('data-prefill', 'false')
    expect(screen.queryByText(AVISO)).toBeNull()
  })

  it('en la primera lectura de un ciclo nuevo usa el AyS del ciclo anterior', () => {
    renderPage({ lecturas: [], previas: [lectura(9, [tanque('t1', { aysPct: 14 }), tanque('t2', { aysPct: 3 })])] })
    expect(ays(0)).toHaveValue(14)
    expect(ays(1)).toHaveValue(3)
  })

  it('es editable: al cambiarlo deja de ser precarga y el aviso desaparece solo en ese tanque', async () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { aysPct: 12 }), tanque('t2', { aysPct: 7 })])] })
    const user = userEvent.setup()
    await user.clear(ays(0))
    await user.type(ays(0), '15.5')
    expect(ays(0)).toHaveValue(15.5)
    expect(ays(0)).toHaveAttribute('data-prefill', 'false')
    expect(ays(1)).toHaveAttribute('data-prefill', 'true')
    expect(screen.getAllByText(AVISO)).toHaveLength(1)
  })

  it('al guardar sin tocarlo, la lectura nueva lleva el AyS precargado; si lo editó, el nuevo', async () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { aysPct: 12 }), tanque('t2', { aysPct: 7 })])] })
    const user = userEvent.setup()
    await user.clear(ays(1))
    await user.type(ays(1), '9')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const tq = addDocMock.mock.calls[0][1].tanques
    expect(tq.find((t: any) => t.tanqueId === 't1').aysPct).toBe(12)
    expect(tq.find((t: any) => t.tanqueId === 't2').aysPct).toBe(9)
  })

  it('"sticky": tras guardar, el AyS escrito se mantiene en el formulario para la lectura siguiente', async () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { aysPct: 12 }), tanque('t2', { aysPct: 7 })])] })
    const user = userEvent.setup()
    await user.clear(ays(0))
    await user.type(ays(0), '20')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    expect(ays(0)).toHaveValue(20)
  })

  it('cambiar el AyS no marca el tanque como "tocado" (no dispara la alerta de balance de otros campos)', async () => {
    renderPage({ lecturas: [lectura(1, [tanque('t1', { aysPct: 12 }), tanque('t2', { aysPct: 7 })])] })
    await userEvent.setup().type(ays(0), '1')
    expect(screen.getByRole('region', { name: 'Balance de masas' })).toHaveAttribute('data-nivel', 'OK')
  })
})
