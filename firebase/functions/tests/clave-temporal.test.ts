// tests/clave-temporal.test.ts
//
// Clave de arranque de una cuenta nueva: aleatoria y fuerte cuando el usuario va a definir la suya por correo; respeta la que
// mande un cliente viejo. Módulo puro: no necesita emuladores.

import { describe, it, expect } from '@jest/globals'
import { claveDeCreacion, generarClaveTemporal, LARGO_MINIMO_CLAVE } from '../src/auth/claveTemporal'

describe('generarClaveTemporal', () => {
  it('es fuerte: larga, con mayúscula, minúscula y dígito', () => {
    const c = generarClaveTemporal()
    expect(c.length).toBeGreaterThanOrEqual(20)
    expect(c).toMatch(/[A-Z]/)
    expect(c).toMatch(/[a-z]/)
    expect(c).toMatch(/[0-9]/)
  })

  it('es distinta cada vez (aleatoria de verdad: no hay una clave "por defecto" que adivinar)', () => {
    const claves = new Set(Array.from({ length: 200 }, () => generarClaveTemporal()))
    expect(claves.size).toBe(200)
  })

  it('solo trae caracteres seguros (base64url): sirve tal cual en cualquier sistema', () => {
    for (let i = 0; i < 50; i++) expect(generarClaveTemporal()).toMatch(/^[A-Za-z0-9_-]+$/)
  })
})

describe('claveDeCreacion', () => {
  it('sin contraseña (el panel nuevo) genera una y avisa que el usuario debe definir la suya por correo', () => {
    for (const vacio of [undefined, null, '']) {
      const r = claveDeCreacion(vacio)
      expect(r.generada).toBe(true)
      expect(r.clave.length).toBeGreaterThanOrEqual(20)
    }
  })

  it('con contraseña (clientes viejos) la respeta tal cual y NO la marca como generada', () => {
    expect(claveDeCreacion('Contraseña1')).toEqual({ clave: 'Contraseña1', generada: false })
  })

  it('una contraseña enviada demasiado corta o que no es texto se rechaza (no se reemplaza en silencio)', () => {
    expect(() => claveDeCreacion('a'.repeat(LARGO_MINIMO_CLAVE - 1))).toThrow(/al menos 6 caracteres/)
    expect(() => claveDeCreacion(12345678)).toThrow(/al menos 6 caracteres/)
  })
})
