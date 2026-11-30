/**
 * ============================================================================
 * CONTROLADOR DE CONTRASEÑA Y DESACTIVACIÓN (controllers/auth/contrasenaControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Gestiona el cambio seguro de contraseña (`POST /api/auth/cambiar-contrasena`)
 *    y la desactivación voluntaria de la propia cuenta autenticada
 *    (`POST /api/auth/desactivar`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `cambiarContrasena`:
 *      1. Verifica que exista sesión JWT (`req.usuario.email`) y que
 *         `nuevaContrasena` tenga al menos 6 caracteres.
 *      2. Impide que un usuario cambie la contraseña de otro correo a menos que
 *         su rol en el JWT sea `'Super Administrador'`.
 *      3. Si el cliente envía `contrasenaActual`, valida que coincida con el
 *         hash actual en PostgreSQL (`pgcrypto` o `bcrypt.compare`).
 *      4. Genera un nuevo hash con `bcrypt.hash(nuevaContrasena, 12)` y actualiza
 *         `password_hash` en la tabla `usuarios`.
 *    - `desactivarMiCuenta`:
 *      1. Lee `req.usuario.id` del token JWT.
 *      2. Actualiza `estado = 'Inactivo'` en la tabla `usuarios`, impidiendo
 *         futuros inicios de sesión hasta que un administrador la reactive.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *    - `bcryptjs`: Generación y comparación de hashes bcrypt (`saltRounds = 12`).
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../authController.ts` y montado en
 *      `src/routes/authRoutes.ts`; consumido desde la vista de Configuración
 *      (`PerfilCambioContrasena.vue` y `PerfilDesactivarCuenta.vue`).
 *    - Salidas: Actualiza la tabla `usuarios` mediante `../../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Como `bcrypt.hash` genera un string con prefijo `$2a$` o `$2b$`, el
 *      trigger `trg_hash_password_usuarios` en PostgreSQL detecta que ya viene
 *      hasheado (`LIKE '$2%'`) y lo almacena intacto sin re-encriptarlo.
 * ============================================================================
 */

import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { pool } from '../../config/db.js'

export async function cambiarContrasena(req: Request, res: Response): Promise<void> {
  try {
    const { contrasenaActual, nuevaContrasena, email } = req.body
    if (!req.usuario?.email) {
      res.status(401).json({ ok: false, error: 'Sesión no autorizada.' })
      return
    }

    if (!nuevaContrasena || String(nuevaContrasena).length < 6) {
      res.status(400).json({ ok: false, error: 'La nueva contraseña debe tener mínimo 6 caracteres.' })
      return
    }

    const esSuperAdmin = req.usuario.rol === 'Super Administrador'
    const emailSolicitado = typeof email === 'string' ? email.trim().toLowerCase() : ''
    const emailAutenticado = req.usuario.email.trim().toLowerCase()

    if (emailSolicitado && emailSolicitado !== emailAutenticado && !esSuperAdmin) {
      res.status(403).json({ ok: false, error: 'No tiene permisos para modificar la contraseña de otro usuario.' })
      return
    }

    const emailTarget = esSuperAdmin && emailSolicitado ? emailSolicitado : emailAutenticado

    const userRes = await pool.query(
      'SELECT id, password_hash FROM usuarios WHERE LOWER(email) = $1',
      [emailTarget]
    )

    if (userRes.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'No se encontró el usuario para actualizar contraseña.' })
      return
    }

    const usuarioDb = userRes.rows[0]

    // Si se envía contrasenaActual, verificarla contra el hash almacenado
    if (contrasenaActual) {
      const passActualLimpia = String(contrasenaActual).trim()
      let coincideActual = false

      try {
        const cryptoCheck = await pool.query(
          'SELECT (password_hash = crypt($1, password_hash)) AS es_valida FROM usuarios WHERE id = $2',
          [passActualLimpia, usuarioDb.id]
        )
        coincideActual = Boolean(cryptoCheck.rows[0]?.es_valida)
      } catch {}

      if (!coincideActual && usuarioDb.password_hash) {
        try {
          coincideActual = await bcrypt.compare(passActualLimpia, usuarioDb.password_hash)
        } catch {}
      }

      if (!coincideActual) {
        res.status(401).json({ ok: false, error: 'La contraseña actual ingresada no es correcta.' })
        return
      }
    }

    // Hashear la nueva contraseña con bcrypt antes de guardarla
    const saltRounds = 12
    const hashSeguro = await bcrypt.hash(String(nuevaContrasena), saltRounds)

    await pool.query(`
      UPDATE usuarios
      SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [hashSeguro, usuarioDb.id])

    res.json({ ok: true, mensaje: 'Contraseña actualizada y encriptada con bcrypt exitosamente.' })
  } catch (error: any) {
    console.error('[auth.cambiarContrasena] Error:', error)
    res.status(500).json({ ok: false, error: 'Error al actualizar contraseña.' })
  }
}

export async function desactivarMiCuenta(req: Request, res: Response): Promise<void> {
  try {
    const idUsuario = req.usuario?.id
    if (!idUsuario) {
      res.status(401).json({ ok: false, error: 'Sesión no autorizada.' })
      return
    }

    const updateRes = await pool.query(`
      UPDATE usuarios
      SET estado = 'Inactivo', updated_at = CURRENT_TIMESTAMP
      WHERE id::text = $1
      RETURNING id, email, estado
    `, [String(idUsuario)])

    if (updateRes.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'No se encontró la cuenta para desactivar.' })
      return
    }

    res.json({ ok: true, mensaje: 'Cuenta desactivada correctamente.' })
  } catch (error: any) {
    console.error('[auth.desactivarMiCuenta] Error:', error)
    res.status(500).json({ ok: false, error: 'Error al desactivar la cuenta.' })
  }
}
