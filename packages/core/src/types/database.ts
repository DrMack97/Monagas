// packages/core/src/types/database.ts
//
// Tipos alineados al TRD v3 — Well Testing MVP
// Norte de Monagas / Faja del Orinoco

export type Rol = 'OPERADOR' | 'SUP_CAMPO' | 'SUP_AREA' | 'GERENTE' | 'ROOT'
export type Zona = 'FAJA' | 'MONAGAS' | 'TODOS'

export type EstadoEvaluacion =
  | 'EN_CURSO'
  | 'CERRADA'
  | 'PENDIENTE_SUPERVISOR'
  | 'APROBADA_SUPERVISOR'
  | 'OFICIAL'

export interface ITank {
  id: string
  nombre: string
  mi: number   // Medida Inicial (pulg)
  ft: number   // Factor Tanque — kk individual por tanque (BBL/pulg)
}

/**
 * Información legal/regulatoria del pozo — deliberadamente separada
 * de las características técnicas (ITank, límites, meterRun, etc.).
 * No se mezclan porque tienen ciclos de vida y dueños distintos:
 * lo técnico lo edita SUP_CAMPO/SUP_AREA en operación diaria; lo
 * legal normalmente lo captura una sola vez el SUP_AREA/GERENTE al
 * dar de alta el pozo, y cambia con mucha menor frecuencia.
 */
export interface IPozoLegal {
  concesionario: string        // Titular legal de los derechos de explotación (puede diferir de la empresa contratista que ejecuta el servicio)
  numeroConcesion?: string
  fechaOtorgamiento?: Date
  fechaVencimiento?: Date
  rifOperador?: string         // RIF de la empresa operadora/concesionaria
  coordenadas?: {
    lat: number
    lng: number
  }
}

export interface IPozo {
  id: string
  nombre: string
  campo: string
  zona: Zona
  ft: string          // Factor default para nuevos tanques
  limResorte: number  // psi
  limGamma: number    // inH₂O
  meterRun?: number   // pulg — Meter Run D
  diamOrif?: number   // pulg — Diámetro Placa d
  /**
   * Medida de la tubería (reductor) en pulgadas, texto libre (ej. "1/2\""). La fija
   * quien crea el pozo y la edita el Supervisor de Campo; es permanente en el pozo.
   * El Operador no la escribe: RegistroPage la muestra de solo lectura y la copia a
   * ILecturaOp.reductorPulgadas. No participa en ningún cálculo de barriles.
   */
  reductorPulgadas?: string
  /**
   * Desplazado total (Bls) que el equipo de testing ya había acumulado en este pozo ANTES de que la app lo registrara.
   * Lo carga el Supervisor una vez. El Excel "Data Histórica del Equipo" parte de este valor y le suma lo que la app
   * registre a partir de `desplazadoInicialDesde` (para no contar dos veces lo que la app ya tuviera).
   */
  desplazadoInicial?: number
  /** Fecha desde la que cuenta la app; se fija sola al guardar un `desplazadoInicial` nuevo. */
  desplazadoInicialDesde?: Date
  empresa?: string    // Empresa contratista que ejecuta el servicio (encabezado de reporte)
  equipo?: string     // Identificador del equipo de medición (ej. "WT-DSI-01") — encabezado del reporte PDVSA, dato estable del pozo igual que `empresa`
  legal?: IPozoLegal  // Información legal — ver IPozoLegal. Opcional: pozos existentes no lo tienen todavía.
  horasEval: number
  estado: EstadoEvaluacion
  /**
   * Puntero a la evaluación EN_CURSO activa de este pozo, o null si
   * ninguna está abierta ahora mismo (recién creado, o justo después
   * de un cierre FINAL_24H). Es el candado que usa useEvaluacionActual.ts
   * (mobile-operator) para resolver el evalId de forma atómica vía
   * runTransaction — sin esto, dos pestañas/dispositivos del mismo
   * Operador viendo el pozo vacío a la vez podían crear dos
   * evaluaciones EN_CURSO duplicadas para el mismo pozo.
   * Ciclo de vida (mantenido por Cloud Functions con Admin SDK,
   * salvo la creación inicial que hace el propio Operador):
   *   - null → id: cuando el Operador abre el pozo sin ciclo activo
   *     (useEvaluacionActual.ts, transacción cliente).
   *   - id → null: cuando esa evaluación pasa a PENDIENTE_SUPERVISOR
   *     (onEvalSubmit.ts) — libera el candado para el próximo ciclo.
   *   - null → id (mismo id de antes): cuando el Supervisor rechaza y
   *     la evaluación vuelve a EN_CURSO (onReject.ts) — reabre el
   *     mismo documento en vez de dejar que se cree uno nuevo.
   */
  evalEnCursoId?: string | null
  asignados: string[] // UIDs de operadores
  creadoPor: string
  tanques: ITank[]
}

