const express = require('express')
const router = express.Router()
const multer = require('multer')
const { verificarToken, soloAdmin, adminOVinculacion } = require('../middleware/auth')
const {
  getEstudiantes, getEstudiante, crearEstudiante,
  actualizarDatos, actualizarRequisitos, actualizarEmpresa, actualizarEstatusEspecial,
  cargaMasiva, bajaEstudiante, descargarPlantilla
} = require('../controllers/estudiantesController')
const { crearHandlerRestablecer } = require('../utils/password')

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

// Administrador y Vinculación: consulta, registro (individual y masivo) y
// edición de datos, requisitos y empresa
router.get('/', verificarToken, adminOVinculacion, getEstudiantes)
router.get('/plantilla', verificarToken, adminOVinculacion, descargarPlantilla)
router.get('/:id', verificarToken, adminOVinculacion, getEstudiante)
router.post('/', verificarToken, adminOVinculacion, crearEstudiante)
router.post('/carga-masiva', verificarToken, adminOVinculacion, upload.single('archivo'), cargaMasiva)
router.patch('/:id/datos', verificarToken, adminOVinculacion, actualizarDatos)
router.patch('/:id/requisitos', verificarToken, adminOVinculacion, actualizarRequisitos)
router.patch('/:id/empresa', verificarToken, adminOVinculacion, actualizarEmpresa)

// Solo administrador: estatus (las bajas cancelan asignaciones) y acceso
router.patch('/:id/estatus-especial', verificarToken, soloAdmin, actualizarEstatusEspecial)
router.patch('/:id/baja', verificarToken, soloAdmin, bajaEstudiante)
router.patch('/:id/restablecer-password', verificarToken, soloAdmin, crearHandlerRestablecer('estudiantes', 'estudiante'))

module.exports = router