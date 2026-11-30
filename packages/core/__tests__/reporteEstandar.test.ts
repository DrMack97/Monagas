// Reporte operacional estándar (Informe Técnico Willytank, 04/11/2026, sección 2).
// Caso de oro: el ejemplo del propio informe (SBC-61 L, 04/11/2026 08:00) debe salir línea por línea.

import { describe, it, expect } from 'vitest'
import { construirReporteEstandar, construirTextoWhatsApp, reporteAFilasExcel } from '../src/utils/reporteEstandar.js'
import type { DatosReporteEstandar } from '../src/utils/reporteEstandar.js'

function datosEjemplo(): DatosReporteEstandar {
  return {
    ahora: new Date(2026, 10, 4, 7, 57), // 07:57 → hora entera 08:00
    pozo: {
      nombre: 'SBC-61 L',
      empresa: 'DSI',
      equipo: 'Well Testing 1440',
      reductorPulgadas: '1"',
      meterRun: 3.826,
      diamOrif: 3.25,
      tanques: [
        { id: 't1', nombre: 'Tanque 1', mi: 0, ft: 2.4 },
        { id: 't2', nombre: 'Tanque 2', mi: 0, ft: 2.4 },
      ],
    },
    resultados: { proyeccion24H: 124.8, bpdPromedio: 124.8, aysBls: 27.456, qgPromedio: 9.7 },
    lecturas: [
      {
        id: 'l1',
        hora: 1,
        timestamp: new Date(2026, 10, 4, 7, 57),
        tanques: [
          { tanqueId: 't1', mi: 0, mf: 0, dif: 0, th: 1, reductor: 0, bph: 0, bpd: 0, aysBls: 0, netos: 0 },
          { tanqueId: 't2', mi: 0, mf: 48.75, dif: 48.75, th: 1, reductor: 0, bph: 5.2, bpd: 124.8, aysBls: 27.456, netos: 97.344 },
        ],
        gas: { pf: 300, hw: 43.56, tGas: 130, gg: 0.72, diam: 3.25, meterRun: 3.826, beta: 0.849, Fc: 1.4, Fb: 1, Fg: 1, Ftf: 1, qg: 9.8 },
        operativos: { pCab: 540, pSep: 300 },
        alertas: ['Presión estática excede el resorte configurado'],
      },
    ],
    reporte: {
      supervisorPDVSA: 'Nelson Fajardo',
      cuadrillaDiurno: 'Luis Idrogo',
      cuadrillaNocturno: 'Pedro Vargas',
      fechaAlineacion: new Date(2026, 9, 9),
      estadoActual: 'Pozo fluyendo a través del SWT en superficie y quema de gas en sitio.',
      asunto: 'Inicia prueba de producción a las 09:00 am por orden del representante del cliente.',
      plan: 'Evaluar comportamiento operacional de pozo con unidad WT.',
      tipoFluido: { api: 38.6 },
      resumenTanques: { existencia: 117, trasegable: 117, totalTrasegado: 2542.92 },
      nivelCellar: 70,
      viajesVacuum: 22,
      viajesVacuum24h: [{ fechaHora: new Date(2026, 10, 3, 9, 5), empresa: 'Transporte Maturín', chofer: 'Rodolfo Rivas', volumen: 120.9, destino: 'E/F Santa Bárbara' }],
    },
  }
}