export interface IConfigEval {
  apiXp: number
  aysPct: number
  diam?: number
  gg?: number
  tGas?: number
  meterRun?: number
}

export interface IResultadosEval {
  bpdPromedio: number
  netosPromedio: number
  qgPromedio: number
  aysBls: number
  horasTotales: number
  proyeccion24H: number
  /**
   * FINAL_24H — horasEvaluadas >= horasEval del pozo, cierra la
   * evaluación (estado → CERRADA).
   * PRELIMINAR_FORZADO — calculado bajo demanda antes de completar
   * el ciclo (botón "Calcular Promedio" en ReportePage); no cierra
   * la evaluación, solo guarda un snapshot de resultados.
   */
  tipoCalculo: 'FINAL_24H' | 'PRELIMINAR_FORZADO'
  calculadoEn: Date
  /** Si un supervisor corrigió lecturas y recalculó los promedios: cuándo y quién (uid). */
  recalculadoEn?: Date
  recalculadoPor?: string
}

export interface IAprobacion {
  rol: Rol
  uid: string
  accion: 'APROBAR' | 'RECHAZAR'
  timestamp: Date
  comentario?: string
}

/**
 * Campos administrativos/de cierre del formato "REPORTE DE
 * OPERACIONES DE WELL TESTING" (Gerencia de Producción, División
 * Punta de Mata) que no tienen equivalente en el resto del esquema.
 * Se llenan UNA SOLA VEZ por evaluación, no por lectura horaria — el
 * Operador los captura al cerrar el ciclo en ReportePage.tsx, igual
 * que ya hace con `resultados`.
 *
 * BSW% NO está acá — es el mismo concepto que `aysPct` (Agua y
 * Sedimentos) que ya existe por tanque en cada lectura, solo con otro
 * nombre. No se duplica.
 */
/** Un viaje de camión vacuum — línea del bloque "Control de Vacuum y Disposición" del reporte estándar. */
export interface IViajeVacuum {
  fechaHora: Date
  /** Empresa del camión vacuum (campo "Empresa" de cada viaje en el reporte de WhatsApp). Opcional: los viajes anteriores no la tienen. */
  empresa?: string
  chofer: string
  volumen: number   // Bls
  destino: string   // ej. "E/F Santa Bárbara"
}

