// src/setupTests.ts
//
// Corre después del entorno de test (setupFilesAfterEnv en
// jest.config.cjs). Solo trae los matchers de jest-dom
// (toBeInTheDocument, toHaveClass, toBeDisabled, ...) — sin esto
// cualquier test que los use falla con "not a function".

import '@testing-library/jest-dom'

// El almacenamiento local (borradores de viajes, etc.) no debe filtrarse de una prueba a la siguiente.
afterEach(() => {
  try { localStorage.clear() } catch { /* sin almacenamiento */ }
})
