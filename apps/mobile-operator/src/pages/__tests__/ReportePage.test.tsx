// src/pages/__tests__/ReportePage.test.tsx
//
// El texto de WhatsApp sale del reporte estándar del Informe Técnico (04/11/2026): se prueba que el
// formulario alimente los campos nuevos (nocturno, asunto, plan, viajes de vacuum) y que el enlace
// de WhatsApp lleve ese texto, sin alertas.

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ReportePage from '../ReportePage'
import { updateDoc } from 'firebase/firestore'
import { exportarEvaluacionDiaria, exportarHistoricoEquipo } from '../../utils/exportExcel'
import { cargarEvaluacionesDelPozo } from '../../utils/historicoPozo'

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  updateDoc: jest.fn(),
  serverTimestamp: jest.fn(),
}))

const POZO = {
  id: 'p1', nombre: 'SBC-61 L', campo: 'Bare', zona: 'MONAGAS', empresa: 'DSI', equipo: 'Well Testing 1440',
  horasEval: 5, reductorPulgadas: '1"', meterRun: 3.826, diamOrif: 3.25,
  tanques: [{ id: 't1', nombre: 'Tanque 1', mi: 0, ft: 2.4 }],
}
jest.mock('../../hooks/usePozoInfo', () => ({ usePozoInfo: () => ({ pozo: POZO, loading: false, error: null }) }))
jest.mock('../../hooks/useLecturasEvaluacion', () => ({
  useLecturasEvaluacion: () => ({
    loading: false,
    lecturas: [{
      id: 'l1', hora: 1, timestamp: new Date(2026, 10, 4, 7, 57),
      tanques: [{ tanqueId: 't1', mi: 0, mf: 48.75, dif: 48.75, th: 1, reductor: 0, trasegado: 120.9, bph: 5.2, bpd: 124.8, aysBls: 27.456, netos: 97.3 }],
      gas: { pf: 300, hw: 43.56, tGas: 130, gg: 0.72, diam: 3.25, meterRun: 3.826, beta: 0.85, Fc: 1.4, Fb: 1, Fg: 1, Ftf: 1, qg: 9.8 },
      operativos: { pCab: 540, pSep: 300 },
      alertas: ['Presión estática excede el resorte configurado'],
    }],
  }),
}))

jest.mock('../../utils/exportExcel', () => ({ exportarEvaluacionDiaria: jest.fn(), exportarHistoricoEquipo: jest.fn() }))
jest.mock('../../utils/historicoPozo', () => ({ cargarEvaluacionesDelPozo: jest.fn() }))
const diariaMock = exportarEvaluacionDiaria as jest.Mock
const historicoMock = exportarHistoricoEquipo as jest.Mock
const cargarMock = cargarEvaluacionesDelPozo as jest.Mock

function textoWhatsApp(): string {
  const href = (screen.getByRole('link', { name: /whatsapp/i }) as HTMLAnchorElement).href
  return decodeURIComponent(href.split('text=')[1])
}

