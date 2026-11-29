# Alta de usuarios con verificación: cómo funciona (correo hoy, correo + SMS como ampliación)

Fecha: 2026-11-29 · Requisito 4 del informe técnico 1.0.10 («activar Crear Usuarios… con verificación de identidad con
confirmación y activación por correo electrónico o SMS»).

## 1. Qué está implementado: correo para que la persona defina su propia contraseña

**Idea:** el Supervisor ya no inventa ni comunica contraseñas. La cuenta se crea «cerrada» y la persona la abre desde su
correo, definiendo ella misma su clave. Así se verifica que controla esa dirección y nadie más conoce su contraseña.

**Flujo paso a paso**

1. El Supervisor de Área o el Gerente abre **Personal → + Nuevo Personal** y escribe nombre, correo, rol (Operador o Supervisor
   de Campo) y pozo. **No hay campo de contraseña.**
2. El panel llama a la Cloud Function `crearPersonal` **sin contraseña**. La función crea la cuenta en Firebase Auth con una
   **clave aleatoria de 24+ caracteres que nadie ve ni se guarda** (solo vive dentro de Firebase Auth), escribe el perfil en
   `/usuarios/{uid}` (lo que dispara `assignRole`, que asigna rol, zona y pozo en el token) y añade a la persona al pozo.
   (`firebase/functions/src/auth/claveTemporal.ts`)
3. Con la cuenta ya creada, el panel envía el **correo de Firebase** a esa dirección (`sendPasswordResetEmail`, en español). El
   Supervisor ve «Se envió un correo a X para que defina su contraseña. Hasta que lo haga no podrá iniciar sesión».
4. La persona abre el correo, pulsa el enlace y **define su contraseña**. Como el enlace solo llegó a su bandeja, queda
   demostrado que controla el correo (Firebase marca el correo como verificado al completar ese paso).
5. Desde ese momento inicia sesión con su correo y su contraseña en la app del Operador o en el panel según su rol.
6. Si el correo no llegó o caducó, el Supervisor pulsa **«Correo de acceso»** junto a esa persona en la lista de personal y se
   reenvía. Si el envío falla al crearla, la cuenta **no se vuelve a crear**: se avisa y se reenvía desde la lista.

**Por qué no puede entrar antes:** nadie conoce la clave aleatoria, así que no hay forma de iniciar sesión hasta que la persona
define la suya con el enlace del correo.

**Compatibilidad:** `crearPersonal` sigue aceptando una `password` si un cliente viejo la manda (se respeta tal cual, mínimo 6
caracteres). El panel nuevo nunca la manda.

**Ajustes sin código:** el texto, el asunto y el remitente del correo se editan en la consola de Firebase →
Authentication → Plantillas (Restablecer contraseña). El dominio del panel debe estar en «Dominios autorizados».

## 2. Producción

La pantalla y el flujo están probados en staging. **En producción todavía no se puede activar** porque las Cloud Functions de
producción (`crearPersonal`, `reassignPozo`, `setPersonalActivo`) no están desplegadas: el despliegue está bloqueado por un rol de
IAM pendiente del dueño (Fase E del runbook de producción). Cuando ese rol se conceda: desplegar Functions y panel, y revisar en
la consola de producción la plantilla del correo y los dominios autorizados.

## 3. Cómo funcionaría el proceso con correo + SMS (documentación; NO implementado)

El informe pide «correo electrónico o SMS». Hoy está el correo. Este es el proceso completo si se quisiera sumar la verificación
por SMS, de punta a punta:

**Alta con doble verificación.** El Supervisor crea a la persona indicando **correo y número de teléfono** (con código de país,
p. ej. +58…). La cuenta se crea cerrada igual que hoy (clave aleatoria que nadie conoce) y el sistema envía el **correo de
activación**. La persona abre el enlace del correo y define su contraseña: eso verifica el **correo**. En su **primer inicio de
sesión** la aplicación pide verificar el **teléfono**: Firebase envía un **SMS con un código de 6 dígitos** al número registrado y
la persona lo escribe. Solo cuando ambos pasos están completos la cuenta queda **activa** (`usuarios/{uid}.activo = true`); hasta
entonces las reglas y las apps tratan la cuenta como pendiente. En los inicios de sesión siguientes se puede volver a pedir el código
por SMS como **segundo factor** (verificación en dos pasos) o dejarlo solo para el alta, según el nivel de seguridad que se quiera.

**Qué habría que construir y activar**
1. **Firebase Authentication con Identity Platform** (actualización del servicio de autenticación) y el **plan Blaze**: el
   SMS no está en el plan gratuito. Se activa el proveedor «Teléfono» y, para el segundo factor, la autenticación multifactor
   por SMS.
2. **Costo y límites:** cada SMS tiene costo (varía por país) y Firebase aplica cuotas diarias por proyecto y límites por número;
   conviene fijar una política de región (países permitidos) para evitar fraude de SMS, y un presupuesto con alerta.
3. **Protección contra abuso:** reCAPTCHA en la web y Play Integrity / SafetyNet en Android para que nadie dispare SMS en masa.
4. **Datos:** guardar el teléfono en `/usuarios/{uid}` (nuevo campo `telefono`, validado en `crearPersonal`) y añadir un estado
   `verificacion: { correo: bool, telefono: bool }`. Cambios en `firestore.rules` y en `assignRole` para no dar acceso a una cuenta
   con alguna verificación pendiente.
5. **Apps:** la app del Operador (APK) y el panel necesitan una pantalla «Ingresa el código que te enviamos por SMS»; esto requiere
   **una versión nueva del APK** además del despliegue del panel.
6. **Pruebas:** con números de prueba de Firebase (sin enviar SMS reales) y luego con números reales de la cuadrilla; en campo con
   poca señal el SMS puede tardar o no llegar, por lo que hace falta una vía de respaldo (reenviar código, o que el Supervisor
   reactive el alta por correo).

**Recomendación:** mantener el correo como verificación obligatoria (ya implementado) y añadir el SMS solo si el cliente lo exige,
porque suma costo por mensaje, dependencia de la señal móvil en campo y una versión nueva del APK.

## 4. Pruebas realizadas

- Función: generación y validación de la clave de arranque (`firebase/functions/tests/clave-temporal.test.ts`, 6 pruebas).
- Panel: el formulario sin contraseña, el envío del correo tras crear, el aviso si el correo falla sin recrear la cuenta, el
  reenvío desde la lista y los mensajes de error (`UsersPageAcceso.test.tsx`, `correoDeAcceso.test.ts`).
- **No verificado:** el envío real de un correo a una bandeja (hay que probarlo en staging con la función y el panel desplegados) y
  nada en producción.