export interface IReporteOperativo {
  /** Supervisor de Producción PDVSA del turno DIURNO (nombre histórico del campo, antes único). */
  supervisorPDVSA?: string
  /** Supervisor de Producción PDVSA del turno nocturno. */
  supervisorPDVSANocturno?: string
  /** Supervisor de Área (aparece en el Excel de Evaluación diaria). Se autocompleta con el del reporte anterior. */
  supervisorArea?: string
  /** Supervisores de Well Testing (DSI): turno diurno / nocturno. */
  cuadrillaDiurno?: string
  cuadrillaNocturno?: string
  /** Fecha de culminación del Well Testing; sin valor el reporte dice "En progreso". */
  fechaCulminacion?: Date
  /** Asunto y Plan del reporte estándar (texto libre). */
  asunto?: string
  plan?: string
  /** Viajes de vacuum de las últimas 24 h; el "Total trasegado (24 Hrs)" se suma de aquí. */
  viajesVacuum24h?: IViajeVacuum[]
  fechaAlineacion?: Date // Cuándo se alineó el pozo al skid de well testing — distinta de fechaInicio (cuándo arrancó ESTE ciclo de medición)
  estadoActual?: string  // Texto libre, ej. "Pozo alineado a través del SWT DSI con retorno de fluidos a tanques y quema de gas en sitio"
  notas?: string
  tipoFluido?: {
    api: number   // Gravedad API (°)
    h2s?: string  // Presencia/medición de H2S — texto libre (ppm, "Negativo", etc.), no siempre se mide con un número
  }
  /**
   * Cada campo es opcional: solo se guarda el que realmente hay. Antes, con un solo campo rellenado, los otros dos se
   * guardaban como 0 y el reporte mostraba un "0" inventado en lugar de "—".
   */
  resumenTanques?: {
    existencia?: number     // Existencia total en tanques (Bls) al momento del reporte
    trasegable?: number     // Volumen trasegable (Bls); previsión de fluidos incarreables (precargado igual a la existencia)
    totalTrasegado?: number // Total trasegado acumulado (Bls)
  }
  /**
   * Punto de partida de los acumulados de ESTE ciclo: lo acumulado antes de que empezara (acumulado digitado menos lo
   * de este ciclo en el momento de guardar). Permite recalcular "base + este ciclo" al reabrir el reporte sin contar dos
   * veces lo del ciclo. Lo escribe la pantalla Reporte.
   */
  acumuladosBase?: {
    totalTrasegado?: number // Bls
    viajes?: number
  }
  nivelCellar?: number  // %
  viajesVacuum?: number // Cantidad de viajes de camión vacuum
}

export interface IEvaluacion {
  id: string
  pozoId: string
  operadorId: string
  estado: EstadoEvaluacion
  fechaInicio: Date
  fechaCierre?: Date
  horasEvaluadas: number
  zona: Zona
  config: IConfigEval
  resultados?: IResultadosEval
  aprobaciones?: IAprobacion[]
  reporteOperativo?: IReporteOperativo
  creadoEn: Date
}

export interface ILecturaTanque {
  tanqueId: string
  mi: number
  mf: number
  dif: number
  th: number
  reductor: number
  /** Bls retirados por vacuum en este intervalo; solo se guarda si fue mayor que 0 (ver calcTanque). */
  trasegado?: number
  /** AyS (%) con que se calculó la lectura. Las lecturas anteriores a la 1.0.9 no lo guardaron (se deduce de aysBls/bpd). */
  aysPct?: number
  /**
   * Caudal de ESTE intervalo por NIVEL del tanque (Bls/h y Bls/día), sin sumar el trasegado: es lo que el Operador ve y lo que
   * se promedia y se reporta como BPH/BPD (corrección del 2026-11-30: el vacuum no debe alterar el BPD de su hora).
   */
  bph: number
  bpd: number
  aysBls: number
  netos: number
  /**
   * Bls desplazados en el intervalo = cambio de nivel × factor + trasegado − reductor (≥ 0). A diferencia de bph/bpd SÍ suma lo
   * que se llevó el vacuum: alimenta el Desplazado y el balance de masas. Las lecturas anteriores a la 1.0.12 no lo guardaron
   * (su `bph` ya incluía el trasegado: ver desplazadoDeLectura).
   */
  desplazado?: number
}

export interface ILecturaGas {
  pf: number
  hw: number
  tGas: number
  gg: number
  diam: number
  meterRun: number
  beta: number
  Fc: number
  Fb: number
  Fg: number
  Ftf: number
  /**
   * Fpv, Y, Cd y Z son opcionales: las lecturas guardadas antes del motor completo de Qg
   * (ronda de ajustes del Informe Técnico, nov-2026) no los tienen.
   */
  Fpv?: number   // supercompresibilidad 1/√Z
  Y?: number     // factor de expansión
  Cd?: number    // coeficiente de descarga (Reader-Harris/Gallagher)
  Z?: number     // compresibilidad del gas a condiciones de flujo
  /**
   * Caudal de gas en MMSCFD (millones de pies cúbicos estándar por día).
   * Las lecturas anteriores a ese cambio guardaron un caudal horario en Mscf/h (con otra
   * fórmula y en presión manométrica): no son comparables con las nuevas.
   */
  qg: number
}

