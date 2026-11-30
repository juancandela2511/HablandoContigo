/**
 * ============================================================================
 * ENRUTADOR DE AUTENTICACIÓN Y PERFIL DE USUARIO (backend/src/routes/authRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo el prefijo `/api/auth` encargados del
 *    inicio y cierre de sesión, consulta del perfil autenticado, actualización
 *    de datos personales/fotografía, cambio de contraseña y desactivación
 *    voluntaria de la cuenta.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Rutas públicas:
 *      • `POST /api/auth/login` -> `login`: Valida credenciales y emite el JWT.
 *      • `POST /api/auth/logout` -> `logout`: Confirma el cierre de sesión.
 *    - Rutas protegidas (pasan primero por `verificarToken`):
 *      • `GET /api/auth/me` y `GET /api/auth/perfil` -> `me`: Devuelve el perfil.
 *      • `PUT /api/auth/perfil` -> `actualizarPerfil`: Guarda cambios y avatar.
 *      • `POST /api/auth/cambiar-contrasena` -> `cambiarContrasena`: Actualiza hash.
 *      • `POST /api/auth/desactivar` -> `desactivarMiCuenta`: Pasa estado a Inactivo.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/auth` (donde además
 *      se aplica el limitador de tasa sobre `/api/auth/login`).
 *    - Salidas: Invoca las funciones de `../controllers/authController.js` y el
 *      middleware `verificarToken` de `../middlewares/authMiddleware.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Tanto `/me` como `/perfil` responden con el controlador `me` para mantener
 *      compatibilidad con cualquier vista del Frontend.
 * ============================================================================
 */

import { Router } from 'express'
import {
  login,
  me,
  cambiarContrasena,
  desactivarMiCuenta,
  actualizarPerfil,
  logout
} from '../controllers/authController.js'
import { verificarToken } from '../middlewares/authMiddleware.js'

const router = Router()

// Rutas públicas
router.post('/login', login)
router.post('/logout', logout)

// Rutas protegidas con JWT
router.get('/me', verificarToken, me)
router.get('/perfil', verificarToken, me)
router.post('/cambiar-contrasena', verificarToken, cambiarContrasena)
router.post('/desactivar', verificarToken, desactivarMiCuenta)
router.put('/perfil', verificarToken, actualizarPerfil)

export default router
