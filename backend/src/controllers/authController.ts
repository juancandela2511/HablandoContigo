/**
 * ============================================================================
 * CONTROLADOR BARRIL DE AUTENTICACIÓN (backend/src/controllers/authController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Archivo barril (barrel module) que unifica y re-exporta los tres
 *    controladores especializados de autenticación: inicio/cierre de sesión,
 *    lectura/edición de perfil y cambio de contraseña/desactivación de cuenta.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Re-exporta `login` y `logout` desde `./auth/loginControlador.js`.
 *    - Re-exporta `me` y `actualizarPerfil` desde `./auth/perfilControlador.js`.
 *    - Re-exporta `cambiarContrasena` y `desactivarMiCuenta` desde
 *      `./auth/contrasenaControlador.js`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - Módulos internos nativos ESM de `./auth/*.js`.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Importa de `./auth/loginControlador.ts`,
 *      `./auth/perfilControlador.ts` y `./auth/contrasenaControlador.ts`.
 *    - Salidas: Consumido directamente por `backend/src/routes/authRoutes.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Esta separación mantiene cada archivo de `controllers/auth/` por debajo
 *      de 130 líneas y facilita el mantenimiento aislado de cada flujo.
 * ============================================================================
 */

export { login, logout } from './auth/loginControlador.js'
export { me, actualizarPerfil } from './auth/perfilControlador.js'
export { cambiarContrasena, desactivarMiCuenta } from './auth/contrasenaControlador.js'
