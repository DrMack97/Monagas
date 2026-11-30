// src/pages/__tests__/RegistroTrasegadoBpd.test.tsx
//
// El campo "Trasegado (Bls)" NO debe mover el BPH/BPD: ni el que se muestra en la tarjeta del tanque ni el que se guarda, se
// promedia y se reporta (requisito del cliente; corregido el 2026-11-30, antes lo guardado sí lo sumaba). El trasegado cuenta
// aparte en `desplazado` (nivel + trasegado), que alimenta el Desplazado y el balance de masas. Fórmulas REALES de cálculo.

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

const lectura = (mf: number) => ({
  id: 'l1', hora: 1, timestamp: new Date(2026, 10, 4, 9), operativos: { pCab: 540, pSep: 120 },
  tanques: [{ tanqueId: 't1', mi: 0, mf, dif: mf, th: 1, reductor: 0, bph: mf * 5.2, bpd: mf * 5.2 * 24, aysBls: 0, netos: mf * 5.2 * 24, aysPct: 0 }],
})
function renderPage(lecturas: unknown[] = []) {
  lecturasMock.mockReturnValue({ lecturas, loading: false })
  render(<MemoryRouter><RegistroPage /></MemoryRouter>)
}
const tarjeta = () => screen.getByRole('heading', { name: 'Tanque 1' }).closest('section') as HTMLElement
const campo = (etiqueta: string) => within(tarjeta()).getByText(etiqueta).parentElement!.querySelector('input') as HTMLInputElement
async function escribe(etiqueta: string, valor: string) {
  const user = userEvent.setup()
  await user.clear(campo(etiqueta))
  await user.type(campo(etiqueta), valor)
}
const bpdVisible = () => within(tarjeta()).getByText(/^BPD:/).textContent
const lineaTrasegado = () => within(tarjeta()).queryByTestId('bpd-trasegado-t1')

beforeEach(() => addDocMock.mockClear())

describe('Registro — el Trasegado no mueve el BPD que se muestra', () => {
  it('el BPD de la tarjeta es el de nivel y NO cambia al escribir Trasegado', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '3') // 3 pulg × 5.2 Bls/pulg ÷ 1 h × 24 = 374.40
    expect(bpdVisible()).toBe('BPD: 374.40')
    await escribe('Trasegado (Bls)', '50')
    expect(bpdVisible()).toBe('BPD: 374.40') // igual que antes
    await escribe('Trasegado (Bls)', '200')
    expect(bpdVisible()).toBe('BPD: 374.40')
  })

  it('con trasegado aparece aparte el "Desplazado de la hora" (nivel + trasegado); sin trasegado no aparece', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '3')
    expect(lineaTrasegado()).toBeNull()
    await escribe('Trasegado (Bls)', '50')
    expect(lineaTrasegado()).toHaveTextContent('Desplazado de la hora (nivel + trasegado): 65.60 Bls') // 15.6 + 50
    await escribe('Trasegado (Bls)', '0')
    expect(lineaTrasegado()).toBeNull()
  })

  it('tanque vaciado por vacuum: el BPD mostrado y GUARDADO es 0 (por nivel); el desplazado guardado lleva el trasegado', async () => {
    renderPage([lectura(10)]) // el tanque venía en 10 pulg
    await escribe('Medida Final (pulg)', '2') // bajó 8 pulg = −41.6 Bls
    await escribe('Trasegado (Bls)', '70')
    expect(bpdVisible()).toBe('BPD: 0.00')
    expect(lineaTrasegado()).toHaveTextContent('28.40 Bls') // −41.6 + 70
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const t = addDocMock.mock.calls[0][1].tanques[0]
    expect(t.bph).toBe(0)
    expect(t.bpd).toBe(0)
    expect(t.desplazado).toBeCloseTo(28.4, 6)
    expect(t.trasegado).toBe(70)
  })

  it('lo GUARDADO como BPH/BPD tampoco lleva el trasegado: es el mismo valor que se mostró (corrección del cliente)', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '3')
    await escribe('Trasegado (Bls)', '50')
    expect(bpdVisible()).toBe('BPD: 374.40')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const t = addDocMock.mock.calls[0][1].tanques[0]
    expect(t.bph).toBeCloseTo(15.6, 6)
    expect(t.bpd).toBeCloseTo(374.4, 6)
    expect(t.desplazado).toBeCloseTo(65.6, 6) // nivel 15.6 + trasegado 50: esto sí alimenta el Desplazado y el balance
  })

  it('el caso del cliente: 1 pulgada (5.2 Bls) y 117 Bls trasegados → BPH 5.2 / BPD 124.8, NO 122.2 / 2932.8', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '1')
    await escribe('Trasegado (Bls)', '117')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const t = addDocMock.mock.calls[0][1].tanques[0]
    expect(t.bph).toBeCloseTo(5.2, 6)
    expect(t.bpd).toBeCloseTo(124.8, 6)
    expect(t.desplazado).toBeCloseTo(122.2, 6)
  })

  it('la lectura queda a nombre de quien la tomó (el ciclo es del pozo: puede haber relevo de operadores)', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '3')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    expect(addDocMock.mock.calls[0][1].operadorId).toBe('op1')
  })
})

describe('Registro — el AyS editado sí recalcula lo que se guarda (corrección de R1)', () => {
  it('AyS 10 % sobre 374.40 Bpd → aysBls 37.44 y netos 336.96 en la lectura guardada', async () => {
    renderPage()
    await escribe('Medida Final (pulg)', '3')
    await escribe('AyS (%)', '10')
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const t = addDocMock.mock.calls[0][1].tanques[0]
    expect(t.aysPct).toBe(10)
    expect(t.aysBls).toBeCloseTo(37.44, 6)
    expect(t.netos).toBeCloseTo(336.96, 6)
  })

  it('un AyS precargado de la lectura anterior se aplica al cálculo sin tocarlo', async () => {
    renderPage([{ ...lectura(1), tanques: [{ ...lectura(1).tanques[0], aysPct: 20 }] }])
    await escribe('Medida Final (pulg)', '2') // +1 pulg = 5.2 Bls/h → 124.8 Bpd
    await guardarLectura()
    await waitFor(() => expect(addDocMock).toHaveBeenCalledTimes(1))
    const t = addDocMock.mock.calls[0][1].tanques[0]
    expect(t.aysPct).toBe(20)
    expect(t.aysBls).toBeCloseTo(24.96, 6)
  })
})
