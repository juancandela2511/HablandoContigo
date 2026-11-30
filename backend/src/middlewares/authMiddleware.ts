/**
 * ============================================================================
 * MIDDLEWARE DE AUTENTICACIÓN JWT Y CONTROL DE ROLES RBAC (authMiddleware.ts)
 * ============================================================================
 * 1. ¿QUÉ ES Y QUÉ HACE?
 *    Proporciona los middlewares de seguridad que interceptan las peticiones
 *    HTTP para validar la firma criptográfica del JSON Web Token (JWT) enviado
 *    en el encabezado `Authorization: Bearer <token>` y hacer cumplir los
 *    permisos basados en roles organizacionales (RBAC).
 *
 * 2. ¿CÓMO FUNCIONA PASO A PASO?
 *    - `verificarToken`: Extrae el encabezado `Authorization`, comprueba el
 *      prefijo `Bearer `, verifica la firma y fecha de expiración con
 *      `jwt.verify(token, JWT_SECRET)` e inyecta el payload decodificado en
 *      `req.usuario`. Si falla o no existe, corta la petición con HTTP `401`.
 *    - `verificarTokenFlexible`: Intenta decodificar el token si viene en la
 *      petición y adjunta `req.usuario`, pero permite continuar si no se envía.
 *    - `exigirRol(rolesPermitidos)`: Middleware de orden superior que comprueba
 *      que `req.usuario` exista (HTTP `401` si no) y que su rol sea
 *      `'Super Administrador'` o esté incluido en `rolesPermitidos` (HTTP `403`
 *      en caso contrario).
 *
 * 3. DEPENDENCIAS Y LIBRERÍAS UTILIZADAS
 *    - `express` (`Request`, `Response`, `NextFunction`): Tipos e interfaz HTTP
 *      extendida globalmente para incluir `req.usuario`.
 *    - `jsonwebtoken`: Verificación criptográfica HMAC-SHA256 de tokens JWT.
 *
 * 4. ¿CON QUÉ ARCHIVOS ESTÁ CONECTADO? (Entradas / Salidas)
 *    - Entradas: Lee `process.env.JWT_SECRET` (mismo secreto con el que firma
 *      `src/controllers/auth/loginControlador.ts`).
 *    - Salidas: Exporta `verificarToken`, `verificarTokenFlexible`, `exigirRol`
 *      y `UsuarioAuthPayload`, utilizados en todos los archivos de `src/routes/*.ts`.
 *
 * 5. NOTAS CLAVE PARA NUEVOS DESARROLLADORES
 *    - Nunca uses `verificarTokenFlexible` en rutas que modifiquen o eliminen
 *      datos ni en listados privados; usa siempre `verificarToken` seguido de
 *      `exigirRol([...])`.
 *    - El rol `'Super Administrador'` tiene pase maestro automático dentro de
 *      `exigirRol()`, por lo que siempre podrá ejecutar cualquier acción.
 * ============================================================================
 */

import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'hablandocontigo_super_secret_jwt_key_2026_enterprise_998877'

export interface UsuarioAuthPayload {
  id: string
  nombre: string
  email: string
  rol: string
  departamento?: string
}

declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAuthPayload
    }
  }
}

export function verificarToken(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Acceso no autorizado. Token no proporcionado o formato inválido.' })
    return
  }

  const token = authHeader.split(' ')[1]
  try {
    const payload = jwt.verify(token, JWT_SECRET) as UsuarioAuthPayload
    req.usuario = payload
    next()
  } catch (err: any) {
    res.status(401).json({ ok: false, error: 'Token inválido o expirado.', details: err.message })
  }
}

export function verificarTokenFlexible(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1]
    try {
      const payload = jwt.verify(token, JWT_SECRET) as UsuarioAuthPayload
      req.usuario = payload
    } catch {}
  }
  next()
}

export function exigirRol(rolesPermitidos: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.usuario) {
      res.status(401).json({ ok: false, error: 'Sesión no autenticada.' })
      return
    }
    const esSuperAdmin = req.usuario.rol === 'Super Administrador'
    if (esSuperAdmin || rolesPermitidos.includes(req.usuario.rol)) {
      next()
    } else {
      res.status(403).json({ ok: false, error: 'No tienes permisos suficientes para realizar esta acción.' })
    }
  }
}
