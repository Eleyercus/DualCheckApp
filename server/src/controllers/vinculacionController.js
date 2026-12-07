const db = require('../config/db')
const bcrypt = require('bcryptjs')
const { responderError, CORREO_VALIDO, recortar } = require('../utils/errores')
const { generarPasswordTemporal } = require('../utils/password')

// Cuentas del personal de Vinculación (solo las administra el administrador)
const getPersonalVinculacion = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT v.id, v.nombre, v.apellido_p, v.apellido_m, u.correo, u.estatus, u.creado_en
      FROM personal_vinculacion v
      JOIN usuarios u ON v.id_usuario = u.id
      ORDER BY v.apellido_p, v.nombre
    `)
    res.json(rows)
  } catch (error) {
    console.error('Error obteniendo personal de vinculación:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

const crearPersonalVinculacion = async (req, res) => {
  const { nombre, apellido_p, apellido_m, correo } = recortar(req.body)

  if (!nombre || !apellido_p || !correo) {
    return res.status(400).json({ error: 'Nombre, apellido paterno y correo son requeridos' })
  }
  if (!CORREO_VALIDO.test(correo)) {
    return res.status(400).json({ error: 'El correo no tiene un formato válido' })
  }

  try {
    const [existe] = await db.query('SELECT id FROM usuarios WHERE correo = ?', [correo])
    if (existe.length > 0) return res.status(400).json({ error: 'El correo ya está registrado' })

    // Contraseña inicial aleatoria: esta cuenta maneja datos personales de los
    // estudiantes, así que no se usa un patrón adivinable. Debe cambiarla al entrar.
    const passwordInicial = generarPasswordTemporal()
    const password_hash = await bcrypt.hash(passwordInicial, 10)

    const conn = await db.getConnection()
    try {
      await conn.beginTransaction()
      const [usuarioResult] = await conn.query(
        'INSERT INTO usuarios (correo, password_hash, perfil, requiere_cambio_password) VALUES (?, ?, ?, ?)',
        [correo, password_hash, 'vinculacion', 1]
      )
      await conn.query(
        'INSERT INTO personal_vinculacion (id_usuario, nombre, apellido_p, apellido_m) VALUES (?, ?, ?, ?)',
        [usuarioResult.insertId, nombre, apellido_p, apellido_m || null]
      )
      await conn.query(
        'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
        [req.usuario.id, 'ALTA_VINCULACION', 'personal_vinculacion', `Alta de la cuenta de vinculación ${correo}`]
      )
      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    res.set('Cache-Control', 'no-store')
    res.status(201).json({ mensaje: 'Cuenta de vinculación registrada correctamente', passwordInicial })
  } catch (error) {
    responderError(res, error, 'creando cuenta de vinculación')
  }
}

// Baja (estatus 0) o reactivación (estatus 1) de la cuenta
const cambiarEstatusVinculacion = (activo) => async (req, res) => {
  const { id } = req.params
  try {
    const [rows] = await db.query(
      'SELECT u.id, u.correo FROM personal_vinculacion v JOIN usuarios u ON v.id_usuario = u.id WHERE v.id = ?',
      [id]
    )
    if (rows.length === 0) return res.status(404).json({ error: 'Cuenta de vinculación no encontrada' })

    await db.query('UPDATE usuarios SET estatus = ? WHERE id = ?', [activo ? 1 : 0, rows[0].id])
    await db.query(
      'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
      [req.usuario.id, activo ? 'REACTIVAR_VINCULACION' : 'BAJA_VINCULACION', 'personal_vinculacion',
        `${activo ? 'Reactivación' : 'Baja'} de la cuenta de vinculación ${rows[0].correo}`]
    )
    res.json({ mensaje: activo ? 'Cuenta reactivada correctamente' : 'Cuenta dada de baja correctamente' })
  } catch (error) {
    console.error('Error cambiando estatus de vinculación:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

module.exports = {
  getPersonalVinculacion,
  crearPersonalVinculacion,
  bajaVinculacion: cambiarEstatusVinculacion(false),
  reactivarVinculacion: cambiarEstatusVinculacion(true),
}
