# Decisiones de diseño — DualCheck UT

| # | Decisión | Motivo |
|---|---|---|
| 1 | **Doble confirmación** docente + estudiante por semana | Requisito central: validar asistencia real en estadías |
| 2 | **Un solo periodo activo global**; semana calculada desde `fecha_inicio` (13 semanas) | Simplicidad; 3 cuatrimestres/año |
| 3 | **Rezagados vía solicitud de corrección**, sin fechas de inicio por asignación | Evitar rediseñar el modelo; el volumen (~10) es manejable |
| 4 | Correcciones guardadas en `bitacora` como JSON | Evitar una tabla nueva; queda auditoría gratis |
| 5 | Motivo de corrección >= 10 caracteres | Evitar justificaciones vacías |
| 6 | Bloqueo de 5 intentos / 15 min | Seguridad básica sin infraestructura extra |
| 7 | Cambio de contraseña obligatorio en el primer login | Contraseñas iniciales previsibles (matrícula, apellido+123) |
| 8 | JWT de estudiante 15 min; docente/admin sin expiración | Equipo compartido de estudiantes vs. dispositivos personales |
| 9 | Restricción por IP del estudiante por variable de entorno, apagada por defecto | El equipo de estudiantes aún no está definido; se activa al conocer su IP |
| 10 | IP validada en login **antes** de revisar contraseña | No filtrar si la contraseña es correcta desde un equipo no autorizado |
| 11 | `VITE_API_URL` en tiempo de build | La URL de la API varía por despliegue; evita `localhost` hardcodeado |
| 12 | `schema.sql` como fuente de verdad (sin migraciones) | Proyecto pequeño; se verificó contra la BD real |
| 13 | pm2 + `serve` en Windows en vez de IIS/servicios | Menos fricción para un equipo junior |
| 14 | Datos de prueba solo con dominio `seed.local` | Limpieza segura y reversible |
| 15 | Reset total solo para datos ficticios; nunca en producción con datos reales | Es irreversible |
| 16 | Nombre del producto: **DualCheck UT**; metodología XP con "iteraciones" | Pedido explícito del cliente/equipo |
| 17 | Se mantiene `administradores` aunque no se use, a la espera de decidir | No tocar esquema verificado sin acuerdo |
| 18 | No se corrigen aún los errores de lint preexistentes | No afectan ejecución; prioridad baja |
| 19 | "Restablecer contraseña" genera una temporal aleatoria en vez de volver a la inicial | La matrícula y el apellido + 123 son fáciles de adivinar; la temporal se entrega en persona y se cambia al entrar |
| 20 | Un estudiante solo puede tener una asignación activa en todo el sistema (no solo en el periodo activo), garantizado con un índice único | Al activar un periodo nuevo sin cerrar el anterior, el estudiante quedaba con dos asignaciones activas y veía la equivocada (QA-03 de la auditoría 2026-12-03) |
| 21 | Los registros que no deben repetirse se protegen en la BD (`UNIQUE`) y con operaciones condicionales o `SELECT ... FOR UPDATE`, no solo revisando antes de insertar | Dos peticiones simultáneas pasaban la revisión y duplicaban asignaciones, semanas y aprobaciones (QA-01 y QA-02) |
| 22 | Instalación del servidor con un script de PowerShell (`scripts/instalar_servidor.ps1`) que se puede ejecutar varias veces | Reduce errores de un equipo junior; volver a ejecutarlo sirve también para actualizar, cambiar la IP o reparar sin perder datos |
| 23 | El instalador llama a `winget` con su ruta completa y no depende del PATH | En Windows 10, PowerShell como administrador no encuentra `winget` aunque esté instalado (instalación del 2026-12-03) |
| 24 | Los comandos de pm2 se documentan como `pm2.cmd` | Funciona aunque Windows bloquee la ejecución de scripts, sin tener que relajar esa política |
| 25 | IP fija del servidor y del equipo de estudiantes asignadas o confirmadas por TI, nunca configuradas por cuenta propia | Una IP fija elegida sin TI puede chocar con otra asignada por DHCP y tirar el servicio |
| 26 | El primer administrador del servidor usa el correo institucional del profesor encargado, de forma provisional | Se prefirió no detener la instalación; la app no envía correos, el correo solo es el usuario. Se migrará a una cuenta genérica y a una cuenta por persona |
| 27 | La documentación formal se divide en manual de usuario, manual de operación, solución de problemas y ficha del servidor | Cada documento tiene un lector distinto (usuarios, responsable técnico, TI); la ficha con datos reales se llena fuera del repositorio porque es público |

## Convenciones de documentación

Formato UTCAD: Arial 12, interlineado 1.5, justificado, títulos en mayúsculas y negritas. Evitar mencionar "sprints".
