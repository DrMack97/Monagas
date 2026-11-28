// useViajesDelCiclo: los viajes de vacuum se conservan durante todo el ciclo (borrador local + lo ya guardado).

import { act, renderHook } from '@testing-library/react'
import { useViajesDelCiclo, viajesGuardadosAForm, VIAJE_VACIO } from '../useViajesDelCiclo'

const viaje = (extra: Partial<typeof VIAJE_VACIO> = {}) => ({ ...VIAJE_VACIO, fechaHora: '2026-11-03T09:05', chofer: 'Rodolfo Rivas', volumen: '120.9', ...extra })

beforeEach(() => localStorage.clear())

describe('useViajesDelCiclo', () => {
  it('sin borrador ni viajes guardados la lista empieza vacía', () => {
    const { result } = renderHook(() => useViajesDelCiclo('ev1', undefined))
    expect(result.current.viajes).toEqual([])
  })

  it('"+ Agregar viaje": el viaje sigue ahí al volver a abrir la pantalla en la hora siguiente (se vuelve a montar)', () => {
    const primera = renderHook(() => useViajesDelCiclo('ev1', undefined))
    act(() => primera.result.current.setViajes((prev) => [...prev, viaje()]))
    expect(primera.result.current.viajes).toHaveLength(1)
    primera.unmount() // el operador sale de la pantalla...

    const siguienteHora = renderHook(() => useViajesDelCiclo('ev1', undefined)) // ...y la abre la hora siguiente
    expect(siguienteHora.result.current.viajes).toEqual([viaje()])
  })

  it('se acumulan viajes de varias horas del mismo ciclo y se pueden editar y quitar', () => {
    const h1 = renderHook(() => useViajesDelCiclo('ev1', undefined))
    act(() => h1.result.current.setViajes((p) => [...p, viaje({ destino: 'A' })]))
    h1.unmount()
    const h2 = renderHook(() => useViajesDelCiclo('ev1', undefined))
    act(() => h2.result.current.setViajes((p) => [...p, viaje({ destino: 'B' })]))
    act(() => h2.result.current.setViajes((p) => p.map((v, i) => (i === 0 ? { ...v, chofer: 'Otro' } : v))))
    h2.unmount()
    const h3 = renderHook(() => useViajesDelCiclo('ev1', undefined))
    expect(h3.result.current.viajes.map((v) => [v.destino, v.chofer])).toEqual([['A', 'Otro'], ['B', 'Rodolfo Rivas']])
    act(() => h3.result.current.setViajes((p) => p.filter((_, i) => i !== 0)))
    expect(h3.result.current.viajes.map((v) => v.destino)).toEqual(['B'])
  })

  it('sin borrador usa lo ya guardado en el reporte del ciclo (fechas de Firestore convertidas al campo de pantalla)', () => {
    const guardados = [{ fechaHora: { toDate: () => new Date(2026, 10, 3, 9, 5) } as unknown as Date, empresa: 'Transporte Maturín', chofer: 'Rodolfo Rivas', volumen: 120.9, destino: 'E/F Santa Bárbara' }]
    const { result } = renderHook(() => useViajesDelCiclo('ev1', guardados))
    expect(result.current.viajes).toEqual([{ fechaHora: '2026-11-03T09:05', empresa: 'Transporte Maturín', chofer: 'Rodolfo Rivas', volumen: '120.9', destino: 'E/F Santa Bárbara' }])
  })

  it('al agregar un viaje partiendo de lo guardado, los guardados NO se pierden', () => {
    const guardados = [{ fechaHora: new Date(2026, 10, 3, 9, 5), chofer: 'A', volumen: 10, destino: 'X' }]
    const { result } = renderHook(() => useViajesDelCiclo('ev1', guardados))
    act(() => result.current.setViajes((p) => [...p, viaje({ chofer: 'B' })]))
    expect(result.current.viajes.map((v) => v.chofer)).toEqual(['A', 'B'])
  })

  it('el borrador manda sobre lo guardado (es lo más reciente que escribió el operador)', () => {
    const guardados = [{ fechaHora: new Date(2026, 10, 3, 9, 5), chofer: 'Guardado', volumen: 10, destino: 'X' }]
    const a = renderHook(() => useViajesDelCiclo('ev1', guardados))
    act(() => a.result.current.setViajes(() => [viaje({ chofer: 'Borrador' })]))
    a.unmount()
    const b = renderHook(() => useViajesDelCiclo('ev1', guardados))
    expect(b.result.current.viajes.map((v) => v.chofer)).toEqual(['Borrador'])
  })

  it('un ciclo NUEVO (otro evalId) parte vacío y se borra el borrador del ciclo anterior', () => {
    const a = renderHook(() => useViajesDelCiclo('ev1', undefined))
    act(() => a.result.current.setViajes((p) => [...p, viaje()]))
    a.unmount()
    const b = renderHook(() => useViajesDelCiclo('ev2', undefined))
    expect(b.result.current.viajes).toEqual([])
    act(() => b.result.current.setViajes((p) => [...p, viaje({ chofer: 'Nuevo' })]))
    expect(localStorage.getItem('willytank:viajes:ev1')).toBeNull() // el del ciclo viejo ya no se guarda
    expect(localStorage.getItem('willytank:viajes:ev2')).not.toBeNull()
  })

  it('si el evalId cambia con la pantalla abierta, se muestra la lista del nuevo ciclo', () => {
    const { result, rerender } = renderHook(({ id }) => useViajesDelCiclo(id, undefined), { initialProps: { id: 'ev1' } })
    act(() => result.current.setViajes((p) => [...p, viaje()]))
    expect(result.current.viajes).toHaveLength(1)
    rerender({ id: 'ev2' })
    expect(result.current.viajes).toEqual([])
  })

  it('limpiar() borra el borrador del ciclo (al enviarlo a supervisión)', () => {
    const { result } = renderHook(() => useViajesDelCiclo('ev1', undefined))
    act(() => result.current.setViajes((p) => [...p, viaje()]))
    act(() => result.current.limpiar())
    expect(localStorage.getItem('willytank:viajes:ev1')).toBeNull()
    expect(result.current.viajes).toEqual([])
  })

  it('un borrador dañado o un almacenamiento que falla no rompen la pantalla', () => {
    localStorage.setItem('willytank:viajes:ev1', '{no es json')
    const dañado = renderHook(() => useViajesDelCiclo('ev1', undefined))
    expect(dañado.result.current.viajes).toEqual([])
    const espia = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('cuota') })
    act(() => dañado.result.current.setViajes((p) => [...p, viaje()]))
    expect(dañado.result.current.viajes).toHaveLength(1) // en pantalla sigue funcionando
    espia.mockRestore()
  })

  it('sin evalId no hay nada que conservar', () => {
    const { result } = renderHook(() => useViajesDelCiclo(undefined, undefined))
    expect(result.current.viajes).toEqual([])
  })
})

describe('viajesGuardadosAForm', () => {
  it('convierte volumen y fecha, y deja en blanco lo que falta', () => {
    expect(viajesGuardadosAForm([{ fechaHora: new Date(2026, 10, 3, 9, 5), chofer: 'A', volumen: 0, destino: '' }])).toEqual([
      { fechaHora: '2026-11-03T09:05', empresa: '', chofer: 'A', volumen: '', destino: '' },
    ])
    expect(viajesGuardadosAForm(undefined)).toEqual([])
  })
})