// Plantilla EXACTA del reporte a PDVSA (pedido del cliente, 2026-11-23). Texto plano, viñetas "·", sin negritas.
const ESPERADO_EJEMPLO = [
  '*GERENCIA DE PRODUCCIÓN DIV PDM*',
  '*REPORTE OPERACIONES DE WT*',
  '*EMPRESA:* DSI',
  '*Equipo :* Well Testing 1440',
  '*Pozo:* SBC-61 L',
  '*Fecha:* 04/11/2026',
  '*Hora:* 08:00 Hrs',
  '',
  '*Supv.Produccion PDVSA*',
  '*Diurno:* Nelson Fajardo',
  '*Nocturno:*',
  '',
  '*Supv. Well Testing :*',
  '*Diurno:* Luis Idrogo',
  '*Nocturno:* Pedro Vargas',
  '',
  '*Fecha Inicio de Well de Testing:* 09/10/2026',
  '*Fecha de Culminación:*',
  '',
  '*Actual:* Pozo fluyendo a través del SWT en superficie y quema de gas en sitio.',
  '',
  '*ASUNTO:* Inicia prueba de producción a las 09:00 am por orden del representante del cliente.',
  '',
  '*Plan:* Evaluar comportamiento operacional de pozo con unidad WT.',
  '',
  '*Parametros:*',
  '· *P.Cab:* 540 PSI',
  '· *Red:* 1"',
  '· *P.Sep:* 300 PSI',
  '· *Bph:* *5.2 bls*',
  '· *Bpd:* *124.8 bls*',
  '· *T.Desp general:* *2,659.92 bls*',
  '',
  '*Caudal De Gas:*',
  '· *Meter Run:* 3.826"',
  '· *Placa Orificio:* 3.250"',
  '· *P. Estática:* 300 PSI',
  '· *Dif:* 43.56 inH2O',
  '· *GE:* 0.72',
  '· *QG:* *9.80 MMSCFD*',
  '· *API:* 38.6°',
  '· *BSW:* 22 %H2o',
  '',
  '*Tanques:*',
  '· *Tanque #1:* *0 Bls*',
  '· *Tanque #2:* *117 Bls*',
  '· *T.Existente:* *117 Bls*',
  '· *T.Trasegable:* *117 Bls*',
  '· *T/Trasegado:* *2,542.92 Bls*',
  '',
  '· *Nivel de celler:* 70%',
  '· *Total de Viajes Vacuum:* *22*',
  '· *Viaje de Vacuum en 24 horas:* 01',
  '',
  '*1er. Viaje:*',
  '· *Fecha:* 03/11/2026',
  '· *Hora:* 09:05 Hrs',
  '· *Empresa:* Transporte Maturín',
  '· *Chófer:* Rodolfo Rivas',
  '· *BLS:* 120.9 bls',
  '· *Destino:* E/F Santa Bárbara',
  '',
  '*2do. Viaje:*',
  '· *Fecha:*',
  '· *Hora:*',
  '· *Empresa:*',
  '· *Chófer:*',
  '· *BLS:*',
  '· *Destino:*',
  '',
  '*3er. Viaje:*',
  '· *Fecha:*',
  '· *Hora:*',
  '· *Empresa:*',
  '· *Chófer:*',
  '· *BLS:*',
  '· *Destino:*',
].join('\n')

describe('texto de WhatsApp — plantilla exacta de PDVSA (ejemplo del Informe Técnico)', () => {
  it('sale línea por línea igual a la plantilla, con los 3 bloques de viaje', () => {
    expect(construirTextoWhatsApp(datosEjemplo())).toBe(ESPERADO_EJEMPLO)
  })

  it('NO incluye las alertas operativas', () => {
    expect(construirTextoWhatsApp(datosEjemplo())).not.toMatch(/alerta|excede el resorte/i)
  })

  it('negritas bien formadas: cada línea abre y cierra sus asteriscos, sin espacios pegados por dentro', () => {
    for (const linea of construirTextoWhatsApp(datosEjemplo()).split('\n')) {
      const marcas = linea.match(/\*/g)?.length ?? 0
      expect(marcas % 2).toBe(0) // WhatsApp ignora una negrita sin cerrar
      // cada tramo en negrita no puede quedar vacío ni empezar/terminar en espacio (WhatsApp no lo interpretaría como negrita)
      for (const tramo of linea.matchAll(/\*([^*]*)\*/g)) {
        expect(tramo[1].length).toBeGreaterThan(0)
        expect(tramo[1]).toBe(tramo[1].trim())
      }
    }
  })

  it('títulos y etiquetas en negrita; lo que escribe el operador y los datos no clave, sin negrita', () => {
    const lineas = construirTextoWhatsApp(datosEjemplo()).split('\n')
    expect(lineas[0]).toBe('*GERENCIA DE PRODUCCIÓN DIV PDM*')
    expect(lineas).toContain('*Diurno:* Nelson Fajardo') // nombre escrito por el operador: sin negrita
    expect(lineas).toContain('· *P.Cab:* 540 PSI') // dato no clave: solo la etiqueta
    expect(lineas).toContain('· *QG:* *9.80 MMSCFD*') // valor clave: etiqueta y valor
  })

  it('un asterisco escrito por el operador no rompe el formato (se elimina)', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, asunto: 'Prueba *urgente* del pozo' }
    expect(construirTextoWhatsApp(d)).toContain('*ASUNTO:* Prueba urgente del pozo')
  })

  it('los bloques siguen separados por una línea en blanco (espaciado entre secciones)', () => {
    const t = construirTextoWhatsApp(datosEjemplo())
    for (const titulo of ['*Supv.Produccion PDVSA*', '*Parametros:*', '*Caudal De Gas:*', '*Tanques:*', '*1er. Viaje:*']) {
      expect(t).toContain('\n\n' + titulo + '\n')
    }
    expect(t).not.toMatch(/\n\n\n/) // nunca dos líneas en blanco seguidas
  })

  it('las etiquetas conservan la ortografía de la plantilla (espacios y mayúsculas incluidos)', () => {
    const lineas = construirTextoWhatsApp(datosEjemplo()).split('\n')
    for (const l of ['*Equipo :* Well Testing 1440', '*Supv.Produccion PDVSA*', '*Supv. Well Testing :*', '*Parametros:*', '*Caudal De Gas:*', '*Tanques:*']) {
      expect(lineas).toContain(l)
    }
  })
})

