import { useState, useEffect } from 'react'
import api from '../../services/api'
import { useFiltro } from '../../hooks/useFiltro'
import BarraFiltros, { SinResultadosFiltro } from '../../components/BarraFiltros'
import TablaDatos from '../../components/TablaDatos'
import AvisoPassword from '../../components/AvisoPassword'

const FORM_VACIO = { nombre: '', apellido_p: '', apellido_m: '', correo: '' }

// Cuentas del personal de Vinculación: registran estudiantes (individual y
// carga masiva) y editan sus datos, requisitos y empresa.
export default function Vinculacion() {
  const [personal, setPersonal] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [mostrarForm, setMostrarForm] = useState(false)
  // { titulo, password, nota } de la última contraseña generada (alta o restablecimiento)
  const [passwordGenerada, setPasswordGenerada] = useState(null)
  const [form, setForm] = useState({ ...FORM_VACIO })

  const cargar = async () => {
    try {
      setCargando(true)
      const res = await api.get('/vinculacion')
      setPersonal(res.data)
    } catch { setError('Error cargando las cuentas de vinculación') }
    finally { setCargando(false) }
  }

  useEffect(() => { cargar() }, [])

  const limpiarAlertas = () => { setMensaje(''); setError(''); setPasswordGenerada(null) }

  const handleSubmit = async (e) => {
    e.preventDefault(); limpiarAlertas()
    try {
      const res = await api.post('/vinculacion', form)
      setMensaje(res.data.mensaje)
      setPasswordGenerada({
        titulo: `Contraseña inicial para ${form.nombre} ${form.apellido_p}`,
        password: res.data.passwordInicial,
        nota: 'Solo se muestra una vez. Compártela con la persona; deberá cambiarla en su primer ingreso.'
      })
      setForm({ ...FORM_VACIO })
      setMostrarForm(false)
      cargar()
    } catch (err) { setError(err.response?.data?.error || 'Error al registrar') }
  }

  const handleEstatus = async (v, activar) => {
    const nombre = `${v.nombre} ${v.apellido_p}`
    if (!confirm(activar
      ? `¿Reactivar la cuenta de ${nombre}? Podrá volver a iniciar sesión.`
      : `¿Dar de baja la cuenta de ${nombre}? Ya no podrá iniciar sesión.`)) return
    limpiarAlertas()
    try {
      const res = await api.patch(`/vinculacion/${v.id}/${activar ? 'reactivar' : 'baja'}`)
      setMensaje(res.data.mensaje)
      cargar()
    } catch (err) { setError(err.response?.data?.error || 'Error al cambiar el estatus') }
  }

  const handleRestablecer = async (v) => {
    const nombre = `${v.nombre} ${v.apellido_p}`
    if (!confirm(`Se generará una contraseña temporal para ${nombre}. Su contraseña actual dejará de funcionar y deberá crear una nueva al entrar. ¿Continuar?`)) return
    limpiarAlertas()
    try {
      const res = await api.patch(`/vinculacion/${v.id}/restablecer-password`)
      setMensaje(`Contraseña de ${nombre} restablecida.`)
      setPasswordGenerada({
        titulo: `Contraseña temporal para ${nombre}`,
        password: res.data.passwordTemporal,
        nota: 'Compártela solo con esa persona. Deberá cambiarla al entrar; si su cuenta estaba bloqueada, ya quedó desbloqueada.'
      })
    } catch (err) { setError(err.response?.data?.error || 'Error al restablecer la contraseña') }
  }

  const activos = personal.filter(v => v.estatus).length

  const {
    query, setQuery, valoresFiltro, setFiltro, limpiar: limpiarFiltros,
    resultado: personalFiltrado, hayFiltrosActivos, total, totalFiltrado
  } = useFiltro(personal, {
    buscarEn: v => `${v.nombre} ${v.apellido_p} ${v.apellido_m || ''} ${v.correo}`,
    filtros: {
      estatus: (v, valor) => (valor === 'activo' ? !!v.estatus : !v.estatus),
    }
  })

  const definicionFiltros = [
    {
      clave: 'estatus', label: 'Estatus', opciones: [
        { value: 'activo', label: 'Activo' },
        { value: 'baja', label: 'Baja' },
      ]
    },
  ]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--verde-oscuro)' }}>
            Personal de Vinculación
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--texto-muted)', marginTop: '2px' }}>
            Cuentas que registran estudiantes y editan sus datos, requisitos y empresa
          </p>
        </div>
        <button className="btn-primario" onClick={() => { setMostrarForm(!mostrarForm); limpiarAlertas() }}>
          {mostrarForm ? 'Cancelar' : '+ Nueva cuenta'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '1.25rem' }}>
        {[
          { label: 'Total de cuentas', valor: personal.length, color: 'var(--verde)', onClick: limpiarFiltros, activa: !hayFiltrosActivos },
          { label: 'Activas', valor: activos, color: 'var(--naranja)', onClick: () => setFiltro('estatus', 'activo'), activa: valoresFiltro.estatus === 'activo' },
          { label: 'Dadas de baja', valor: personal.length - activos, color: 'var(--dorado)', onClick: () => setFiltro('estatus', 'baja'), activa: valoresFiltro.estatus === 'baja' },
        ].map(s => (
          <div key={s.label}
            className={`card stat-card-clicable ${s.activa ? 'activa' : ''}`}
            style={{ padding: '1rem', borderTop: `3px solid ${s.color}`, marginBottom: 0 }}
            onClick={s.onClick}
            title="Clic para filtrar la tabla">
            <div style={{ fontSize: '1.6rem', fontWeight: '700', color: s.color }}>{s.valor}</div>
            <div style={{ fontSize: '11px', color: 'var(--texto-muted)', marginTop: '2px' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {mensaje && <div className="alerta-exito">{mensaje}</div>}
      {passwordGenerada && <AvisoPassword {...passwordGenerada} onCerrar={() => setPasswordGenerada(null)} />}
      {error && <div className="alerta-error">{error}</div>}

      {mostrarForm && (
        <div className="card" style={{ borderTop: '3px solid var(--naranja)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', color: 'var(--verde-oscuro)', marginBottom: '1rem' }}>
            Nueva cuenta de Vinculación
          </h3>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              {[
                { key: 'nombre', label: 'Nombre(s) *' },
                { key: 'apellido_p', label: 'Apellido paterno *' },
                { key: 'apellido_m', label: 'Apellido materno' },
                { key: 'correo', label: 'Correo institucional *' },
              ].map(({ key, label }) => (
                <div key={key} className="form-campo">
                  <label className="form-label">{label}</label>
                  <input
                    className="form-input"
                    value={form[key]}
                    onChange={e => setForm({ ...form, [key]: e.target.value })}
                    required={label.includes('*')}
                    placeholder={key === 'correo' ? 'vinculacion@utcadereyta.edu.mx' : ''}
                  />
                </div>
              ))}
            </div>
            <p style={{ fontSize: '11px', color: 'var(--texto-muted)', marginTop: '10px' }}>
              Se generará una contraseña inicial aleatoria que verás una sola vez al guardar.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '1rem' }}>
              <button type="button" className="btn-secundario" onClick={() => setMostrarForm(false)}>Cancelar</button>
              <button type="submit" className="btn-primario">Guardar cuenta</button>
            </div>
          </form>
        </div>
      )}

      {personal.length > 0 && (
        <BarraFiltros
          query={query} onQuery={setQuery}
          placeholder="Buscar por nombre o correo..."
          filtros={definicionFiltros}
          valoresFiltro={valoresFiltro} onFiltro={setFiltro}
          onLimpiar={limpiarFiltros} hayFiltrosActivos={hayFiltrosActivos}
          total={total} totalFiltrado={totalFiltrado}
        />
      )}

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        {cargando ? (
          <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--texto-muted)' }}>Cargando...</p>
        ) : personal.length === 0 ? (
          <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--texto-muted)' }}>
            No hay cuentas de Vinculación registradas aún.
          </p>
        ) : personalFiltrado.length === 0 ? (
          <SinResultadosFiltro onLimpiar={limpiarFiltros} />
        ) : (
          <TablaDatos
            filas={personalFiltrado}
            claveFila={v => v.id}
            ordenInicial={{ clave: 'nombre', dir: 'asc' }}
            columnas={[
              {
                clave: 'nombre', titulo: 'Nombre completo', ordenable: true, estilo: { fontWeight: '500' },
                valor: v => `${v.apellido_p} ${v.apellido_m || ''} ${v.nombre}`,
                render: v => `${v.nombre} ${v.apellido_p} ${v.apellido_m || ''}`,
              },
              { clave: 'correo', titulo: 'Correo', ordenable: true, estilo: { color: 'var(--texto-muted)' } },
              {
                clave: 'estatus', titulo: 'Estatus', ordenable: true, valor: v => v.estatus ? 'Activo' : 'Baja',
                render: v => (
                  <span className={v.estatus ? 'badge-activo' : 'badge-baja'}>
                    {v.estatus ? 'Activo' : 'Baja'}
                  </span>
                ),
              },
              {
                clave: 'acciones', titulo: 'Acciones',
                render: v => v.estatus ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '96px' }}>
                    <button className="btn-secundario" style={{ fontSize: '12px', whiteSpace: 'normal', lineHeight: 1.25, padding: '6px 8px' }}
                      onClick={() => handleRestablecer(v)}>
                      Restablecer contraseña
                    </button>
                    <button className="btn-peligro" onClick={() => handleEstatus(v, false)}>
                      Dar de baja
                    </button>
                  </div>
                ) : (
                  <button className="btn-secundario" style={{ fontSize: '12px' }} onClick={() => handleEstatus(v, true)}>
                    Reactivar
                  </button>
                ),
              },
            ]}
          />
        )}
      </div>
    </div>
  )
}
