/**
 * ============================================================================
 * CONTROLADOR DE CUENTAS ADMINISTRATIVAS (controllers/cuentasController.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Implementa el CRUD completo del directorio de cuentas de usuario
 *    (`GET`, `POST`, `PUT`, `DELETE` en `/api/cuentas`) con validaciones de
 *    seguridad jerárquica para impedir el escalamiento de privilegios.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `getCuentas`: Consulta la vista SQL segura `cuentas` (que excluye
 *      `password_hash`) ordenada por fecha de creación descendente.
 *    - `createCuenta`:
 *      1. Valida que `nombre` y `email` estén presentes.
 *      2. Si se intenta asignar el rol `'Super Administrador'` y el solicitante
 *         (`req.usuario.rol`) no es `'Super Administrador'`, rechaza con HTTP `403`.
 *      3. Si se envía contraseña, exige mínimo 6 caracteres; si no se envía,
 *         genera una contraseña aleatoria segura con `crypto.randomUUID()`.
 *      4. Inserta en `usuarios` encriptando con `crypt($3, gen_salt('bf', 10))`.
 *    - `updateCuenta`:
 *      1. Consulta primero el rol actual del usuario objetivo en la BD.
 *      2. Impide que un usuario no-Super Administrador modifique/suspenda a un
 *         `'Super Administrador'` o se auto-asigne dicho rol (HTTP `403`).
 *      3. Actualiza los campos con `COALESCE` y retorna la cuenta actualizada.
 *    - `deleteCuenta`: Elimina el registro en `usuarios` por `id`.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo HTTP.
 *    - `crypto` (nativo de Node.js): Generación criptográfica de UUID para
 *      contraseñas iniciales cuando no se especifica una.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Invocado por `backend/src/routes/cuentasRoutes.ts`.
 *    - Salidas: Consulta la vista `cuentas` y escribe en la tabla `usuarios`
 *      mediante `../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Nunca cambies la consulta de `getCuentas` para hacer `SELECT * FROM usuarios`;
 *      usa siempre la vista `cuentas` o proyecta columnas explícitas sin
 *      `password_hash`.
 * ============================================================================
 */

import { Request, Response } from 'express'
import crypto from 'crypto'
import { pool } from '../config/db.js'

/**
 * GET /api/cuentas
 * Obtiene el listado de usuarios y cuentas administrativas sin exponer hashes
 */
