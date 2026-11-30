/**
 * ============================================================================
 * ENRUTADOR DE CUENTAS ADMINISTRATIVAS (backend/src/routes/cuentasRoutes.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Define los endpoints REST bajo `/api/cuentas` para gestionar el directorio
 *    de usuarios administrativos y colaboradores con acceso al panel de gestión
 *    (listar, crear, editar y eliminar cuentas).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `GET /api/cuentas`: Exige sesión autenticada (`verificarToken`) y retorna
 *      las cuentas desde la vista segura `cuentas` (sin hashes de contraseña).
 *    - `POST /api/cuentas`: Exige token + rol `'Super Administrador'` o
 *      `'Administrador'` (`exigirRol`) para registrar una nueva cuenta.
 *    - `PUT /api/cuentas/:id`: Exige token + rol `'Super Administrador'` o
 *      `'Administrador'` para actualizar datos o rol de un usuario existente.
 *    - `DELETE /api/cuentas/:id`: Exige token + rol exclusivo de
 *      `'Super Administrador'` para eliminar permanentemente una cuenta.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Router`): Enrutador modular HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Montado en `backend/src/index.ts` bajo `/api/cuentas`.
 *    - Salidas: Invoca `getCuentas`, `createCuenta`, `updateCuenta` y
 *      `deleteCuenta` de `../controllers/cuentasController.js`, protegidos por
 *      `verificarToken` y `exigirRol` de `../middlewares/authMiddleware.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Además del filtro `exigirRol` en esta ruta, `cuentasController.ts`
 *      aplica una segunda validación para impedir que un `'Administrador'`
 *      cree, edite o suspenda a un `'Super Administrador'`.
 * ============================================================================
 */

import { Router } from 'express'
import {
  getCuentas,
  createCuenta,
  updateCuenta,
  deleteCuenta
} from '../controllers/cuentasController.js'
import { verificarToken, exigirRol } from '../middlewares/authMiddleware.js'

const router = Router()

router.get('/', verificarToken, getCuentas)
router.post('/', verificarToken, exigirRol(['Super Administrador', 'Administrador']), createCuenta)
router.put('/:id', verificarToken, exigirRol(['Super Administrador', 'Administrador']), updateCuenta)
router.delete('/:id', verificarToken, exigirRol(['Super Administrador']), deleteCuenta)

export default router
