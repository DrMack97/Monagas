// Pantalla Personal — acceso de la cuadrilla (requisito 4 del informe 1.0.10): el Supervisor ya no define contraseñas; al crear a
// alguien se le envía un correo para que defina la suya, y ese correo se puede reenviar desde la lista.

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import UsersPage from '../UsersPage'

const crearPersonalMock = jest.fn()
jest.mock('firebase/functions', () => ({ httpsCallable: (_f: unknown, nombre: string) => (datos: unknown) => (nombre === 'crearPersonal' ? crearPersonalMock(datos) : Promise.resolve({})) }))
const correoMock = jest.fn()
jest.mock('../../utils/correoDeAcceso', () => ({
  ...jest.requireActual('../../utils/correoDeAcceso'),
  enviarCorreoDeAcceso: (...a: unknown[]) => correoMock(...a),
}))
jest.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ rol: 'SUP_AREA', zona: 'MONAGAS' }) }))
jest.mock('../../hooks/usePersonal', () => ({
  usePersonal: () => ({
    personal: [{ uid: 'u1', nombre: 'Edward Ricardi', email: 'edwardricardi+operador@gmail.com', rol: 'OPERADOR', zona: 'MONAGAS', pozoAsignado: 'p1', activo: true }],
    loading: false, error: null,
  }),
}))
jest.mock('../../hooks/usePozosVisibles', () => ({ usePozosVisibles: () => ({ pozos: [{ id: 'p1', nombre: 'SBC-61L' }], loading: false }) }))

beforeEach(() => { crearPersonalMock.mockReset().mockResolvedValue({ data: { success: true, uid: 'nuevo', definirClavePorCorreo: true } }); correoMock.mockReset().mockResolvedValue(undefined) })

const render_ = () => render(<MemoryRouter><UsersPage /></MemoryRouter>)

async function llenarYCrear(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '+ Nuevo Personal' }))
  await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
  await user.type(screen.getByLabelText('Correo'), 'ana@ejemplo.com')
  await user.selectOptions(screen.getByLabelText('Pozo destino'), 'p1')
  await user.click(screen.getByRole('button', { name: 'Crear y enviar correo' }))
}

describe('Nuevo Personal — el usuario define su propia contraseña por correo', () => {
  it('el formulario ya NO pide contraseña y explica que se enviará un correo', async () => {
    render_()
    await userEvent.setup().click(screen.getByRole('button', { name: '+ Nuevo Personal' }))
    expect(screen.queryByLabelText(/contraseña/i)).toBeNull()
    expect(screen.getByText(/se enviará un correo a esta dirección para que la persona defina la suya/i)).toBeInTheDocument()
  })

  it('crea la cuenta SIN contraseña y le envía el correo de acceso; muestra la confirmación', async () => {
    const user = userEvent.setup()
    render_()
    await llenarYCrear(user)
    await waitFor(() => expect(crearPersonalMock).toHaveBeenCalledTimes(1))
    const enviado = crearPersonalMock.mock.calls[0][0]
    expect(enviado).toEqual({ nombre: 'Ana Pérez', email: 'ana@ejemplo.com', rol: 'OPERADOR', pozoId: 'p1' })
    expect(enviado).not.toHaveProperty('password') // nadie escribe ni comunica una contraseña
    expect(correoMock).toHaveBeenCalledWith('ana@ejemplo.com')
    const dialogo = await screen.findByRole('dialog', { name: 'Personal creado' })
    expect(dialogo).toHaveTextContent('Se envió un correo a ana@ejemplo.com para que defina su contraseña')
  })

  it('si la cuenta se crea pero el correo falla, se avisa y NO se vuelve a crear (se puede reenviar desde la lista)', async () => {
    correoMock.mockRejectedValueOnce({ code: 'auth/too-many-requests' })
    const user = userEvent.setup()
    render_()
    await llenarYCrear(user)
    const dialogo = await screen.findByRole('dialog', { name: 'Personal creado' })
    expect(dialogo).toHaveTextContent('La cuenta se creó, pero no se pudo enviar el correo a ana@ejemplo.com')
    expect(dialogo).toHaveTextContent('Demasiados envíos seguidos')
    expect(dialogo).toHaveTextContent('«Correo de acceso»')
    expect(crearPersonalMock).toHaveBeenCalledTimes(1)
  })

  it('si no se pudo crear la cuenta se muestra el error y NO se envía ningún correo', async () => {
    crearPersonalMock.mockRejectedValueOnce(new Error('Ese pozo no pertenece a tu zona.'))
    const user = userEvent.setup()
    render_()
    await llenarYCrear(user)
    expect(await screen.findByText('Ese pozo no pertenece a tu zona.')).toBeInTheDocument()
    expect(correoMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: 'Personal creado' })).toBeNull()
  })

  it('"Cerrar" cierra la confirmación', async () => {
    const user = userEvent.setup()
    render_()
    await llenarYCrear(user)
    await user.click(await screen.findByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog', { name: 'Personal creado' })).toBeNull()
  })
})

describe('Lista de personal — reenviar el correo de acceso', () => {
  it('cada persona tiene su botón; envía el correo a su dirección y lo confirma', async () => {
    render_()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Enviar correo de acceso a Edward Ricardi' }))
    await waitFor(() => expect(correoMock).toHaveBeenCalledWith('edwardricardi+operador@gmail.com'))
    expect(await screen.findByText('Correo enviado a edwardricardi+operador@gmail.com.')).toBeInTheDocument()
  })

  it('si falla muestra el motivo en lenguaje claro', async () => {
    correoMock.mockRejectedValueOnce({ code: 'auth/user-not-found' })
    render_()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Enviar correo de acceso a Edward Ricardi' }))
    expect(await screen.findByText('No existe una cuenta con ese correo.')).toBeInTheDocument()
  })
})
