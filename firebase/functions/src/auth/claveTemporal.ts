// firebase/functions/src/auth/claveTemporal.ts
//
// Clave de arranque de una cuenta nueva (requisito 4 del informe 1.0.10: el usuario define SU propia contraseña por correo).
//
// Antes el Supervisor escribía una "contraseña temporal" y se la tenía que comunicar a la persona. Ahora crearPersonal puede crear
// la cuenta SIN clave conocida: genera una aleatoria que nadie ve ni se guarda (queda solo dentro de Firebase Auth), y el panel
// envía a la persona el correo de Firebase para que defina la suya. Mientras no abra ese enlace no puede iniciar sesión (nadie
// conoce la clave), y al completarlo Firebase marca su correo como verificado.
//
// Si el llamante todavía manda una `password` (clientes viejos, scripts), se respeta tal cual: compatibilidad hacia atrás.
//
// Módulo puro (sin Firebase) para poder probarlo sin emuladores.

import { randomBytes } from 'crypto'

export const LARGO_MINIMO_CLAVE = 6

/** Clave aleatoria fuerte: 24 caracteres base64url + sufijo que garantiza mayúscula, minúscula y dígito. */
export function generarClaveTemporal(): string {
  return randomBytes(18).toString('base64url') + 'aA1'
}

export interface ClaveDeCreacion {
  clave: string
  /** true = la generó el servidor (el usuario debe definir la suya por correo); false = la mandó quien creó la cuenta. */
  generada: boolean
}

/** La clave con la que se crea la cuenta: la recibida (si es válida) o una aleatoria. Lanza Error si la recibida es demasiado corta. */
export function claveDeCreacion(password: unknown): ClaveDeCreacion {
  if (password === undefined || password === null || password === '') return { clave: generarClaveTemporal(), generada: true }
  if (typeof password !== 'string' || password.length < LARGO_MINIMO_CLAVE) {
    throw new Error(`La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres.`)
  }
  return { clave: password, generada: false }
}
