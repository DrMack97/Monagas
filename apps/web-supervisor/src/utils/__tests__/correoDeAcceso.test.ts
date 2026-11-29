// Correo para que la persona defina su contraseña (verificación por correo, requisito 4 del informe 1.0.10).

import { enviarCorreoDeAcceso, errorDeCorreo } from '../correoDeAcceso'
import { sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../../services/firebase'

jest.mock('firebase/auth', () => ({ sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined) }))

beforeEach(() => { (sendPasswordResetEmail as jest.Mock).mockClear().mockResolvedValue(undefined); (auth as any).languageCode = null })

describe('enviarCorreoDeAcceso', () => {
  it('envía el correo de Firebase a esa dirección (sin espacios sobrantes) y en español', async () => {
    await enviarCorreoDeAcceso('  edward@ejemplo.com ')
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1)
    expect((sendPasswordResetEmail as jest.Mock).mock.calls[0][1]).toBe('edward@ejemplo.com')
    expect((auth as any).languageCode).toBe('es')
  })

  it('si Firebase falla, el error llega a quien lo llamó (no se traga en silencio)', async () => {
    ;(sendPasswordResetEmail as jest.Mock).mockRejectedValueOnce({ code: 'auth/too-many-requests' })
    await expect(enviarCorreoDeAcceso('a@b.com')).rejects.toMatchObject({ code: 'auth/too-many-requests' })
  })
})

describe('errorDeCorreo', () => {
  it('traduce los errores conocidos a un mensaje claro', () => {
    expect(errorDeCorreo({ code: 'auth/invalid-email' })).toBe('El correo no es válido.')
    expect(errorDeCorreo({ code: 'auth/user-not-found' })).toBe('No existe una cuenta con ese correo.')
    expect(errorDeCorreo({ code: 'auth/too-many-requests' })).toMatch(/Demasiados envíos/)
    expect(errorDeCorreo({ code: 'auth/network-request-failed' })).toMatch(/Sin conexión/)
  })
  it('cualquier otro error: mensaje genérico', () => {
    expect(errorDeCorreo({ code: 'auth/algo-raro' })).toBe('No se pudo enviar el correo. Intenta de nuevo.')
    expect(errorDeCorreo({})).toBe('No se pudo enviar el correo. Intenta de nuevo.')
  })
})
