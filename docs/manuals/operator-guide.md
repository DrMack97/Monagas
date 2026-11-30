# Guía del Operador

Para quien registra las lecturas de un pozo en campo, usando la app en el
teléfono o tablet (mobile-operator).

## 1. Iniciar sesión

Abre la app y entra con el correo y contraseña que te dio tu Supervisor de
Área. No hay registro por tu cuenta — tu cuenta la crea el Supervisor desde
su panel (ver Guía del Supervisor).

## 2. Pantalla principal

Al entrar ves **un solo pozo**: el que tienes asignado en este momento. No
eliges de una lista — si necesitas trabajar otro pozo, tu Supervisor de
Área te reasigna desde su panel y aparece automáticamente aquí.

Si ves "Sin pozo asignado", todavía no te han asignado ninguno — contacta a
tu Supervisor de Área.

En la tarjeta del pozo ves su nombre, estado actual, campo, zona, y cada
cuántas horas se cierra un ciclo de evaluación (por ejemplo, 24H).

**Relevo de turno:** el ciclo abierto es del **pozo**, no de quien lo empezó. Si hay más de un operador asignado al pozo
(turno diurno y nocturno), cualquiera de ellos puede registrar lecturas, anular filas y cerrar el ciclo; cada lectura queda a nombre
de quien la tomó. Un operador asignado a OTRO pozo no puede tocarlo.

Dos botones:
- **Registrar Lectura** — para cargar una medición nueva.
- **Ver Tabla de Lecturas** — el historial de lo que llevas cargado en el
  ciclo actual.

Entre la tarjeta del pozo y los botones hay un **resumen del ciclo** con los valores de tu última lectura (N° de lecturas, BPH,
BPD, A&S en %, QG), el **Desplazado total** y lo **Trasegable**. Debajo está el panel **«Última lectura»** con **Corregir** y **Anular**.

**Si te equivocas en una lectura (antes de enviar el ciclo a supervisión):**
- **Última lectura → Corregir**: la anula (queda como constancia) y te abre Registro con sus datos para capturarla bien.
- **Última lectura → Anular**: la anula con un motivo obligatorio.
- **Cualquier otra fila → Tabla de Lecturas → icono de papelera**: anula esa fila (motivo obligatorio). Las filas con la misma hora
  que otra salen marcadas «repetida». Ojo: **las lecturas siguientes NO se recalculan** (conservan su medida inicial); la app lo
  avisa y la alerta de balance de masas marca si algo queda descuadrado.
- Una lectura anulada **no se borra** (queda como constancia), pero deja de contar en el promedio, la tabla, el reporte y el Excel.
- Al guardar una lectura de una **hora que ya tiene lectura**, la app pide confirmar («Guardar de todos modos»).

## 3. Registrar una lectura

Desde "Registrar Lectura" cargas los valores medidos en ese momento:
presión de cabezal, separador, los datos de tanques, y los parámetros de gas (presión estática en psig, diferencial,
temperatura y gravedad específica). La presión de casing solo se pide en zonas que la usan (no en Norte de Monagas).
Cada tanque tiene su **Medida Final** y, debajo, **Trasegado (Bls)**: úsalo solo cuando un viaje de vacuum retiró fluido
de ese tanque desde la lectura anterior (el volumen está en el ticket del viaje). **El trasegado NO cambia el BPH/BPD de esa
hora:** estos se calculan solo por el cambio de nivel × factor del tanque (si el tanque bajó por el vacuum, esa hora sale 0).
El trasegado cuenta aparte, en el **Desplazado** y en el balance de masas (la tarjeta del tanque muestra «Desplazado de la hora
(nivel + trasegado)»). El **A&S** se muestra como porcentaje, igual que lo escribes.
**Alerta de balance de masas (no bloquea):** mientras escribes, la app comprueba que Desplazamiento − Trasegado − Existente = 0
en cada tanque. Si no cuadra, resalta en **amarillo** (desviación menor) o **rojo** (discrepancia crítica) la Medida Final y el
Trasegado del tanque y te dice qué revisar (la alerta no bloquea el guardado, pero hay que revisarla). Un decimal omitido suele caer en rojo. Detalle
completo: docs/manuals/alerta-balance-masas.md.
El **caudal de gas (Qg)** sale en **MMSCFD** y se calcula con la **Placa de orificio** y el **Meter Run** del pozo, que
fija el Supervisor de Campo y tú ves de solo lectura: si faltan, la app te avisa y no calcula Qg (avisa a tu Supervisor de Campo).
El **Reductor (pulg)** (la medida de la tubería) lo fija el Supervisor de Campo en el
pozo: tú solo lo ves, sin poder cambiarlo, y se guarda con cada lectura. Si ves
"-", el pozo todavía no lo tiene: avisa a tu Supervisor de Campo.
Guarda con el botón correspondiente — la lectura queda agregada al ciclo
de evaluación que está actualmente EN_CURSO para tu pozo.

**No necesitas señal para esto.** Ver sección 6 (Modo sin conexión).

## 4. Ver la tabla de lecturas

Muestra, en orden, todas las lecturas que llevas cargadas en el ciclo
actual: la hora (redondeada a la hora entera más cercana: 8:52 → 09:00, 9:07 → 09:00; la fecha aparece una sola
vez por día), los netos en barriles (solo en zonas que los muestran, no en Norte de Monagas), el caudal de gas
en MMSCFD, y si alguna lectura
disparó una alerta (por ejemplo, un valor fuera del límite configurado por
el Supervisor para ese pozo). Desde aquí puedes pasar a "Ver Reporte".

