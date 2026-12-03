const express = require('express')
const router = express.Router()
const multer = require('multer')
const { verificarToken, soloAdmin } = require('../middleware/auth')
const {
  getEstudiantes, getEstudiante, crearEstudiante,
  actualizarRequisitos, actualizarEmpresa, actualizarEstatusEspecial,
  cargaMasiva, bajaEstudiante, descargarPlantilla
} = require('../controllers/estudiantesController')
const { crearHandlerRestablecer } = require('../utils/password')

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })

router.get('/', verificarToken, soloAdmin, getEstudiantes)
router.get('/plantilla', verificarToken, soloAdmin, descargarPlantilla)
router.get('/:id', verificarToken, soloAdmin, getEstudiante)
router.post('/', verificarToken, soloAdmin, crearEstudiante)
router.post('/carga-masiva', verificarToken, soloAdmin, upload.single('archivo'), cargaMasiva)
router.patch('/:id/requisitos', verificarToken, soloAdmin, actualizarRequisitos)
router.patch('/:id/empresa', verificarToken, soloAdmin, actualizarEmpresa)
router.patch('/:id/estatus-especial', verificarToken, soloAdmin, actualizarEstatusEspecial)
router.patch('/:id/baja', verificarToken, soloAdmin, bajaEstudiante)
router.patch('/:id/restablecer-password', verificarToken, soloAdmin, crearHandlerRestablecer('estudiantes', 'estudiante'))

module.exports = router