export interface ILecturaOp {
  pCab: number
  pSep: number
  /**
   * Presión de casing — campo "P.Csg" del reporte PDVSA. Opcional
   * porque las lecturas ya guardadas antes de este campo no lo
   * tienen (no aplica retroactivamente, y no siempre se mide).
   */
  pCsg?: number
  /**
   * Tamaño del estrangulador/reductor en el cabezal — campo "Red."
   * del reporte PDVSA (ej. "1/2""). Es un STRING, no un número: se
   * expresa como fracción de pulgada, no como cantidad continua.
   * Es una copia de IPozo.reductorPulgadas al momento de guardar la
   * lectura (el Operador ya no lo escribe). Lecturas anteriores a este
   * cambio pueden traer el valor que el Operador tecleó a mano.
   *
   * OJO — no confundir con ILecturaTanque.reductor: ese es un valor
   * en Bls usado en calcTanque() para corregir el cálculo de volumen
   * por tanque, un concepto completamente distinto que solo comparte
   * el nombre en español. Este (reductorPulgadas) es puramente
   * descriptivo para el reporte, no participa en ningún cálculo.
   */
  reductorPulgadas?: string
}

/**
 * Una corrección hecha por un Supervisor sobre una lectura: guarda lo que había ANTES, quién y cuándo. La lectura se
 * sobrescribe con el valor corregido; este registro conserva el original (nunca se pierde un dato medido).
 */
export interface ICorreccionLectura {
  en: Date
  /** uid de quien corrigió. */
  por: string
  antes: {
    tanques: ILecturaTanque[]
    pCab: number
    pSep: number
  }
}

export interface ILectura {
  id: string
  hora: number
  timestamp: Date
  tanques: ILecturaTanque[]
  gas?: ILecturaGas
  operativos: ILecturaOp
  alertas?: string[]
  syncLocal?: boolean
  /** uid del Operador que tomó la lectura (el ciclo es del pozo: puede haber más de un operador, p. ej. relevo de turno). */
  operadorId?: string
  /**
   * Anulada por el Operador mientras la evaluación seguía EN_CURSO. Una lectura anulada NO se borra (queda como
   * constancia con sus valores originales) pero no cuenta en ningún cálculo, tabla, reporte ni Excel.
   */
  anulada?: boolean
  anuladaEn?: Date
  /** uid del Operador que la anuló. */
  anuladaPor?: string
  /** Motivo escrito por el Operador (obligatorio al anular). */
  anuladaMotivo?: string
  /** Si esta lectura se capturó para CORREGIR otra (anulada), el id de esa otra. */
  corrigeA?: string
  /** Correcciones del Supervisor, de la más antigua a la más reciente. */
  correcciones?: ICorreccionLectura[]
}

export interface IUsuario {
  uid: string
  nombre: string
  email: string
  rol: Rol
  zona: Zona
  /**
   * Un único pozo asignado — aplica a OPERADOR y SUP_CAMPO.
   * Solo pueden leer información de ESTE pozo hasta ser reasignados.
   * SUP_AREA y GERENTE no usan este campo: su acceso se rige por `zona`.
   * Reasignar este valor es exclusivo de SUP_AREA/GERENTE — ver
   * firebase/functions/src/auth/reassignPozo.ts
   */
  pozoAsignado: string | null
  activo: boolean
  creadoEn: Date
  ultimoAcceso?: Date
  /**
   * Token de FCM para notificaciones push — lo escribe el propio
   * usuario desde su dispositivo (ver firestore.rules: excepción
   * puntual a la escritura restringida a ROOT en /usuarios, solo
   * para este campo). notifyOperator.ts lo lee para notificar
   * aprobación/rechazo de evaluaciones.
   */
  fcmToken?: string
}

export interface ILog {
  tipo: 'OVERRIDE_ALERTA' | 'SYNC_CONFLICT' | 'APROBACION' | 'ERROR'
  uid: string
  recurso: string
  detalle: Record<string, unknown>
  timestamp: Date
}