describe('texto de WhatsApp — Bph, Bpd y BSW son los de la ÚLTIMA lectura (no el promedio)', () => {
  /** Dos lecturas con caudales distintos; el promedio de la evaluación no coincide con ninguna. */
  function conDosLecturas() {
    const d = datosEjemplo()
    const l1 = d.lecturas[0]
    const t2 = (bph: number, ays: number, netos: number) => [
      { tanqueId: 't1', mi: 0, mf: 0, dif: 0, th: 1, reductor: 0, bph: 0, bpd: 0, aysBls: 0, netos: 0 },
      { tanqueId: 't2', mi: 0, mf: 10, dif: 10, th: 1, reductor: 0, bph, bpd: bph * 24, aysBls: ays, netos },
    ]
    d.lecturas = [
      { ...l1, id: 'a', hora: 1, tanques: t2(10, 24, 216) },
      { ...l1, id: 'b', hora: 2, tanques: t2(5, 12, 108) },
    ]
    // promedio de la evaluación (lo que antes salía en el WhatsApp)
    d.resultados = { proyeccion24H: 180, bpdPromedio: 180, aysBls: 36, qgPromedio: 9.7 }
    return d
  }

  it('Bph y Bpd salen de la última lectura (la de la hora más reciente), no del promedio', () => {
    const lineas = construirTextoWhatsApp(conDosLecturas()).split('\n')
    expect(lineas).toContain('· *Bph:* *5 bls*')
    expect(lineas).toContain('· *Bpd:* *120 bls*')
    expect(construirTextoWhatsApp(conDosLecturas())).not.toContain('7.5 bls') // 180/24 = el promedio de antes
  })

  it('BSW sale como el porcentaje de A&S de la última lectura', () => {
    // 12 ÷ (12 + 108) = 10 %
    expect(construirTextoWhatsApp(conDosLecturas()).split('\n')).toContain('· *BSW:* 10 %H2o')
  })

  it('una última lectura sin producción sale como 0 (hay dato), no en blanco', () => {
    const d = conDosLecturas()
    d.lecturas[1] = { ...d.lecturas[1], tanques: d.lecturas[1].tanques.map((t) => ({ ...t, bph: 0, bpd: 0, aysBls: 0, netos: 0, aysPct: 12 })) }
    const lineas = construirTextoWhatsApp(d).split('\n')
    expect(lineas).toContain('· *Bph:* *0 bls*')
    expect(lineas).toContain('· *Bpd:* *0 bls*')
    expect(lineas).toContain('· *BSW:* 12 %H2o') // sin bruto no se pondera: el % que digitó el Operador
  })

  it('el Excel del reporte estándar sigue con los promedios de la evaluación', () => {
    const filas = JSON.stringify(construirReporteEstandar(conDosLecturas()))
    expect(filas).toContain('180')
  })
})

