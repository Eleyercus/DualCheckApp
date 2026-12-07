# Arquitectura — DualCheck UT

## Visión general

SPA React (Vite) que consume una API REST Express sobre MySQL. Despliegue en red local de la universidad; sin servicios externos. Componentes de la instalación en producción (pm2, tareas programadas, respaldos): [Manual de operación](MANUAL_DE_OPERACION.md#2-componentes-de-la-instalación).

```
Navegador (React SPA, :5173) --HTTP/JSON + Bearer JWT--> Express (:3001) --mysql2--> MySQL (dualcheck_db)
```

## Modelo de datos (`server/schema.sql`, 10 tablas)

| Tabla | Propósito |
|---|---|
| `usuarios` | Credenciales y perfil (`administrador`/`docente`/`estudiante`/`vinculacion`), `intentos_fallidos`, `bloqueado_hasta`, `requiere_cambio_password` |
| `administradores` | Existe en el esquema pero **ningún controlador la usa** (decidir si se elimina) |
| `personal_vinculacion` | Nombre del personal de Vinculación, FK única a `usuarios` |
| `docentes` | Datos del asesor, FK a `usuarios` |
| `estudiantes` | Matrícula, datos, requisitos `req_*`, estatus, FK a `usuarios` |
| `empresas_estadia` | Empresa donde el estudiante realiza la estadía |
| `periodos` | Cuatrimestre: `fecha_inicio`, `fecha_fin`, `activo`, `creado_por` (INT NOT NULL, FK `usuarios`) |
| `asignaciones` | estudiante–docente–periodo; `estatus` ENUM(`activa`,`concluida`,`cancelada`); `validada_por_docente`; columna generada `activa_unica` + `UNIQUE (id_estudiante, activa_unica)`: una sola asignación activa por estudiante en todo el sistema |
| `asistencia` | por asignación y semana: `confirmacion_docente`, `confirmacion_estudiante` y sus fechas; `UNIQUE (id_asignacion, semana)` |
| `bitacora` | Auditoría y almacén de solicitudes de corrección (JSON en `detalle`) |

Nota: Diego agregó manualmente `sede` y `tipo_contrato` en su BD local; **no están en `schema.sql`**. Se formalizarán cuando se definan los reportes extra del Prof. Felipe.

El primer administrador lo crea el instalador del servidor, o `server/scripts/crear_admin.js` en una instalación local (crea o restablece un administrador sin escribir el hash a mano).

## API (prefijo `/api`)

Salvo indicación, requiere JWT y perfil administrador. `adminOVinculacion` (en `middleware/auth.js`) permite administrador **o** vinculación.

- **auth**: `POST /auth/login` (público), `POST /auth/cambiar-password`, `GET /auth/requiere-cambio`
- **estudiantes** (admin o vinculación, salvo estatus/baja/contraseña que son solo admin): `GET /?periodo=activo|<id>|todos` (por defecto `activo`: con asignación en el periodo activo más pendientes de asignar), `GET /plantilla` (Excel para carga masiva), `GET /:id`, `POST /`, `POST /carga-masiva` (multer, campo `archivo`, Excel; detecta la fila de encabezados y acepta nombres alternativos de columna), `PATCH /:id/datos` (datos personales; actualiza también `usuarios.correo`, valida matrícula y correo únicos, registra `ACTUALIZAR_DATOS_ESTUDIANTE`), `PATCH /:id/requisitos|empresa` (empresa registra `ACTUALIZAR_EMPRESA`); solo admin: `PATCH /:id/estatus-especial|baja|restablecer-password`
- **docentes**: `GET /`, `POST /`, `PATCH /:id/baja|restablecer-password` (no hay carga masiva: brecha de RF-07)
- **vinculacion** (solo admin): `GET /`, `POST /` (contraseña inicial aleatoria, se devuelve una vez), `PATCH /:id/baja|reactivar|restablecer-password`
- **restablecer-password** (estudiantes, docentes y vinculación; lógica en `server/src/utils/password.js`): genera una contraseña temporal de 8 caracteres (letras y números, sin caracteres que se confunden), la devuelve una sola vez al administrador, desbloquea la cuenta y deja `requiere_cambio_password = 1`. Responde 400 si la cuenta está dada de baja. Registra `RESTABLECER_PASSWORD` en la bitácora sin la contraseña.
- **asignaciones**: `GET /`, `GET /sin-asesor`, `GET /docentes-activos`, `POST /`, `PATCH /:id/cancelar|concluir`
- **asistencia**
  - docente: `GET /mis-estudiantes`, `GET /asignacion/:id`, `PATCH /asignacion/:id/validar`, `POST /asignacion/:id/semana/:semana/docente`, `POST /asignacion/:id/semana/:semana/solicitar-correccion`
  - admin: `GET /solicitudes-pendientes`, `PATCH /solicitudes/:id_bitacora/aprobar|rechazar`
  - estudiante (con `restringirIPEstudiante`): `GET /mi-asistencia`, `POST /asignacion/:id/semana/:semana/estudiante`
- **periodos**: `GET /` (admin o vinculación), `GET /activo` (cualquier perfil autenticado), `POST /`, `PATCH /:id/estatus`, `PATCH /:id/cerrar` (body `confirmacion` = nombre exacto; concluye sus asignaciones activas y lo desactiva, sin borrar datos)
- **reportes**: `GET /opciones`; `/estudiante/:id/periodo/:id`, `/docente/:id/periodo/:id`, `/periodo/:id`, cada uno con `/excel` y `/pdf`
- `GET /` (raíz, sin /api) es el health check; `GET /api/protegida` es una ruta de prueba solo admin.

## Flujos clave

**Login.** Se busca el usuario; si `bloqueado_hasta` está vigente -> 403. Para estudiantes se valida la IP **antes** de comparar la contraseña (si `IP_EQUIPO_ESTUDIANTE` está definida). Fallo de contraseña suma intento; al 5.º bloquea 15 min. Con contraseña correcta, si `usuarios.estatus = 0` (baja) -> 403. Éxito resetea contadores y firma JWT (15 min solo estudiante). `verificarToken` también consulta `estatus` en cada petición, porque los tokens de docente/admin no expiran.

**Periodos.** Un periodo nuevo se crea activo solo si no hay otro activo; si lo hay, se crea inactivo y se activa con `PATCH /periodos/:id/estatus` (que desactiva los demás).

**Asistencia semanal.** El docente confirma y el estudiante confirma por separado, solo en la semana actual (calculada desde `fecha_inicio`, tope 13). Una semana queda "completa" con ambas confirmaciones.

**Correcciones.** Docente -> `SOLICITUD_CORRECCION` en `bitacora` (JSON). Admin: aprobar actualiza el JSON a APROBADA, crea/actualiza `asistencia` con `confirmacion_docente = 1` y registra `APROBACION_CORRECCION`; rechazar marca RECHAZADA con `rechazada_por`, `fecha_rechazo`, `motivo_rechazo` opcional y registra `RECHAZO_CORRECCION`. Solo procesa solicitudes PENDIENTE.

**Carga masiva.** Excel -> multer -> ExcelJS -> inserta estudiantes y sus usuarios (contraseña inicial = matrícula, cambio obligatorio). Formato de referencia: `Control de Estadías MayAgo 2024.xlsx` (archivo del proyecto en claude.ai).

## Frontend

- `AuthContext` guarda token/perfil/correo en `localStorage`; `api.js` adjunta el Bearer y, ante 401/403 fuera de `/auth/login`, limpia sesión y redirige a `/`.
- Panel por perfil: admin (Dashboard, Estudiantes, Docentes, Vinculación, Asignaciones, Periodos, Reportes, Correcciones), vinculación (`pages/vinculacion/Dashboard.jsx`: reutiliza `admin/Estudiantes.jsx` con `esAdmin={false}`, que oculta estatus, bajas y contraseñas), docente (Dashboard), estudiante (Dashboard táctil).
- `<PanelLayout />`: menú lateral y encabezado comunes de los paneles de admin y vinculación.
- Tablas del admin: `<TablaDatos />` (orden por columna y paginación de 10/25/50/100 filas) sobre el resultado de `useFiltro`. Listas largas de estudiantes y docentes en formularios: `<SelectBusqueda />` (react-select).
- Búsqueda y filtros: `useFiltro(datos, { buscarEn, filtros })` + `<BarraFiltros />` + `<SinResultadosFiltro />`; clases CSS `.barra-herramientas`, `.buscador`, `.filtro-select`, `.btn-limpiar-filtros`, `.contador-resultados`, `.sin-resultados`, `.stat-card-clicable` en `client/src/index.css`.
- Deuda conocida de lint: `cargar` usado antes de su declaración (regla react-hooks/immutability) en ~13 archivos; no afecta la ejecución.

## Datos de prueba

`seed_datos_prueba.js` es idempotente: crea periodo, una cuenta de vinculación (`vinculacion@seed.local` / `vinculacion123`), docentes, estudiantes y escenarios SEED001–014 (incluye una solicitud de corrección pendiente). Todo con correos `@seed.local` / `@alumno.seed.local`; `limpiar_datos_prueba.sql` los elimina.
