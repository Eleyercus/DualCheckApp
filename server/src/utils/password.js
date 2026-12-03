const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const db = require('../config/db')

// Sin caracteres que se confunden al dictarlos o copiarlos (l, 1, o, 0, i)
const LETRAS = 'abcdefghjkmnpqrstuvwxyz'
const DIGITOS = '23456789'

// Contraseña temporal de 8 caracteres con letras y números. Se genera al azar
// para no reutilizar la inicial (matrícula o apellido + 123), que es fácil de adivinar.
const generarPasswordTemporal = () => {
  const alfabeto = LETRAS + DIGITOS
  let password = ''
  while (!/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    password = Array.from({ length: 8 }, () => alfabeto[crypto.randomInt(alfabeto.length)]).join('')
  }
  return password
}

// Handler de Express que restablece la contraseña del usuario ligado a un registro
// de `tabla` (estudiantes o docentes). La cuenta queda desbloqueada y obligada a
// cambiar la contraseña en su siguiente acceso.
const crearHandlerRestablecer = (tabla, entidad) => async (req, res) => {
  const { id } = req.params
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.correo, u.estatus FROM ${tabla} t JOIN usuarios u ON t.id_usuario = u.id WHERE t.id = ?`,
      [id]
    )
    if (rows.length === 0) {
      return res.status(404).json({ error: `${entidad.charAt(0).toUpperCase() + entidad.slice(1)} no encontrado` })
    }
    const usuario = rows[0]
    if (!usuario.estatus) {
      return res.status(400).json({ error: 'La cuenta está dada de baja; reactívala antes de restablecer su contraseña.' })
    }

    const passwordTemporal = generarPasswordTemporal()
    const password_hash = await bcrypt.hash(passwordTemporal, 10)
    await db.query(
      'UPDATE usuarios SET password_hash = ?, requiere_cambio_password = 1, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?',
      [password_hash, usuario.id]
    )

    // La contraseña temporal nunca se guarda en la bitácora
    await db.query(
      'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
      [req.usuario.id, 'RESTABLECER_PASSWORD', tabla, `Contraseña restablecida para ${usuario.correo} (${entidad} con id ${id})`]
    )

    res.set('Cache-Control', 'no-store')
    res.json({ mensaje: 'Contraseña restablecida correctamente', passwordTemporal })
  } catch (error) {
    console.error(`Error restableciendo contraseña de ${entidad}:`, error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

module.exports = { generarPasswordTemporal, crearHandlerRestablecer }