describe('texto de WhatsApp — el espaciado entre Actual / ASUNTO / Plan', () => {
  it('lleva una línea en blanco entre las tres', () => {
    const lineas = construirTextoWhatsApp(datosEjemplo()).split('\n')
    const i = lineas.findIndex((l) => l.startsWith('*Actual:*'))
    expect(lineas[i + 1]).toBe('')
    expect(lineas[i + 2].startsWith('*ASUNTO:*')).toBe(true)
    expect(lineas[i + 3]).toBe('')
    expect(lineas[i + 4].startsWith('*Plan:*')).toBe(true)
  })
})

describe('texto de WhatsApp — si la información no existe, la etiqueta queda en blanco', () => {
  const vacio = () => {
    const d = datosEjemplo()
    d.lecturas = []
    d.reporte = {}
    d.pozo = { ...d.pozo, empresa: undefined, equipo: undefined, reductorPulgadas: undefined, meterRun: undefined, diamOrif: undefined }
    d.resultados = { proyeccion24H: 0, bpdPromedio: 0, aysBls: 0, qgPromedio: 0 }
    return d
  }

  it('*sin datos:* etiquetas sin valor, sin unidad, sin "—" y sin ceros inventados', () => {
    const t = construirTextoWhatsApp(vacio())
    const lineas = t.split('\n')
    for (const l of [
      '*EMPRESA:*', '*Equipo :*', '*Diurno:*', '*Nocturno:*', '*Fecha Inicio de Well de Testing:*', '*Fecha de Culminación:*', '*Actual:*', '*ASUNTO:*', '*Plan:*',
      '· *P.Cab:*', '· *Red:*', '· *P.Sep:*', '· *Bph:*', '· *Bpd:*', '· *T.Desp general:*', '· *Meter Run:*', '· *Placa Orificio:*', '· *P. Estática:*', '· *Dif:*',
      '· *GE:*', '· *QG:*', '· *API:*', '· *BSW:*', '· *Tanque #1:*', '· *Tanque #2:*', '· *T.Existente:*', '· *T.Trasegable:*', '· *T/Trasegado:*',
      '· *Nivel de celler:*', '· *Total de Viajes Vacuum:*', '· *Viaje de Vacuum en 24 horas:*',
    ]) expect(lineas).toContain(l)
    expect(t).not.toContain('—')
    expect(t).not.toMatch(/PSI|bls|Bls|MMSCFD|inH2O|%H2o|°/) // ninguna unidad suelta
  })

  it('siguen saliendo el pozo, la fecha y la hora del reporte', () => {
    const lineas = construirTextoWhatsApp(vacio()).split('\n')
    expect(lineas).toContain('*Pozo:* SBC-61 L')
    expect(lineas).toContain('*Fecha:* 04/11/2026')
    expect(lineas).toContain('*Hora:* 08:00 Hrs')
  })

  it('sin Bpd no se inventa un BSW de 0', () => {
    expect(construirTextoWhatsApp(vacio()).split('\n')).toContain('· *BSW:*')
  })

  it('un viaje con datos parciales deja en blanco lo que falta', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, viajesVacuum24h: [{ fechaHora: new Date(2026, 10, 3, 9, 5), chofer: 'Rodolfo Rivas', volumen: 0, destino: '' }] }
    const lineas = construirTextoWhatsApp(d).split('\n')
    const i = lineas.indexOf('*1er. Viaje:*')
    expect(lineas.slice(i + 1, i + 7)).toEqual(['· *Fecha:* 03/11/2026', '· *Hora:* 09:05 Hrs', '· *Empresa:*', '· *Chófer:* Rodolfo Rivas', '· *BLS:*', '· *Destino:*'])
  })
})

