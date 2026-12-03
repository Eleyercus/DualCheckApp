# Auditoría QA — DualCheck UT — 2026-12-03

## 1. Resumen

| Dato | Valor |
|---|---|
| Fecha | 3 de diciembre de 2026 |
| Versión auditada | `feature/restablecer-password` en `d6b7c39` (= `main` 8120198 + PR #8; el código de la app es el mismo que `main` 91abb54) |
| Entorno | Windows, Node 24, MySQL 8.0, base separada `dualcheck_qa` (esquema + admin + seed); app en `localhost` |
| Método | 131 pruebas automáticas contra la API (permisos, reglas de negocio, datos inválidos, peticiones simultáneas) + recorrido en el navegador integrado (admin, docente en celular, reporte PDF) + `pnpm audit` |
| Procedimiento | Skill `/auditoria-qa` |

| Severidad | Hallazgos |
|---|---|
| Crítica | 0 |
| Alta | 5 |
| Media | 9 |
| Baja | 7 |
| **Total** | **21** |

**Conclusión:** los flujos principales funcionan y los permisos entre perfiles están bien cerrados: las 12 pruebas de acceso indebido fueron rechazadas. Los hallazgos de la auditoría del 9 de noviembre que se revisaron ya están corregidos. Los problemas nuevos son de tres tipos:

- **Integridad de datos:** cuando llegan dos peticiones iguales al mismo tiempo, se duplican registros, y los conteos de semanas pueden pasar de 13/13.
- **Cambio de periodo:** un estudiante puede quedar con dos asignaciones activas.
- **Funciones básicas que faltan:** no se pueden corregir los datos de un estudiante ni las fechas de un periodo.

### Antes de instalar hoy en el servidor

1. **Hacer el merge del PR #8** (restablecer contraseña) a `main` e instalar desde `main`.
2. **Servicio MySQL en automático:** en esta PC, `MySQL80` estaba en inicio *Manual* y por eso la app no arrancó hoy. En el servidor, ejecuta `Set-Service MySQL80 -StartupType Automatic`.
3. **IP fija para el servidor:** pide a TI una IP fija o una reserva DHCP. `VITE_API_URL` queda fijo en el build del cliente; si la IP cambia, la app deja de funcionar en todos los equipos.
4. **`client/.env.production`** con `VITE_API_URL=http://<IP_FIJA>:3001/api` antes de `pnpm build`.
5. **Secretos nuevos:** genera un `JWT_SECRET` aleatorio de 64 caracteres o más (el actual tiene 28 y se expuso en chats), y crea un usuario de MySQL propio (`dualcheck`) en lugar de `root`.
6. **Administrador real** con `scripts/crear_admin.js` y una contraseña fuerte. **No** ejecutes el seed ni crees `admin@dualcheck.edu` / `admin123` en el servidor.
7. **Respaldo diario programado** (RNF-14, sigue pendiente): Programador de tareas + `mysqldump --result-file=... --default-character-set=utf8mb4`. Pruébalo una vez restaurando en otra base.
8. **Hora del servidor:** zona horaria de Ciudad de México y sincronización automática. La semana actual se calcula con el reloj del servidor.
9. **Decidir `IP_EQUIPO_ESTUDIANTE`:** vacía permite que los estudiantes entren desde cualquier equipo.
10. **QA-01, QA-02 y QA-03 ya están corregidos** en la rama `fix/carreras-duplicados`. Haz el merge antes de crear la base real, para que `schema.sql` ya traiga las restricciones únicas. Una base creada antes de ese cambio se actualiza con `node scripts/migrar_restricciones_unicas.js`.

## 2. Tabla de hallazgos

| ID | Severidad | Módulo | Título |
|---|---|---|---|
| QA-01 | Alta | Asignaciones | Peticiones simultáneas crean varias asignaciones activas del mismo estudiante (**corregido** en `fix/carreras-duplicados`) |
| QA-02 | Alta | Asistencia / Correcciones | Peticiones simultáneas duplican semanas, solicitudes y aprobaciones; los conteos se inflan (**corregido** en `fix/carreras-duplicados`) |
| QA-03 | Alta | Periodos | Al activar un periodo nuevo, un estudiante puede quedar con dos asignaciones activas (**corregido** en `fix/carreras-duplicados`) |
| QA-04 | Alta | Estudiantes | No se pueden corregir los datos personales de un estudiante (nombre, correo, matrícula, grupo) |
| QA-05 | Alta | Periodos | No se pueden editar ni eliminar periodos; un error en la fecha de inicio descuadra la semana de todos |
| QA-06 | Media | Periodos | Se puede desactivar el único periodo activo y dejar el sistema sin periodo |
| QA-07 | Media | Seguridad | Las sesiones de docente y admin nunca expiran ni se cierran al cambiar la contraseña |
| QA-08 | Media | Carga masiva | La carga masiva acepta correos con formato inválido |
| QA-09 | Media | Bitácora | No se registran altas de estudiantes y docentes, carga masiva, datos de empresa ni inicios de sesión |
| QA-10 | Media | Interfaz | El panel del docente no se adapta al celular |
| QA-11 | Media | Docentes | Los docentes no se pueden editar ni reactivar después de una baja |
| QA-12 | Media | Cuentas | Nadie puede cambiar su contraseña voluntariamente |
| QA-13 | Media | API | Datos inválidos comunes responden "Error interno del servidor" (500) |
| QA-14 | Media | Dependencias | `xlsx` 0.18.5 y dependencias de Express tienen vulnerabilidades conocidas |
| QA-15 | Baja | Periodos | Se aceptan nombres vacíos o repetidos y duraciones absurdas |
| QA-16 | Baja | Estudiantes | Por API, los requisitos "no", "false" o "0" cuentan como entregados |
| QA-17 | Baja | Estudiantes | El correo de la empresa no se valida |
| QA-18 | Baja | Docentes | Dar de baja dos veces al mismo docente responde éxito y duplica la bitácora |
| QA-19 | Baja | Seguridad | El mensaje de cuenta bloqueada revela que el correo existe (sigue QA-31) |
| QA-20 | Baja | Panel estudiante | Una semana pasada sin registro dice "Esperando al docente", igual que una semana normal |
| QA-21 | Baja | Reportes PDF | Las semanas futuras aparecen como "Sin registro" en rojo |

## 3. Detalle

### QA-01 · Alta · Peticiones simultáneas crean varias asignaciones activas

- **Pasos:** enviar 3 veces `POST /api/asignaciones` al mismo tiempo para Daniela Ibarra (sin asesor) con 3 docentes distintos.
- **Esperado:** 1 asignación creada y 2 rechazadas ("ya tiene asesor").
- **Obtenido:** 201, 201, 201: quedaron 3 asignaciones activas.
- **Riesgo real:** dos administradores trabajando a la vez, una red lenta que reenvía la petición, o un doble clic muy rápido. El botón se desactiva al enviar, lo que reduce el riesgo, pero no lo elimina.
- **Sugerencia:** en `crearAsignacion` (`server/src/controllers/asignacionesController.js`), hacer la verificación y el insert dentro de una transacción con `SELECT ... FOR UPDATE` sobre el estudiante, o agregar una columna generada `activa_unica` con `UNIQUE (id_estudiante, activa_unica)`.

### QA-02 · Alta · Peticiones simultáneas duplican asistencia, solicitudes y aprobaciones

- **Pasos y resultados:**
  - 5 registros simultáneos del docente para la semana 5: 5 respuestas 200 y 5 filas para la misma semana.
  - 3 solicitudes de corrección simultáneas: las 3 se crean.
  - 3 aprobaciones simultáneas de la misma solicitud: 3 respuestas 200, 3 filas de asistencia y 3 registros `APROBACION_CORRECCION`.
  - 3 confirmaciones simultáneas del estudiante: 3 respuestas 200 y 3 registros en la bitácora.
- **Esperado:** una sola fila por (asignación, semana) y una sola aprobación.
- **Impacto:** el panel del estudiante (`validadas`) y los reportes cuentan filas, no semanas (`reportesController.js` líneas 310, 583 y 601). Una semana duplicada puede mostrar 14/13 o marcar como completo a quien no lo está. Además, cuando el estudiante confirma, solo se actualiza la primera fila y las copias quedan como "solo docente".
- **Evidencia:** Jorge Ramos (SEED009) quedó con `2:10 2:10 2:10` en `mi-asistencia`. El panel de Correcciones muestra la misma solicitud aprobada y dos copias pendientes.
- **Sugerencia:**
  - Agregar `UNIQUE KEY (id_asignacion, semana)` en `asistencia` (`schema.sql`) y usar `INSERT ... ON DUPLICATE KEY UPDATE`.
  - En aprobar y rechazar, cambiar el estatus con una actualización condicional (`UPDATE bitacora SET detalle = ? WHERE id = ? AND JSON_EXTRACT(detalle,'$.estatus') = 'PENDIENTE'`) y actuar solo si `affectedRows = 1`.
  - Contar semanas distintas en los reportes.

### QA-03 · Alta · Cambio de periodo: dos asignaciones activas

- **Pasos:**
  1. Crear un periodo nuevo y activarlo sin cerrar el anterior.
  2. Asignar a Juan Perez, que tiene una asignación activa en el periodo anterior.
- **Esperado:** rechazo, o que activar un periodo obligue a cerrar el anterior.
- **Obtenido:** 201 y 2 asignaciones activas. El estudiante sigue viendo el periodo **anterior** (`getAsistenciaEstudiante` toma la primera fila sin filtrar por periodo) y el docente nuevo no recibe sus confirmaciones.
- **Cuándo pasa:** en el primer cambio de cuatrimestre (enero de 2027), si se activa el periodo nuevo antes de usar "Cerrar periodo".
- **Sugerencia:** en `crearAsignacion`, rechazar si el estudiante tiene cualquier asignación activa en otro periodo. En `cambiarEstatusPeriodo`, al activar uno nuevo, avisar o exigir cerrar el anterior. En `getAsistenciaEstudiante`, preferir la asignación del periodo activo.

### QA-04 · Alta · No se pueden corregir los datos de un estudiante

- **Situación:** no existe una ruta para editar nombre, apellidos, correo, matrícula, grupo ni carrera (`PUT /api/estudiantes/:id` → 404). Solo se editan requisitos, empresa y estatus.
- **Impacto:** si en la carga masiva el correo trae un error de dedo, el estudiante **no puede entrar** y la única salida es modificar la base a mano o darlo de baja y crearlo otra vez (con otra matrícula, porque es única).
- **Sugerencia:** agregar `PATCH /api/estudiantes/:id` con las mismas validaciones del alta y una pestaña "Datos personales" editable en el detalle.

### QA-05 · Alta · Los periodos no se pueden editar ni eliminar

- **Situación:** solo se puede crear, activar, desactivar y cerrar (ya reportado como QA-26 Baja; se sube a Alta).
- **Impacto:** la semana actual de todos los estudiantes sale de `fecha_inicio`. Si se captura mal (por ejemplo, 2027-01-14 en vez de 2027-01-04), todo el periodo queda desfasado y no hay forma de corregirlo desde la app. En esta auditoría quedaron en la lista periodos basura ("   ", "Corto", "Largo") que no se pueden borrar.
- **Sugerencia:** permitir editar nombre y fechas, y eliminar periodos sin asignaciones.

### QA-06 · Media · Se puede dejar el sistema sin periodo activo

- **Pasos:** `PATCH /api/periodos/:id/estatus {activo:false}` sobre el único periodo activo, o el botón "Desactivar" en Periodos.
- **Obtenido:** 200. No se puede asignar a nadie hasta activar otro periodo. Era QA-06 Alta; la transacción evita fallos a medias, pero no impide la acción.
- **Sugerencia:** rechazar la desactivación si es el único activo, o pedir confirmación explicando el efecto.

### QA-07 · Media · Sesiones de docente y admin sin expiración ni revocación

- **Evidencia:** el JWT de admin y docente no tiene `exp`. Después de cambiar la contraseña, el token anterior sigue funcionando (prueba A18: 200).
- **Impacto:** si alguien copia el token de un admin (equipo prestado, sesión abierta), lo puede usar para siempre, aunque el admin cambie su contraseña. Cerrar sesión solo borra el token del navegador.
- **Sugerencia:** guardar `password_cambiada_en` (o un `token_version`) en `usuarios`, incluirlo en el JWT y rechazar tokens anteriores en `verificarToken`. Dar a docente y admin una expiración larga (8 a 12 horas).

### QA-08 · Media · La carga masiva acepta correos inválidos

- **Pasos:** cargar un Excel con una fila cuyo correo es `malo`.
- **Obtenido:** el estudiante se crea. El alta individual sí rechaza ese correo (E4).
- **Sugerencia:** aplicar `CORREO_VALIDO` en `cargaMasiva` y reportar la fila como error.

### QA-09 · Media · Huecos en la bitácora

- **Evidencia:** después de toda la batería, la bitácora no tiene `CREAR_ESTUDIANTE`, `CREAR_DOCENTE`, `CARGA_MASIVA`, `ACTUALIZAR_EMPRESA` ni registros de inicio de sesión (exitoso o fallido).
- **Sugerencia:** registrarlos. Los logins fallidos y los bloqueos ayudan a detectar intentos de adivinar contraseñas.

### QA-10 · Media · Panel del docente en celular

- **Pasos:** entrar como docente con vista de 375 px.
- **Obtenido:** el menú lateral ocupa la mitad de la pantalla y el contenido queda en una columna de una o dos palabras por renglón.
- **Sugerencia:** ocultar el menú lateral en pantallas angostas (menú hamburguesa o barra superior), como ya se hace en el panel del estudiante.

### QA-11 · Media · Docentes sin edición ni reactivación

- `PUT /api/docentes/:id` y cualquier ruta de reactivación → 404. Un docente que regresa no se puede reactivar y su correo ya está ocupado, así que tampoco se puede crear de nuevo.
- **Sugerencia:** agregar editar datos y reactivar (`estatus = 1`).

### QA-12 · Media · No hay cambio de contraseña voluntario

- El único lugar para cambiarla es el modal obligatorio del primer acceso. Un docente o admin que sospecha que alguien conoce su contraseña no puede cambiarla; tiene que pedir un restablecimiento.
- **Sugerencia:** opción "Cambiar contraseña" en el menú del usuario que reutilice `ModalCambioPassword`.

### QA-13 · Media · Errores 500 con datos inválidos

| Caso | Respuesta |
|---|---|
| Periodo con fecha inexistente `2027-02-30` | 500 |
| Periodo con nombre de 150 caracteres | 500 |
| Login con `password` numérico (`12345`) | 500 |
| Cuerpo JSON de 200 KB | 500 (debería ser 413) |

- **Sugerencia:** validar el formato `AAAA-MM-DD` real de las fechas y la longitud del nombre en `crearPeriodo`; exigir texto en el login; manejar `entity.too.large` en el manejador de errores de `index.js`.

### QA-14 · Media · Dependencias vulnerables

- `pnpm audit --prod`: 1 crítica, 21 altas.
- Las que importan para la app:
  - **`xlsx` 0.18.5:** contaminación de prototipo y ReDoS al leer archivos. Solo el admin sube archivos, lo que limita el riesgo.
  - **Express 4.22.2 y sus dependencias** (`body-parser`, `qs`, `proxy-addr`).
  - La crítica de `proxy-addr` solo aplica con `trust proxy`, que no se usa.
- **Sugerencia:** actualizar Express a la última 4.x. Cambiar `xlsx` por la versión 0.20.x del CDN de SheetJS, o leer los archivos con `exceljs`, que ya es dependencia.

### QA-15 · Baja · Validación de periodos

- Se aceptan nombres de solo espacios (aparecen vacíos en la lista y en Reportes), nombres repetidos, periodos de 3 días y de 5 años.
- **Sugerencia:** recortar y exigir el nombre, impedir duplicados y advertir si la duración no está entre 12 y 20 semanas.

### QA-16 · Baja · Requisitos por API

- `PATCH /estudiantes/:id/requisitos` con `"no"`, `"false"` o `"0"` los marca como entregados. La interfaz envía booleanos, así que solo afecta a llamadas directas a la API.
- **Sugerencia:** aceptar solo `true`, `1` o `"1"`.

### QA-17 · Baja · Correo de empresa sin validar

- `emp_correo: "no-es-correo"` se guarda.

### QA-18 · Baja · Baja de docente repetida

- La segunda baja responde 200 y agrega otro `BAJA_DOCENTE`.

### QA-19 · Baja · Mensaje de cuenta bloqueada

- Con la cuenta bloqueada, una contraseña incorrecta recibe "Cuenta bloqueada temporalmente", lo que confirma que el correo existe. Sigue igual que QA-31.

### QA-20 · Baja · Semana pasada sin registro en el panel del estudiante

- Aparece como "Esperando al docente", igual que la semana en curso. Debería mostrarse como falta o como "Sin registro: habla con tu asesor".

### QA-21 · Baja · Semanas futuras en el PDF

- Las semanas que todavía no llegan salen como "Sin registro" en rojo, igual que una falta. Conviene "Por venir" en gris.

## 4. Funciones que faltan

### Básicas (se esperan en un sistema así y hoy no existen)

| Función | Por qué importa |
|---|---|
| Editar datos de estudiantes (QA-04) | Corregir errores de captura sin tocar la base |
| Editar o eliminar periodos (QA-05) | Corregir fechas que deciden la semana actual |
| Editar y reactivar docentes (QA-11) | Docentes que regresan o cambian de correo |
| Cambiar la contraseña propia (QA-12) | Seguridad básica de cada cuenta |
| Administrar administradores | Hoy solo se crean con `scripts/crear_admin.js`; no se puede dar de alta a un segundo coordinador ni quitarle el acceso a uno |
| Respaldo de la base | RNF-14 pendiente; sin respaldo, una falla del disco borra el historial de estadías |
| Ver la bitácora desde la app | Hoy se registra, pero solo se consulta con SQL |
| Reasignar asesor conservando el historial | Hoy se cancela y se crea otra asignación; el estudiante deja de ver las semanas ya validadas con el asesor anterior |
| Restablecer contraseña | Ya existe en el PR #8; falta hacer el merge |

### Útiles (le darían más valor a la app)

| Función | Para qué |
|---|---|
| Panel de alertas para el admin | Docentes que no registraron la semana, estudiantes con faltas o sin confirmar, asignaciones sin validar |
| Recordatorios por correo | Aviso semanal al docente que no ha registrado y al estudiante que no ha confirmado |
| Observaciones por semana | El docente anota qué se revisó en la asesoría; sirve como evidencia |
| Constancia de cumplimiento | PDF con firma o sello cuando el estudiante completa 13/13 |
| Carga masiva de docentes | Brecha conocida de RF-07 |
| Vista previa en la carga masiva | RF-08: revisar y corregir antes de insertar |
| Semanas no laborables | Vacaciones y días feriados no deberían contar como semanas de estadía |
| Historial de periodos para el docente | Hoy solo ve el periodo activo |
| HTTPS | RNF-07 pendiente; en la red local las contraseñas viajan sin cifrar |

## 5. Lo que se probó y funcionó

- **Login:** contraseña o correo incorrectos, cuerpo vacío o malformado, cuenta dada de baja, bloqueo tras 5 intentos, token de estudiante de 15 min, rechazo de tokens forjados y `alg:none`.
- **Contraseñas:** cambio obligatorio impuesto también en la API; validación de contraseña débil.
- **Permisos (12/12 correctos):** estudiante y docente contra rutas de admin; docente contra asignaciones ajenas (ver, validar, registrar, corregir); estudiante contra la asignación de otro.
- **Periodos:** fechas invertidas o iguales, periodo inexistente, cierre con confirmación incorrecta.
- **Estudiantes:** alta con acentos y ñ; correo y matrícula duplicados (también con mayúsculas); correo inválido; campos largos (400 con mensaje claro); ids inexistentes o no numéricos; estatus inválido.
- **Carga masiva:** plantilla descargable, duplicados en el mismo archivo, filas sin nombre, archivo que no es Excel, sin archivo, archivo de más de 5 MB, login del estudiante cargado.
- **Docentes:** contraseña inicial con apellido compuesto (`delapena123`); baja bloqueada con asignaciones activas; restablecer contraseña (activo, inexistente, dado de baja); login después de la baja.
- **Asignaciones:** requisitos incompletos, estudiante o docente dado de baja, ya asignado, ids inexistentes, cancelar dos veces, concluir una cancelada, reasignar.
- **Asistencia:** semanas 0, 14, "abc", futura y pasada; registrar dos veces; asignación sin validar; corrección con motivo corto, de la semana actual, sin cuerpo; solicitud inexistente o que no es solicitud; estudiante sin registro del docente, semana 99, asesor sin validar, asignación cancelada.
- **Reportes:** los 6 reportes (PDF y Excel) responden con archivo válido; ids inexistentes dan 404. El PDF de estudiante se revisó como imagen: acentos y diseño correctos.
- **Interfaz:** el panel del admin no mostró errores de consola; los botones de guardar, registrar y enviar se desactivan mientras esperan respuesta.

## 6. Lo que no se probó

- **Restricción por IP** (`IP_EQUIPO_ESTUDIANTE`): necesita un segundo equipo en la red.
- **Carga con el Excel real** de Control de Estadías: el archivo del Drive no estaba disponible en esta sesión.
- **Los PDF de docente y de periodo como imagen:** solo se revisó el de estudiante.
- **Instalación con pm2 en Windows** (`pm2-windows-startup`, `serve` como comando de pm2): se probará hoy en el servidor. Si `pm2-windows-startup` no levanta la app después de reiniciar, alternativas: NSSM o una tarea programada "al iniciar el sistema".
- **Carga con muchos usuarios a la vez** (decenas de estudiantes confirmando el mismo día).