export async function getCuentas(_req: Request, res: Response): Promise<void> {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        nombre,
        email,
        rol,
        departamento,
        avatar,
        foto_url AS "fotoUrl",
        biografia,
        telefono,
        estado,
        created_at AS "createdAt"
      FROM cuentas
      ORDER BY created_at DESC
    `)

    res.json(result.rows)
  } catch (error: any) {
    console.error('[cuentasController] Error al obtener cuentas:', error)
    res.status(500).json({ error: 'Error al consultar usuarios en la base de datos', details: error.message })
  }
}

/**
 * POST /api/cuentas
 * Crea un nuevo usuario o cuenta administrativa validando jerarquía de roles
 */
export async function createCuenta(req: Request, res: Response): Promise<void> {
  try {
    const { nombre, email, rol, departamento, avatar, fotoUrl, biografia, telefono, password, contrasena } = req.body

    if (!nombre || !email) {
      res.status(400).json({ error: 'Nombre y correo electrónico son requeridos' })
      return
    }

    const rolSolicitado = rol || 'Administrador'
    const esSuperAdmin = req.usuario?.rol === 'Super Administrador'

    if (rolSolicitado === 'Super Administrador' && !esSuperAdmin) {
      res.status(403).json({ error: 'Solo un Super Administrador puede asignar el rol de Super Administrador.' })
      return
    }

    const rawPass = password || contrasena
    if (rawPass !== undefined && String(rawPass).trim().length > 0 && String(rawPass).trim().length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' })
      return
    }

    const claveInicial = rawPass && String(rawPass).trim().length >= 6
      ? String(rawPass).trim()
      : crypto.randomUUID()

    const insertResult = await pool.query(`
      INSERT INTO usuarios (nombre, email, password_hash, rol, departamento, avatar, foto_url, biografia, telefono, estado)
      VALUES ($1, $2, crypt($3, gen_salt('bf', 10)), $4, $5, $6, $7, $8, $9, 'Activo')
      RETURNING id::text AS id, nombre, email, rol, departamento, avatar, foto_url AS "fotoUrl", biografia, telefono, estado, created_at AS "createdAt"
    `, [
      nombre,
      String(email).toLowerCase().trim(),
      claveInicial,
      rolSolicitado,
      departamento || 'General',
      avatar || '',
      fotoUrl || '',
      biografia || '',
      telefono || ''
    ])

    res.status(201).json({ message: 'Cuenta creada exitosamente', cuenta: insertResult.rows[0] })
  } catch (error: any) {
    console.error('[cuentasController] Error al crear cuenta:', error)
    res.status(500).json({ error: 'Error al registrar la cuenta', details: error.message })
  }
}

/**
 * PUT /api/cuentas/:id
 * Actualiza los datos de un usuario por su ID impidiendo escalamiento de privilegios
 */
export async function updateCuenta(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params
    const { nombre, email, rol, departamento, avatar, fotoUrl, biografia, telefono, estado } = req.body
    const esSuperAdmin = req.usuario?.rol === 'Super Administrador'

    const targetRes = await pool.query('SELECT id, rol FROM usuarios WHERE id::text = $1', [id])
    if (targetRes.rows.length === 0) {
      res.status(404).json({ error: 'Usuario no encontrado' })
      return
    }

    const usuarioObjetivo = targetRes.rows[0]

    if (!esSuperAdmin) {
      if (usuarioObjetivo.rol === 'Super Administrador') {
        res.status(403).json({ error: 'No tiene permisos para modificar o suspender a un Super Administrador.' })
        return
      }
      if (rol === 'Super Administrador') {
        res.status(403).json({ error: 'Solo un Super Administrador puede otorgar el rol de Super Administrador.' })
        return
      }
    }

    const updateResult = await pool.query(`
      UPDATE usuarios
      SET 
        nombre = COALESCE($1, nombre),
        email = COALESCE($2, email),
        rol = COALESCE($3, rol),
        departamento = COALESCE($4, departamento),
        avatar = COALESCE($5, avatar),
        foto_url = COALESCE($6, foto_url),
        biografia = COALESCE($7, biografia),
        telefono = COALESCE($8, telefono),
        estado = COALESCE($9, estado),
        updated_at = CURRENT_TIMESTAMP
      WHERE id::text = $10
      RETURNING id::text AS id, nombre, email, rol, departamento, avatar, foto_url AS "fotoUrl", biografia, telefono, estado, created_at AS "createdAt"
    `, [nombre, email ? String(email).toLowerCase().trim() : null, rol, departamento, avatar, fotoUrl, biografia, telefono, estado, id])

    res.json({ message: 'Usuario actualizado exitosamente', cuenta: updateResult.rows[0] })
  } catch (error: any) {
    console.error('[cuentasController] Error al actualizar cuenta:', error)
    res.status(500).json({ error: 'Error al actualizar el usuario', details: error.message })
  }
}

/**
 * DELETE /api/cuentas/:id
 * Elimina una cuenta de usuario por su ID
 */
export async function deleteCuenta(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params
    const deleteResult = await pool.query('DELETE FROM usuarios WHERE id::text = $1 RETURNING id::text AS id', [id])

    if (deleteResult.rows.length === 0) {
      res.status(404).json({ error: 'Usuario no encontrado' })
      return
    }

    res.json({ message: 'Usuario eliminado exitosamente' })
  } catch (error: any) {
    console.error('[cuentasController] Error al eliminar cuenta:', error)
    res.status(500).json({ error: 'Error al eliminar el usuario', details: error.message })
  }
}