describe('texto de WhatsApp — variantes', () => {
  it('*más de tres viajes:* los bloques siguen (4to., 5to., ...)', () => {
    const d = datosEjemplo()
    d.reporte = {
      ...d.reporte,
      viajesVacuum24h: [1, 2, 3, 4].map((n) => ({ fechaHora: new Date(2026, 10, 3, 8 + n, 0), empresa: `E${n}`, chofer: `C${n}`, volumen: 10 * n, destino: `D${n}` })),
    }
    const t = construirTextoWhatsApp(d)
    expect(t).toContain('· *Viaje de Vacuum en 24 horas:* 04')
    expect(t).toContain('*4to. Viaje:*')
    expect(t).toContain('· *Empresa:* E4')
    expect(t).toContain('· *BLS:* 40 bls')
    expect(t).toContain('*3er. Viaje:*\n· *Fecha:* 03/11/2026\n· *Hora:* 11:00 Hrs\n· *Empresa:* E3')
  })

  it('fecha de culminación cargada sale en su línea (sin "En progreso")', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, fechaCulminacion: new Date(2026, 10, 6) }
    const t = construirTextoWhatsApp(d)
    expect(t).toContain('*Fecha de Culminación:* 06/11/2026')
    expect(t).not.toContain('En progreso')
  })

  it('sin fecha de alineación usa la fecha de inicio de respaldo', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, fechaAlineacion: undefined }
    d.fechaInicioFallback = new Date(2026, 10, 1)
    expect(construirTextoWhatsApp(d)).toContain('*Fecha Inicio de Well de Testing:* 01/11/2026')
  })

  it('existencia total = suma de tanques si no se digitó el resumen; trasegable y acumulado quedan en blanco', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, resumenTanques: undefined }
    const lineas = construirTextoWhatsApp(d).split('\n')
    expect(lineas).toContain('· *T.Existente:* *117 Bls*')
    expect(lineas).toContain('· *T.Trasegable:*')
    expect(lineas).toContain('· *T/Trasegado:*')
    expect(lineas).toContain('· *T.Desp general:*') // sin trasegado acumulado no se puede sumar
  })

  it('con solo el acumulado, la existencia sale de los tanques y el despachado se suma', () => {
    const d = datosEjemplo()
    d.reporte = { ...d.reporte, resumenTanques: { totalTrasegado: 2542.92 } }
    const lineas = construirTextoWhatsApp(d).split('\n')
    expect(lineas).toContain('· *T.Existente:* *117 Bls*')
    expect(lineas).toContain('· *T/Trasegado:* *2,542.92 Bls*')
    expect(lineas).toContain('· *T.Desp general:* *2,659.92 bls*')
  })

  it('*pozo con tres tanques:* salen los tres', () => {
    const d = datosEjemplo()
    d.pozo = { ...d.pozo, tanques: [...(d.pozo.tanques ?? []), { id: 't3', nombre: 'Tanque 3', mi: 0, ft: 2.4 }] }
    const lineas = construirTextoWhatsApp(d).split('\n')
    expect(lineas).toContain('· *Tanque #3:*')
  })

  it('un pozo sin lista de tanques NO rompe el texto (rompía el botón de Excel)', () => {
    const d = datosEjemplo()
    ;(d.pozo as any).tanques = undefined
    expect(() => construirTextoWhatsApp(d)).not.toThrow()
  })
})

describe('reporte estándar (Excel) — los viajes llevan la empresa', () => {
  it('la línea de cada viaje incluye Empresa', () => {
    const filas = reporteAFilasExcel(construirReporteEstandar(datosEjemplo()))
    expect(filas.some((f) => String(f[1]).includes('| Empresa: Transporte Maturín | Chófer: Rodolfo Rivas'))).toBe(true)
  })
})

describe('reporteAFilasExcel — hoja del Excel', () => {
  it('cada par etiqueta/valor es una fila y los viajes quedan como detalle', () => {
    const filas = reporteAFilasExcel(construirReporteEstandar(datosEjemplo()))
    expect(filas[0]).toEqual(['GERENCIA DE PRODUCCIÓN DIV PDM'])
    expect(filas).toContainEqual(['Caudal de Gas (Qg)', '9.80 MMSCFD'])
    expect(filas).toContainEqual(['Total Despachado General', '2,659.92 Bls'])
    expect(filas.some((f) => String(f[1]).startsWith('1er Viaje: [03/11/2026 - 09:05 Hrs]'))).toBe(true)
    expect(JSON.stringify(filas)).not.toMatch(/alerta/i)
  })
})
