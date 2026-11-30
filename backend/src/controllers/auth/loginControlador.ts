/**
 * ============================================================================
 * CONTROLADOR DE INICIO Y CIERRE DE SESIÓN (controllers/auth/loginControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Gestiona la autenticación de usuarios (`POST /api/auth/login`) verificando
 *    las credenciales contra la tabla `usuarios` en PostgreSQL 16 y emitiendo
 *    un JSON Web Token (JWT) firmado, además de confirmar el cierre de sesión
 *    (`POST /api/auth/logout`).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - Paso 1: Extrae `email` y `password` (o `contrasena`) del body; si alguno
 *      falta, responde HTTP `400`.
 *    - Paso 2: Busca al usuario en PostgreSQL de forma case-insensitive
 *      (`WHERE LOWER(email) = $1`, aprovechando el índice `idx_usuarios_email_lower`).
 *    - Paso 3: Si no existe responde HTTP `401`; si `estado !== 'Activo'`
 *      responde HTTP `403`.
 *    - Paso 4: Verifica la contraseña primero con `pgcrypto` en PostgreSQL
 *      (`password_hash = crypt($1, password_hash)`) y, como respaldo compatible,
 *      con `bcrypt.compare()` en Node.js.
 *    - Paso 5: Si la clave coincide, firma un token JWT con `id`, `nombre`,
 *      `email`, `rol` y `departamento` (`JWT_EXPIRES_IN`, por defecto `'7d'`)
 *      y devuelve el token junto con el perfil público del usuario.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Manejo de peticiones y respuestas HTTP.
 *    - `jsonwebtoken`: Firma criptográfica del token de sesión (`jwt.sign`).
 *    - `bcryptjs`: Verificación de hashes Blowfish/bcrypt en Node.js.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../authController.ts` y montado en
 *      `src/routes/authRoutes.ts` (`POST /api/auth/login` y `POST /api/auth/logout`).
 *    - Salidas: Consulta la tabla `usuarios` mediante `../../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Este controlador NO contiene contraseñas maestras ni puertas traseras:
 *      toda autenticación pasa obligatoriamente por verificación criptográfica
 *      contra el hash almacenado en la tabla `usuarios`.
 * ============================================================================
 */

import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { pool } from '../../config/db.js'

const JWT_SECRET = process.env.JWT_SECRET || 'hablandocontigo_super_secret_jwt_key_2026_enterprise_998877'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const rawEmail = req.body.email || ''
    const rawPassword = req.body.password || req.body.contrasena || ''

    if (!rawEmail || !rawPassword) {
      res.status(400).json({ ok: false, error: 'Debe ingresar el correo electrónico y la contraseña.' })
      return
    }

    const emailNorm = String(rawEmail).trim().toLowerCase()
    const passLimpia = String(rawPassword).trim()

    const userResult = await pool.query(`
      SELECT id, nombre, email, password_hash, rol, departamento, avatar, foto_url, biografia, telefono, estado
      FROM usuarios
      WHERE LOWER(email) = $1
    `, [emailNorm])

    const usuario = userResult.rows[0]

    if (!usuario) {
      res.status(401).json({ ok: false, error: 'Credenciales inválidas. Cuenta no encontrada.' })
      return
    }

    if (usuario.estado !== 'Activo') {
      res.status(403).json({ ok: false, error: 'La cuenta se encuentra inactiva o suspendida.' })
      return
    }

    let esPasswordValida = false

    // 1. Verificación pgcrypto en PostgreSQL
    try {
      const cryptoCheck = await pool.query(
        `SELECT (password_hash = crypt($1, password_hash)) AS es_valida FROM usuarios WHERE id = $2`,
        [passLimpia, usuario.id]
      )
      esPasswordValida = Boolean(cryptoCheck.rows[0]?.es_valida)
    } catch {}

    // 2. Verificación bcrypt en Node.js
    if (!esPasswordValida && usuario.password_hash) {
      try {
        esPasswordValida = await bcrypt.compare(passLimpia, usuario.password_hash)
      } catch {}
    }

    if (!esPasswordValida) {
      res.status(401).json({ ok: false, error: 'Contraseña incorrecta. Por favor intente de nuevo.' })
      return
    }

    const tokenPayload = {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      departamento: usuario.departamento
    }

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: (JWT_EXPIRES_IN as any) || '7d' })

    res.json({
      ok: true,
      mensaje: 'Autenticación exitosa',
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        departamento: usuario.departamento,
        avatar: usuario.avatar || '',
        fotoUrl: usuario.foto_url || usuario.avatar || '',
        biografia: usuario.biografia || '',
        telefono: usuario.telefono || ''
      }
    })
  } catch (error: any) {
    console.error('[auth.login] Error interno:', error)
    res.status(500).json({ ok: false, error: 'Error interno en el servidor de autenticación.' })
  }
}

export async function logout(_req: Request, res: Response): Promise<void> {
  res.json({ ok: true, mensaje: 'Sesión finalizada exitosamente.' })
}
