// src/pages/__tests__/ReporteViajesCiclo.test.tsx
//
// Requisito 3 del informe 1.0.10: los viajes de "+ Agregar viaje" NO se borran al avanzar a la siguiente hora de reporte:
// se conservan, con su total, durante todo el ciclo de 24 H.

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReportePage from '../ReportePage'

jest.mock('firebase/firestore', () => ({ doc: jest.fn(), updateDoc: jest.fn().mockResolvedValue(undefined), serverTimestamp: jest.fn() }))
jest.mock('../../hooks/usePozoInfo', () => ({
  usePozoInfo: () => ({ pozo: { id: 'p1', nombre: 'SBC-61 L', empresa: 'DSI', equipo: 'WT 1440', horasEval: 5, zona: 'MONAGAS', tanques: [{ id: 't1', nombre: 'T1', mi: 0, ft: 2.4 }] }, loading: false, error: null }),
}))
jest.mock('../../hooks/useLecturasEvaluacion', () => ({
  useLecturasEvaluacion: () => ({ loading: false, lecturas: [{
    id: 'l1', hora: 1, timestamp: new Date(2026, 10, 4, 8, 0),
    tanques: [{ tanqueId: 't1', mi: 0, mf: 1, dif: 1, th: 1, reductor: 0, bph: 2.4, bpd: 57.6, aysBls: 0, netos: 57.6 }],
    operativos: { pCab: 540, pSep: 300 },
  }] }),
}))
const anteriorMock = jest.fn()
jest.mock('../../hooks/useReporteAnterior', () => ({ useReporteAnterior: (...a: unknown[]) => anteriorMock(...a) }))

const textoWhatsApp = () => decodeURIComponent((screen.getByRole('link', { name: /whatsapp/i }) as HTMLAnchorElement).href.split('text=')[1])

async function abrirReporte(evalId = 'e1') {
  const user = userEvent.setup()
  render(<ReportePage pozoId="p1" evalId={evalId} />)
  await user.click(screen.getByRole('button', { name: /datos del reporte/i }))
  return user
}
async function agregarViaje(user: ReturnType<typeof userEvent.setup>, n: number, chofer: string, volumen: string) {
  await user.click(screen.getByRole('button', { name: /agregar viaje/i }))
  await user.type(screen.getByLabelText(`Fecha y hora (viaje #${n})`), '2026-11-04T08:30')
  await user.type(screen.getByLabelText(`Chófer (viaje #${n})`), chofer)
  await user.type(screen.getByLabelText(`Volumen en Bls (viaje #${n})`), volumen)
}

beforeEach(() => { localStorage.clear(); anteriorMock.mockReset().mockReturnValue({ anterior: null, actual: null, previo: null }) })

describe('Reporte — los viajes de vacuum se conservan durante el ciclo', () => {
  it('al cerrar la pantalla y abrirla en la hora siguiente, el viaje sigue ahí con sus datos', async () => {
    const hora1 = await abrirReporte()
    await agregarViaje(hora1, 1, 'Rodolfo Rivas', '120.9')
    cleanup() // el operador sale del Reporte

    await abrirReporte() // hora siguiente: vuelve a abrirlo
    expect(screen.getByLabelText('Chófer (viaje #1)')).toHaveValue('Rodolfo Rivas')
    expect(screen.getByLabelText('Volumen en Bls (viaje #1)')).toHaveValue(120.9)
    expect(screen.getByLabelText('Fecha y hora (viaje #1)')).toHaveValue('2026-11-04T08:30')
  })

  it('los viajes de varias horas se acumulan y el texto de WhatsApp los lleva sin reingresarlos', async () => {
    const hora1 = await abrirReporte()
    await agregarViaje(hora1, 1, 'Chofer A', '100')
    cleanup()
    const hora2 = await abrirReporte()
    await agregarViaje(hora2, 2, 'Chofer B', '50.5')
    await hora2.click(screen.getByRole('button', { name: /^calcular promedio$/i }))
    const t = textoWhatsApp()
    expect(t).toContain('· *Viaje de Vacuum en 24 horas:* 02')
    expect(t).toContain('· *Chófer:* Chofer A')
    expect(t).toContain('· *Chófer:* Chofer B')
  })

  it('lo ya guardado en el reporte del ciclo se muestra aunque no haya borrador (otro teléfono / caché limpia)', async () => {
    anteriorMock.mockReturnValue({ anterior: null, previo: null, actual: { viajesVacuum24h: [{ fechaHora: new Date(2026, 10, 4, 8, 30), empresa: 'Transporte Maturín', chofer: 'Guardado', volumen: 80, destino: 'E/F' }] } })
    await abrirReporte()
    expect(screen.getByLabelText('Chófer (viaje #1)')).toHaveValue('Guardado')
    expect(screen.getByLabelText('Empresa (viaje #1)')).toHaveValue('Transporte Maturín')
  })

  it('un ciclo nuevo (otra evaluación) empieza sin viajes', async () => {
    const ciclo1 = await abrirReporte('e1')
    await agregarViaje(ciclo1, 1, 'Rodolfo Rivas', '120.9')
    cleanup()
    await abrirReporte('e2')
    expect(screen.queryByLabelText('Chófer (viaje #1)')).toBeNull()
  })

  it('"Quitar" elimina el viaje y la eliminación también se conserva', async () => {
    const hora1 = await abrirReporte()
    await agregarViaje(hora1, 1, 'Para quitar', '10')
    await hora1.click(screen.getByRole('button', { name: /quitar/i }))
    cleanup()
    await abrirReporte()
    expect(screen.queryByLabelText('Chófer (viaje #1)')).toBeNull()
  })
})
