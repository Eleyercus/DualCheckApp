const db = require('../config/db')

const getAsignaciones = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        a.id, a.fecha_asignacion, a.estatus, a.validada_por_docente,
        e.id AS id_estudiante, e.matricula,
        e.nombre AS est_nombre, e.apellido_p AS est_apellido_p, e.apellido_m AS est_apellido_m,
        e.grupo,
        d.id AS id_docente,
        d.nombre AS doc_nombre, d.apellido_p AS doc_apellido_p, d.apellido_m AS doc_apellido_m,
        p.id AS id_periodo, p.nombre AS periodo_nombre
      FROM asignaciones a
      JOIN estudiantes e ON a.id_estudiante = e.id
      JOIN docentes d ON a.id_docente = d.id
      JOIN periodos p ON a.id_periodo = p.id
      ORDER BY a.fecha_asignacion DESC
    `)
    res.json(rows)
  } catch (error) {
    console.error('Error obteniendo asignaciones:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

// Estudiantes pendientes de asignar en el periodo activo: activos y sin ninguna
// asignación válida (las canceladas no cuentan, por ejemplo tras una baja y una
// reincorporación). Quien ya concluyó su estadía en otro periodo no vuelve a aparecer.
const getEstudiantesSinAsesor = async (req, res) => {
  try {
    const [periodoActivo] = await db.query('SELECT id FROM periodos WHERE activo = 1 ORDER BY fecha_inicio DESC LIMIT 1')
    if (periodoActivo.length === 0) {
      return res.status(400).json({ error: 'No hay un periodo activo configurado' })
    }
    const idPeriodo = periodoActivo[0].id

    const [rows] = await db.query(`
      SELECT e.id, e.matricula, e.nombre, e.apellido_p, e.apellido_m, e.grupo, e.programa
      FROM estudiantes e
      JOIN usuarios u ON e.id_usuario = u.id
      WHERE u.estatus = 1
        AND e.id NOT IN (
          SELECT id_estudiante FROM asignaciones
          WHERE id_periodo = ? AND estatus = 'activa'
        )
        AND NOT EXISTS (SELECT 1 FROM asignaciones x WHERE x.id_estudiante = e.id AND x.estatus <> 'cancelada')
      ORDER BY e.apellido_p, e.nombre
    `, [idPeriodo])
    res.json(rows)
  } catch (error) {
    console.error('Error obteniendo estudiantes sin asesor:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

// Docentes con su carga DENTRO del periodo activo
const getDocentesActivos = async (req, res) => {
  try {
    const [periodoActivo] = await db.query('SELECT id FROM periodos WHERE activo = 1 ORDER BY fecha_inicio DESC LIMIT 1')
    if (periodoActivo.length === 0) {
      return res.status(400).json({ error: 'No hay un periodo activo configurado' })
    }
    const idPeriodo = periodoActivo[0].id

    const [rows] = await db.query(`
      SELECT d.id, d.nombre, d.apellido_p, d.apellido_m, d.programa_educativo,
             COUNT(a.id) AS estudiantes_asignados
      FROM docentes d
      JOIN usuarios u ON d.id_usuario = u.id
      LEFT JOIN asignaciones a ON a.id_docente = d.id AND a.id_periodo = ? AND a.estatus = 'activa'
      WHERE u.estatus = 1
      GROUP BY d.id
      ORDER BY d.apellido_p, d.nombre
    `, [idPeriodo])
    res.json(rows)
  } catch (error) {
    console.error('Error obteniendo docentes activos:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

const crearAsignacion = async (req, res) => {
  const { id_estudiante, id_docente } = req.body

  if (!id_estudiante || !id_docente) {
    return res.status(400).json({ error: 'Estudiante y docente son requeridos' })
  }

  try {
    const [periodoActivo] = await db.query('SELECT id, nombre FROM periodos WHERE activo = 1 ORDER BY fecha_inicio DESC LIMIT 1')
    if (periodoActivo.length === 0) {
      return res.status(400).json({ error: 'No hay un periodo activo. Crea o activa un periodo antes de asignar.' })
    }
    const idPeriodo = periodoActivo[0].id

    const [est] = await db.query(`
      SELECT e.req_datos_estadia, e.req_carta_no_adeudo, e.req_carta_servicios, e.nombre, e.apellido_p, u.estatus
      FROM estudiantes e JOIN usuarios u ON e.id_usuario = u.id
      WHERE e.id = ?
    `, [id_estudiante])
    if (est.length === 0) return res.status(404).json({ error: 'Estudiante no encontrado' })
    if (!est[0].estatus) return res.status(400).json({ error: 'El estudiante está dado de baja; reincorpóralo antes de asignarlo.' })

    const [doc] = await db.query(
      'SELECT u.estatus FROM docentes d JOIN usuarios u ON d.id_usuario = u.id WHERE d.id = ?',
      [id_docente]
    )
    if (doc.length === 0) return res.status(404).json({ error: 'Docente no encontrado' })
    if (!doc[0].estatus) return res.status(400).json({ error: 'El docente está dado de baja.' })

    const { req_datos_estadia, req_carta_no_adeudo, req_carta_servicios, nombre, apellido_p } = est[0]

    if (!req_datos_estadia || !req_carta_no_adeudo || !req_carta_servicios) {
      const faltantes = []
      if (!req_datos_estadia) faltantes.push('Datos de Estadía')
      if (!req_carta_no_adeudo) faltantes.push('Carta de No Adeudo o Convenio de Pago')
      if (!req_carta_servicios) faltantes.push('Carta de Servicios Escolares')
      return res.status(400).json({
        error: `${nombre} ${apellido_p} no puede ser asignado. Faltan: ${faltantes.join(', ')}.`
      })
    }

    // Un estudiante solo puede tener una asignación activa, en cualquier periodo:
    // si sigue activa la de un periodo anterior, primero hay que cerrarlo o concluirla
    const yaAsignadoMensaje = async () => {
      const [activa] = await db.query(`
        SELECT p.id AS id_periodo, p.nombre FROM asignaciones a JOIN periodos p ON a.id_periodo = p.id
        WHERE a.id_estudiante = ? AND a.estatus = 'activa' LIMIT 1
      `, [id_estudiante])
      if (activa.length === 0) return null
      return activa[0].id_periodo === idPeriodo
        ? `El estudiante ya tiene un asesor asignado en el periodo ${activa[0].nombre}`
        : `El estudiante sigue con una asignación activa en el periodo ${activa[0].nombre}. Cierra ese periodo o concluye su asignación antes de asignarlo de nuevo.`
    }
    const mensajeAsignado = await yaAsignadoMensaje()
    if (mensajeAsignado) return res.status(400).json({ error: mensajeAsignado })

    try {
      await db.query(
        'INSERT INTO asignaciones (id_estudiante, id_docente, id_periodo) VALUES (?, ?, ?)',
        [id_estudiante, id_docente, idPeriodo]
      )
    } catch (err) {
      // Otra petición simultánea lo asignó primero (índice único uq_estudiante_activa)
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ error: (await yaAsignadoMensaje()) || 'El estudiante ya tiene un asesor asignado' })
      }
      throw err
    }

    await db.query(
      'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
      [req.usuario.id, 'CREAR_ASIGNACION', 'asignaciones',
        `Estudiante ${id_estudiante} asignado a docente ${id_docente} en periodo ${periodoActivo[0].nombre}`]
    )

    res.status(201).json({ mensaje: 'Asignación creada correctamente' })
  } catch (error) {
    console.error('Error creando asignación:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

const cancelarAsignacion = async (req, res) => {
  const { id } = req.params
  try {
    const [asignacion] = await db.query('SELECT id, estatus FROM asignaciones WHERE id = ?', [id])
    if (asignacion.length === 0) {
      return res.status(404).json({ error: 'Asignación no encontrada' })
    }
    if (asignacion[0].estatus !== 'activa') {
      return res.status(400).json({ error: `La asignación ya está ${asignacion[0].estatus}; solo se pueden cancelar asignaciones activas.` })
    }

    // Condicional: si otra petición la cambió mientras tanto, no se registra dos veces
    const [cambio] = await db.query("UPDATE asignaciones SET estatus = 'cancelada' WHERE id = ? AND estatus = 'activa'", [id])
    if (cambio.affectedRows === 0) {
      return res.status(400).json({ error: 'La asignación ya no está activa; solo se pueden cancelar asignaciones activas.' })
    }

    await db.query(
      'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
      [req.usuario.id, 'CANCELAR_ASIGNACION', 'asignaciones', `Asignación ${id} cancelada`]
    )

    res.json({ mensaje: 'Asignación cancelada correctamente' })
  } catch (error) {
    console.error('Error cancelando asignación:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

// Marcar una asignación como concluida (estudiante terminó su estadía en ese periodo)
const concluirAsignacion = async (req, res) => {
  const { id } = req.params
  try {
    const [asignacion] = await db.query('SELECT id FROM asignaciones WHERE id = ? AND estatus = ?', [id, 'activa'])
    if (asignacion.length === 0) {
      return res.status(404).json({ error: 'Asignación activa no encontrada' })
    }

    const [cambio] = await db.query("UPDATE asignaciones SET estatus = 'concluida' WHERE id = ? AND estatus = 'activa'", [id])
    if (cambio.affectedRows === 0) {
      return res.status(404).json({ error: 'Asignación activa no encontrada' })
    }

    await db.query(
      'INSERT INTO bitacora (id_usuario, accion, entidad_afectada, detalle) VALUES (?, ?, ?, ?)',
      [req.usuario.id, 'CONCLUIR_ASIGNACION', 'asignaciones', `Asignación ${id} marcada como concluida`]
    )

    res.json({ mensaje: 'Asignación marcada como concluida. El historial queda conservado.' })
  } catch (error) {
    console.error('Error concluyendo asignación:', error)
    res.status(500).json({ error: 'Error interno del servidor' })
  }
}

module.exports = {
  getAsignaciones,
  getEstudiantesSinAsesor,
  getDocentesActivos,
  crearAsignacion,
  cancelarAsignacion,
  concluirAsignacion
}