// Numeración de lecturas (hallazgo B1): al anular una fila intermedia la siguiente lectura NO debe repetir un número ya usado.

import { render, screen, waitFor, within } from '@testing-library/react'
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
jest.mock('../../hooks/useConnectivity', () => ({ useConnectivity: () => ({ isOnline: true }) }))
jest.mock('../../hooks/usePozoInfo', () => ({
  usePozoInfo: () => ({
    pozo: { id: 'p1', nombre: 'SBC-61L', campo: 'Bare', zona: 'MONAGAS', tanques: [{ id: 't1', nombre: 'Tanque 1', mi: 0, ft: 5.2 }] },
    loading: false, error: null,
  }),
}))

const lectura = (hora: number, mf: number, extra: Record<string, unknown> = {}) => ({
  id: `l${hora}`, hora, timestamp: new Date(2026, 10, 4, 8 + hora), operativos: { pCab: 540, pSep: 120 },
  tanques: [{ tanqueId: 't1', mi: 0, mf, dif: mf, th: 1, reductor: 0, bph: mf * 5.2, bpd: mf * 5.2 * 24, aysBls: 0, netos: mf * 5.2 * 24, aysPct: 0 }],
  ...extra,
})
async function escribeMf(valor: string) {
  const user = userEvent.setup()
  const tarjeta = screen.getByRole('heading', { name: 'Tanque 1' }).closest('section') as HTMLElement
  const campo = within(tarjeta).getByText('Medida Final (pulg)').parentElement!.querySelector('input') as HTMLInputElement
  await user.clear(campo)
  await user.type(campo, valor)
}

beforeEach(() => addDocMock.mockClear())

describe('Registro — numeración de la lectura', () => {
  it('sin anulaciones sigue igual: la próxima es cantidad + 1', async () => {
    lecturasMock.mockReturnValue({ lecturas: [lectura(1, 1), lectura(2, 2)], anuladas: [], loading: false })
    render(<MemoryRouter><RegistroPage /></MemoryRouter>)
    await escribeMf('3')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    expect(addDocMock.mock.calls[0][1].hora).toBe(3)
  })

  it('anulada la #2 de 3: la siguiente es la #4 (no la #3 que ya existe), y el aviso dice #4', async () => {
    const anulada = lectura(2, 2, { anulada: true })
    lecturasMock.mockReturnValue({ lecturas: [lectura(1, 1), lectura(3, 3)], anuladas: [anulada], loading: false })
    render(<MemoryRouter><RegistroPage /></MemoryRouter>)
    await escribeMf('4')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    expect(addDocMock.mock.calls[0][1].hora).toBe(4)
    expect(await screen.findByText('Lectura #4 guardada.')).toBeInTheDocument()
  })

  it('anulada la última: su número no se reutiliza', async () => {
    lecturasMock.mockReturnValue({ lecturas: [lectura(1, 1)], anuladas: [lectura(2, 2, { anulada: true })], loading: false })
    render(<MemoryRouter><RegistroPage /></MemoryRouter>)
    await escribeMf('2')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    expect(addDocMock.mock.calls[0][1].hora).toBe(3)
  })
})