describe('ReportePage — reporte estándar', () => {
  it('el texto de WhatsApp lleva los datos del formulario, los viajes de vacuum y no las alertas', async () => {
    const user = userEvent.setup()
    render(<ReportePage pozoId="p1" evalId="e1" />)

    await user.click(screen.getByRole('button', { name: /datos del reporte/i }))
    await user.type(screen.getAllByLabelText('Diurno')[0], 'Nelson Fajardo')
    await user.type(screen.getByLabelText('Asunto'), 'Inicia prueba')
    await user.type(screen.getByLabelText('Plan'), 'Evaluar pozo')
    await user.click(screen.getByRole('button', { name: /agregar viaje/i }))
    await user.type(screen.getByLabelText('Empresa (viaje #1)'), 'Transporte Maturín')
    await user.type(screen.getByLabelText('Chófer (viaje #1)'), 'Rodolfo Rivas')
    await user.type(screen.getByLabelText('Volumen en Bls (viaje #1)'), '120.9')
    await user.type(screen.getByLabelText('Destino (viaje #1)'), 'E/F Santa Bárbara')
    await user.type(screen.getByLabelText('Fecha y hora (viaje #1)'), '2026-11-03T09:05')

    await user.click(screen.getByRole('button', { name: /calcular promedio/i }))

    const t = textoWhatsApp()
    expect(t).toContain('REPORTE OPERACIONES DE WT')
    expect(t).toContain('*Diurno:* Nelson Fajardo')
    expect(t).toContain('*ASUNTO:* Inicia prueba')
    expect(t).toContain('*Plan:* Evaluar pozo')
    expect(t).toContain('· *QG:* *9.80 MMSCFD*')
    // el viaje con sus seis datos, en el bloque "1er. Viaje" de la plantilla
    expect(t).toContain('*1er. Viaje:*\n· *Fecha:* 03/11/2026\n· *Hora:* 09:05 Hrs\n· *Empresa:* Transporte Maturín\n· *Chófer:* Rodolfo Rivas\n· *BLS:* 120.9 bls\n· *Destino:* E/F Santa Bárbara')
    expect(t).not.toMatch(/alerta|excede el resorte/i)
  })

  it('un viaje sin fecha y hora no se incluye', async () => {
    const user = userEvent.setup()
    render(<ReportePage pozoId="p1" evalId="e1" />)
    await user.click(screen.getByRole('button', { name: /datos del reporte/i }))
    await user.click(screen.getByRole('button', { name: /agregar viaje/i }))
    await user.type(screen.getByLabelText('Chófer (viaje #1)'), 'Sin fecha')
    await user.click(screen.getByRole('button', { name: /calcular promedio/i }))
    const t = textoWhatsApp()
    expect(t.split('\n')).toContain('· *Viaje de Vacuum en 24 horas:*') // ningún viaje cuenta
    expect(t).not.toContain('Sin fecha')
  })

  describe('dos formatos de Excel independientes', () => {
    async function calculado() {
      const user = userEvent.setup()
      render(<ReportePage pozoId="p1" evalId="e1" />)
      await user.click(screen.getByRole('button', { name: /calcular promedio/i }))
      return user
    }
    beforeEach(() => {
      diariaMock.mockReset().mockResolvedValue(undefined)
      historicoMock.mockReset().mockResolvedValue(undefined)
      cargarMock.mockReset().mockResolvedValue([{ id: 'A', creadoEn: new Date(), lecturas: [] }])
    })

    it('hay DOS botones, uno por formato, y ya no un "Excel" genérico', async () => {
      await calculado()
      expect(screen.getByRole('button', { name: /excel · evaluación diaria/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /excel · histórico del equipo/i })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^excel$/i })).not.toBeInTheDocument()
    })

    it('Evaluación diaria: exporta SOLO esta evaluación (sin leer el histórico)', async () => {
      const user = await calculado()
      await user.click(screen.getByRole('button', { name: /excel · evaluación diaria/i }))
      expect(diariaMock).toHaveBeenCalledTimes(1)
      expect(diariaMock.mock.calls[0][0]).toMatchObject({ evalId: 'e1' })
      expect(cargarMock).not.toHaveBeenCalled()
      expect(historicoMock).not.toHaveBeenCalled()
      expect(screen.queryByText(/no se pudo exportar/i)).not.toBeInTheDocument()
    })

    it('Histórico del equipo: carga TODAS las evaluaciones del pozo y las exporta', async () => {
      const user = await calculado()
      await user.click(screen.getByRole('button', { name: /excel · histórico del equipo/i }))
      expect(cargarMock).toHaveBeenCalledWith('p1')
      expect(historicoMock).toHaveBeenCalledTimes(1)
      expect(historicoMock.mock.calls[0][0].evaluaciones).toHaveLength(1)
      expect(diariaMock).not.toHaveBeenCalled()
    })

    it('si la exportación falla, SE AVISA en pantalla y se puede reintentar (diaria)', async () => {
      diariaMock.mockRejectedValue(new Error('sin espacio'))
      jest.spyOn(console, 'error').mockImplementation(() => undefined)
      const user = await calculado()
      await user.click(screen.getByRole('button', { name: /excel · evaluación diaria/i }))
      expect(await screen.findByText(/no se pudo exportar el excel/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /excel · evaluación diaria/i })).toBeEnabled()
    })

    it('si falla la lectura del histórico (sin señal ni caché), SE AVISA y no se genera archivo', async () => {
      cargarMock.mockRejectedValue({ code: 'unavailable' })
      jest.spyOn(console, 'error').mockImplementation(() => undefined)
      const user = await calculado()
      await user.click(screen.getByRole('button', { name: /excel · histórico del equipo/i }))
      expect(await screen.findByText(/no se pudo exportar el excel/i)).toBeInTheDocument()
      expect(historicoMock).not.toHaveBeenCalled()
    })

    it('mientras se genera uno, los dos botones quedan deshabilitados (no se disparan dos exportaciones a la vez)', async () => {
      let liberar: () => void = () => undefined
      diariaMock.mockImplementation(() => new Promise<void>((r) => { liberar = r }))
      const user = await calculado()
      await user.click(screen.getByRole('button', { name: /excel · evaluación diaria/i }))
      expect(screen.getByRole('button', { name: /exportando/i })).toBeDisabled()
      expect(screen.getByRole('button', { name: /excel · histórico del equipo/i })).toBeDisabled()
      liberar()
    })
  })

  describe('pantalla: volver, textos y fondo', () => {
    it('tiene botón "Volver" y lo ejecuta (sin él no había cómo retroceder y se cerraba la app)', async () => {
      const volver = jest.fn()
      render(<ReportePage pozoId="p1" evalId="e1" onVolver={volver} />)
      await userEvent.setup().click(screen.getByRole('button', { name: /volver/i }))
      expect(volver).toHaveBeenCalledTimes(1)
    })

    it('el texto de la pantalla no lleva "(PDVSA)" ni "Forzado"', async () => {
      const { container } = render(<ReportePage pozoId="p1" evalId="e1" />)
      const user = userEvent.setup()
      expect(screen.getByRole('button', { name: /^datos del reporte$/i })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /^calcular promedio$/i }))
      expect(container.textContent).toMatch(/Cálculo Preliminar —/)
      expect(container.textContent).not.toMatch(/(PDVSA)/)
      expect(container.textContent).not.toMatch(/forzado/i)
    })

    it('el fondo oscuro cubre TODO el ancho: el elemento con el fondo no tiene ancho máximo (en la web se veían lados blancos)', () => {
      const { container } = render(<ReportePage pozoId="p1" evalId="e1" />)
      const raiz = container.firstElementChild as HTMLElement
      expect(raiz.className).toMatch(/bg-slate-950/)
      expect(raiz.className).not.toMatch(/max-w-/)
    })
  })

  describe('botón de avance preliminar', () => {
    it('se llama "Guardar avance" (no "Snapshot") y aclara qué pasa sin señal', async () => {
      const { container } = render(<ReportePage pozoId="p1" evalId="e1" />)
      await userEvent.setup().click(screen.getByRole('button', { name: /^calcular promedio$/i }))
      expect(screen.getByRole('button', { name: /guardar avance/i })).toBeInTheDocument()
      expect(screen.getByText('Si no hay señal se envía sola al volver la red.')).toBeInTheDocument()
      expect(container.textContent).not.toMatch(/snapshot/i)
    })

    it('al pulsarlo guarda en la evaluación (base de datos, no un archivo) y confirma "Avance guardado."', async () => {
      ;(updateDoc as jest.Mock).mockClear()
      render(<ReportePage pozoId="p1" evalId="e1" />)
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: /^calcular promedio$/i }))
      await user.click(screen.getByRole('button', { name: /guardar avance/i }))
      expect(updateDoc).toHaveBeenCalledTimes(1)
      const datos = (updateDoc as jest.Mock).mock.calls[0][1]
      expect(datos.resultados).toBeDefined()
      expect(datos).not.toHaveProperty('estado') // el avance NO cierra la evaluación ni la envía a supervisión
      expect(await screen.findByText('Avance guardado.')).toBeInTheDocument()
    })
  })

  describe('alerta de balance de masas al cierre (no bloquea)', () => {
    async function abrir() {
      const user = userEvent.setup()
      render(<ReportePage pozoId="p1" evalId="e1" />)
      await user.click(screen.getByRole('button', { name: /datos del reporte/i }))
      return user
    }
    const campo = (etiqueta: string) => screen.getByLabelText(etiqueta) as HTMLInputElement

    it('existencia igual a la medida por nivel (48.75 pulg × 2.4 = 117 Bls): sin alerta', async () => {
      const user = await abrir()
      // ya viene precargada con la medición (117): sin alerta
      expect(campo('Existencia (Bls)')).toHaveValue(117)
      expect(campo('Existencia (Bls)')).toHaveAttribute('data-nivel', 'OK')
      expect(screen.queryByText(/difiere/i)).not.toBeInTheDocument()
    })

    it('existencia con el decimal corrido (11.7): ROJA con sugerencia de decimal', async () => {
      const user = await abrir()
      await user.clear(campo('Existencia (Bls)'))
      await user.type(campo('Existencia (Bls)'), '11.7')
      expect(campo('Existencia (Bls)')).toHaveAttribute('data-nivel', 'ROJA')
      expect(campo('Existencia (Bls)').className).toMatch(/border-red-500/)
      expect(
        screen.getByText('Alerta roja: difiere 105.30 Bls de la medida por nivel (117.00 Bls). ¿Se omitió o sobra un decimal?')
      ).toBeInTheDocument()
    })

    it('existencia que difiere menos de una pulgada (118 vs 117): AMARILLA', async () => {
      const user = await abrir()
      await user.clear(campo('Existencia (Bls)'))
      await user.type(campo('Existencia (Bls)'), '118')
      expect(campo('Existencia (Bls)')).toHaveAttribute('data-nivel', 'AMARILLA')
      expect(screen.getByText(/alerta amarilla: difiere 1.00 Bls/i)).toBeInTheDocument()
    })

    it('total trasegado acumulado MENOR que lo trasegado en el ciclo (12.09 < 120.90): ROJA', async () => {
      const user = await abrir()
      await user.type(campo('Total Trasegado Acumulado (Bls)'), '12.09')
      expect(campo('Total Trasegado Acumulado (Bls)')).toHaveAttribute('data-nivel', 'ROJA')
      expect(
        screen.getByText(
          'Alerta roja: el acumulado (12.09 Bls) es menor que lo trasegado en este ciclo (120.90 Bls); no puede serlo. ¿Se omitió un decimal?'
        )
      ).toBeInTheDocument()
    })

    it('total trasegado acumulado correcto (incluye lo anterior al ciclo): sin alerta', async () => {
      const user = await abrir()
      await user.type(campo('Total Trasegado Acumulado (Bls)'), '2542.92')
      expect(campo('Total Trasegado Acumulado (Bls)')).toHaveAttribute('data-nivel', 'OK')
    })

    it('campos vacíos no generan alerta, y con alerta roja se puede calcular y compartir igual (no bloquea)', async () => {
      const user = await abrir()
      expect(campo('Existencia (Bls)')).toHaveAttribute('data-nivel', 'OK')
      await user.clear(campo('Existencia (Bls)'))
      await user.type(campo('Existencia (Bls)'), '11.7')
      await user.click(screen.getByRole('button', { name: /^calcular promedio$/i }))
      expect(screen.getByRole('link', { name: /whatsapp/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /guardar avance/i })).toBeEnabled()
    })
  })
})