## 5. Cerrar el ciclo (Reporte)

Cuando termina el ciclo (por ejemplo, cada 24 horas), entras a la pantalla
de Reporte para:

1. Revisar el promedio de netos calculado a partir de tus lecturas.
2. Completar los datos de cierre del formato oficial de PDVSA — División
   Punta de Mata: Supervisor PDVSA, cuadrilla diurna/nocturna, tipo de
   fluido retornado (API, H2S), resumen de tanques (existencia,
   trasegable, total trasegado), nivel de cellar, viajes de vacuum, y
   notas. Todos estos campos los llena el Operador al cerrar — no el
   Supervisor.
3. Enviar. La evaluación pasa a **Pendiente Supervisor** — a partir de
   ahí ya no puedes editarla; el Supervisor de tu zona (o el Gerente) la
   revisa y la aprueba o la rechaza.
4. Si tu Supervisor **rechaza** la evaluación, vuelve a tu pantalla
   principal como EN_CURSO — puedes corregir y volver a cerrarla.

Si todavía no se completan las horas del ciclo, en lugar de "Enviar a Supervisor" aparece **Guardar avance**: guarda el
cálculo preliminar y tus datos del reporte en el sistema (en la base de datos, **no es un archivo en el teléfono**). La
evaluación sigue en curso y no se envía al Supervisor. Si no hay señal, se envía sola al volver la red. Para tener un
archivo en el teléfono usa el botón **Excel** (genera un .xlsx y abre el menú de compartir para elegir dónde guardarlo).

**Excel — dos formatos independientes** (cada uno es su propio archivo; en el teléfono se abre el menú de compartir para guardarlo):
- **Excel · Evaluación diaria:** solo la prueba de hoy, desde la hora en que empezó. Su **desplazado es exclusivo de ese lapso**: arranca en 0
  en la primera lectura y no arrastra nada de otras pruebas. Trae además una hoja "Reporte" con el reporte estándar del día.
- **Excel · Histórico del equipo:** todo lo acumulado del equipo de testing en el pozo desde el inicio de sus operaciones, de todas las evaluaciones,
  con el **desplazado total** acumulado (el "desplazado inicial" que carga el Supervisor en el pozo, más lo registrado por la app a partir de la fecha
  en que se cargó) y una hoja "Resumen por evaluación". Necesita leer todas las evaluaciones del pozo: sin señal solo incluye lo que el teléfono ya tenga.
Ninguno exporta las alertas operativas. Columnas en el orden de la planilla de campo (hora, presiones, gas, tanques, BPH, BPD, total desplazado,
existencia neta, trasegado, viajes, BSW).

Desde la misma pantalla puedes generar el texto para compartir el reporte
por WhatsApp, con el mismo formato que se usa en el reporte impreso. Bph, Bpd y BSW del texto son los de tu **última lectura** (la hora más reciente), no el promedio del ciclo.

## 6. Modo sin conexión

Si te quedas sin señal en el pozo, **puedes seguir registrando lecturas
con normalidad** — no hay ningún interruptor que activar, siempre está
así. La app guarda todo en el teléfono y lo envía solo, automáticamente,
en cuanto el teléfono recupera señal (wifi o datos). No hace falta que
hagas nada distinto ni que reintentes manualmente.

Dos excepciones a tener en cuenta:
- **La primera vez que abres un pozo nuevo en ese teléfono**, si no hay
  señal todavía no puede cargarlo (nunca lo vio antes) — verás un mensaje
  claro pidiéndote señal al menos una vez. Después de esa primera vez, ya
  funciona sin conexión con normalidad.
- **Iniciar un ciclo nuevo** (la primera lectura después de que el
  ciclo anterior se cerró) necesita un toque de señal para "reservar" el
  ciclo y evitar que dos operadores del mismo pozo, en dos dispositivos
  distintos, arranquen dos ciclos duplicados por accidente. Si no hay
  señal en ese momento exacto, verás un aviso pidiéndote conexión — una
  vez que el ciclo ya está abierto, el resto de las lecturas de ese ciclo
  sí se guardan sin problema aunque pierdas la señal de nuevo.

## 7. Ajustes

Desde el ícono de engranaje en la pantalla principal:

- **Tu correo y tu rol** — de solo lectura, informativo.
- **Notificaciones push** — te avisan apenas tu Supervisor aprueba o rechaza
  una evaluación, sin tener que estar revisando la app. Quedan activadas por
  defecto: la primera vez que abres la app, Android te pide permiso — acéptalo.
  Puedes apagarlas con este interruptor. Si dijiste que no al permiso, Android
  las bloquea: actívalas en Ajustes del teléfono → Aplicaciones → Monagas
  Operator → Notificaciones. Solo funcionan en la app instalada, no en el
  navegador. Si cierras sesión, el teléfono deja de recibir tus avisos.
- **Guardado offline** — siempre activo, no es algo que enciendas o
  apagues (ver sección 6).
- **Cerrar sesión.**

## Problemas frecuentes

| Lo que ves | Qué significa |
|---|---|
| "Sin pozo asignado" | Tu Supervisor de Área todavía no te asignó ninguno. |
| "Cargando pozo..." sin avanzar, sin señal | Es la primera vez que este teléfono abre ese pozo — necesitas señal una vez. |
| "Sin conexión — necesitas señal al menos una vez para iniciar un ciclo nuevo" | Estás arrancando un ciclo nuevo sin señal — espera a tener conexión, aunque sea un momento. |
| "guardada localmente — se enviará cuando vuelva la conexión" | Todo bien — es el comportamiento normal sin señal, no es un error. |
