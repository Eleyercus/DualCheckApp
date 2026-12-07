import { useState } from 'react'
import PanelLayout from '../../components/PanelLayout'
import Estudiantes from './Estudiantes'
import Docentes from './Docentes'
import Vinculacion from './Vinculacion'
import Asignaciones from './Asignaciones'
import Periodos from './Periodos'
import Reportes from './Reportes'
import Correcciones from './Correcciones'

export default function AdminDashboard() {
  const [seccion, setSeccion] = useState('estudiantes')
  // Periodo que muestra Estudiantes; Periodos lo cambia con "Ver alumnos"
  const [periodoEstudiantes, setPeriodoEstudiantes] = useState('activo')

  const navItems = [
    { key: 'periodos', label: 'Periodos', icon: 'ti-calendar-time' },
    { key: 'estudiantes', label: 'Estudiantes', icon: 'ti-users' },
    { key: 'docentes', label: 'Docentes', icon: 'ti-school' },
    { key: 'vinculacion', label: 'Vinculación', icon: 'ti-briefcase' },
    { key: 'asignaciones', label: 'Asignaciones', icon: 'ti-link' },
    { key: 'asistencia', label: 'Correcciones', icon: 'ti-calendar-check' },
    { key: 'reportes', label: 'Reportes', icon: 'ti-chart-bar' },
  ]

  return (
    <PanelLayout
      subtitulo="Panel Administrador"
      navItems={navItems}
      seccion={seccion}
      onSeccion={key => { setSeccion(key); setPeriodoEstudiantes('activo') }}
    >
      {seccion === 'periodos' && (
        <Periodos onVerAlumnos={id => { setPeriodoEstudiantes(String(id)); setSeccion('estudiantes') }} />
      )}
      {seccion === 'estudiantes' && <Estudiantes key={periodoEstudiantes} periodoInicial={periodoEstudiantes} />}
      {seccion === 'docentes' && <Docentes />}
      {seccion === 'vinculacion' && <Vinculacion />}
      {seccion === 'asignaciones' && <Asignaciones />}
      {seccion === 'asistencia' && <Correcciones />}
      {seccion === 'reportes' && <Reportes />}
    </PanelLayout>
  )
}
