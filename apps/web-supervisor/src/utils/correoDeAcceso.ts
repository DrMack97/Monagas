// src/utils/correoDeAcceso.ts
//
// Correo para que una persona defina SU contraseña (requisito 4 del informe 1.0.10: acceso autónomo de la cuadrilla, con
// verificación de identidad por correo).
//
// Se usa el correo de restablecimiento de Firebase Auth, sin proveedor de correo extra: el mensaje llega SOLO a la bandeja de esa
// dirección, así que abrir el enlace y definir la clave demuestra que la persona controla el correo (Firebase además marca el correo
// como verificado). La cuenta se crea con una clave aleatoria que nadie conoce (ver crearPersonal), de modo que hasta que la persona
// complete este paso no puede iniciar sesión. El mismo envío sirve para REENVIAR la invitación si el correo se perdió o caducó.
//
// El correo sale en español (languageCode = 'es'); el texto exacto de la plantilla se edita en la consola de Firebase
// (Authentication → Plantillas), sin tocar código.

import { sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../services/firebase'

export async function enviarCorreoDeAcceso(email: string): Promise<void> {
  auth.languageCode = 'es'
  await sendPasswordResetEmail(auth, email.trim())
}

/** Mensaje claro para el Supervisor según el error de Firebase Auth. */
export function errorDeCorreo(err: { code?: string }): string {
  switch (err.code) {
    case 'auth/invalid-email':
      return 'El correo no es válido.'
    case 'auth/user-not-found':
      return 'No existe una cuenta con ese correo.'
    case 'auth/too-many-requests':
      return 'Demasiados envíos seguidos a ese correo: espera unos minutos e intenta de nuevo.'
    case 'auth/network-request-failed':
      return 'Sin conexión: no se pudo enviar el correo. Intenta de nuevo cuando haya señal.'
    default:
      return 'No se pudo enviar el correo. Intenta de nuevo.'
  }
}
