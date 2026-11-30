/**
 * ============================================================================
 * CONTROLADOR DE PERFIL DE USUARIO (controllers/auth/perfilControlador.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Permite consultar (`GET /api/auth/me` y `/api/auth/perfil`) y actualizar
 *    (`PUT /api/auth/perfil`) la información personal, departamento, teléfono,
 *    biografía y fotografía/avatar en Base64 del usuario autenticado.
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `me`:
 *      1. Lee `req.usuario.id` inyectado por el middleware `verificarToken`.
 *      2. Consulta la fila actualizada en la tabla `usuarios` de PostgreSQL.
 *      3. Retorna los campos de perfil normalizados (`fotoUrl`, `avatar`, etc.)
 *         sin exponer `password_hash`.
 *    - `actualizarPerfil`:
 *      1. Toma `nombre`, `departamento`, `biografia`, `avatar`, `fotoUrl` y
 *         `telefono` del body y el identificador desde `req.usuario`.
 *      2. Ejecuta un `UPDATE usuarios SET ... COALESCE(...)` conservando los
 *         valores actuales en las columnas no enviadas y retorna la fila
 *         actualizada.
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`): Tipos y manejo HTTP.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Re-exportado por `../authController.ts` y montado en
 *      `src/routes/authRoutes.ts`; consumido por
 *      `frontend/src/Almacenes/auth/servicioPerfilUsuario.ts`.
 *    - Salidas: Lee y actualiza la tabla `usuarios` a través de `../../config/db.js`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Las columnas `avatar` y `foto_url` en PostgreSQL son de tipo `TEXT`
 *      para admitir imágenes codificadas en Base64 sin truncamiento.
 * ============================================================================
 */

import { Request, Response } from 'express'
import { pool } from '../../config/db.js'

export async function me(req: Request, res: Response): Promise<void> {
  try {
    const usuarioAuth = req.usuario
    if (!usuarioAuth || !usuarioAuth.id) {
      res.status(401).json({ ok: false, error: 'Sesión no válida o expirada.' })
      return
    }

    const result = await pool.query(`
      SELECT id, nombre, email, rol, departamento, avatar, foto_url, biografia, telefono, estado, created_at
      FROM usuarios
      WHERE id = $1
    `, [usuarioAuth.id])

    if (result.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'Usuario no encontrado en la base de datos.' })
      return
    }

    const u = result.rows[0]
    res.json({
      ok: true,
      usuario: {
        id: u.id,
        nombre: u.nombre,
        email: u.email,
        rol: u.rol,
        departamento: u.departamento,
        avatar: u.avatar || '',
        fotoUrl: u.foto_url || u.avatar || '',
        biografia: u.biografia || '',
        telefono: u.telefono || '',
        estado: u.estado
      }
    })
  } catch (error: any) {
    console.error('[auth.me] Error consultando perfil:', error)
    res.status(500).json({ ok: false, error: 'Error al consultar datos del usuario.' })
  }
}

export async function actualizarPerfil(req: Request, res: Response): Promise<void> {
  try {
    const { nombre, departamento, biografia, avatar, fotoUrl, telefono, email } = req.body
    const idUsuario = req.usuario?.id
    const emailUsuario = (req.usuario?.email || email || '').trim().toLowerCase()

    if (!idUsuario && !emailUsuario) {
      res.status(400).json({ ok: false, error: 'Identificador o correo del usuario no proporcionado.' })
      return
    }

    const fotoFinal = fotoUrl || avatar || null
    let updateRes

    if (idUsuario) {
      updateRes = await pool.query(`
        UPDATE usuarios
        SET 
          nombre = COALESCE($1, nombre),
          departamento = COALESCE($2, departamento),
          biografia = COALESCE($3, biografia),
          avatar = COALESCE($4, avatar),
          foto_url = COALESCE($5, foto_url),
          telefono = COALESCE($6, telefono),
          updated_at = CURRENT_TIMESTAMP
        WHERE id::text = $7
        RETURNING id, nombre, email, rol, departamento, avatar, foto_url, biografia, telefono
      `, [nombre, departamento, biografia, fotoFinal, fotoFinal, telefono, String(idUsuario)])
    } else {
      updateRes = await pool.query(`
        UPDATE usuarios
        SET 
          nombre = COALESCE($1, nombre),
          departamento = COALESCE($2, departamento),
          biografia = COALESCE($3, biografia),
          avatar = COALESCE($4, avatar),
          foto_url = COALESCE($5, foto_url),
          telefono = COALESCE($6, telefono),
          updated_at = CURRENT_TIMESTAMP
        WHERE LOWER(email) = $7
        RETURNING id, nombre, email, rol, departamento, avatar, foto_url, biografia, telefono
      `, [nombre, departamento, biografia, fotoFinal, fotoFinal, telefono, emailUsuario])
    }

    if (updateRes.rows.length === 0) {
      res.status(404).json({ ok: false, error: 'Perfil de usuario no encontrado en la base de datos.' })
      return
    }

    res.json({ ok: true, mensaje: 'Perfil y fotografía guardados exitosamente.', usuario: updateRes.rows[0] })
  } catch (error: any) {
    console.error('[auth.actualizarPerfil] Error:', error)
    res.status(500).json({ ok: false, error: 'Error al actualizar perfil.', details: error.message })
  }
}
