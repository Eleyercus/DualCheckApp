# Estado y pendientes — DualCheck UT

Corte: **2026-12-03**. Rama base: `main`.

## Resumen

DualCheck UT está **instalado y funcionando en el servidor de la universidad**, accesible desde la red local. Los flujos principales (periodos, carga de estudiantes, asignaciones, doble confirmación, correcciones y reportes) funcionan de punta a punta. Quedan pendientes funciones de edición y mejoras señaladas en la auditoría del 2026-12-03.

## Instalación en producción (2026-12-03)

| Elemento | Estado |
|---|---|
| Servidor | PC Windows 10 Pro de la universidad, IP fija confirmada en el equipo (`Dhcp = Disabled`). Pendiente: confirmación formal de TI de que la IP está reservada |
| Método | Instalador automático `scripts/instalar_servidor.ps1` |
| Software | Git, Node.js LTS y MySQL 8.4 instalados con `winget` (a mano en la sesión, por el problema de PATH de Windows 10 ya corregido en el instalador) |
| Base de datos | `dualcheck_db` creada desde `schema.sql`, usuario `dualcheck`, servicio `MySQL` en automático |
| Procesos | `dualcheck-api` (3001) y `dualcheck-web` (5173) en pm2, guardados con `pm2 save` |
| Arranque automático | Tarea **DualCheck arranque**; los procesos levantan solos después de reiniciar |
| Respaldo | Tarea **DualCheck respaldo** diaria a las 22:00 en `C:\Respaldos`, 30 días; respaldo de prueba correcto |
| Firewall | Reglas para 3001 y 5173 |
| Acceso desde la red | Probado desde el equipo de estudiantes y desde el equipo del administrador. El del administrador, conectado a otra red, al principio no abría; ya tiene acceso. Si otro equipo presenta lo mismo, ver [Solución de problemas, 3.3](SOLUCION_DE_PROBLEMAS.md#33-abre-en-algunos-equipos-y-en-otros-no) |
| Equipo de estudiantes | Restricción `IP_EQUIPO_ESTUDIANTE` activa con la IP del equipo autorizado |
| Administrador | Cuenta creada con el correo institucional del profesor encargado. Se recomienda migrar a una cuenta genérica institucional y crear una cuenta por persona |

Los datos concretos de la instalación (IP, responsables, resguardo de credenciales) se registran en la [Ficha del servidor](FICHA_DEL_SERVIDOR.md), **fuera** del repositorio.

### Pendientes inmediatos de la instalación

1. Confirmar con TI la reserva de las IP del servidor y del equipo de estudiantes.
2. Crear el periodo real con las fechas oficiales de coordinación.
3. Prueba completa con datos reales: carga de estudiantes, alta de docentes, asignación, registro y confirmación de una semana (incluye la restricción del equipo de estudiantes).
4. Acordar con TI la copia de `C:\Respaldos` fuera del servidor.
5. Informar a TI que Windows 10 ya no recibe actualizaciones de seguridad gratuitas.
6. No cambiar la contraseña de Windows del servidor sin actualizar la tarea de arranque ([Manual de operación, 9.3](MANUAL_DE_OPERACION.md#93-cambió-la-contraseña-de-windows-del-servidor)).

## Hecho

- Autenticación JWT, roles, bloqueo por intentos, cambio obligatorio de contraseña.
- Gestión de estudiantes (alta, carga masiva Excel, requisitos, empresa, estatus y bajas), docentes, periodos (incluye cierre de periodo) y asignaciones.
- Asistencia con doble confirmación; panel docente y panel estudiante táctil (sesión de 15 min y cierre por inactividad).
- Correcciones de semanas pasadas con aprobación del administrador.
- Búsqueda, filtros, orden y paginación en los paneles.
- Reportes PDF y Excel por estudiante, docente y periodo.
- Restricción por IP para estudiantes.
- Restablecer contraseña de docentes y estudiantes (PR #8).
- Protección contra registros duplicados por peticiones simultáneas y una sola asignación activa por estudiante (PR #9).
- Manual de instalación del servidor (PR #10) e instalador automático (PR #11).
- Respaldo diario de la base (RNF-14), creado por el instalador.
- Instalación en el servidor de la universidad (2026-12-03).
- Correcciones del instalador encontradas durante la instalación: `winget` en Windows 10, servicio de MySQL y mensajes con `pm2.cmd`.
- Perfil **Vinculación**: registra estudiantes (individual y carga masiva), edita sus datos, requisitos y empresa; el admin administra sus cuentas. Incluye la edición de datos de estudiantes y de su empresa (QA-04). Migración para bases existentes: `server/scripts/migrar_perfil_vinculacion.js` (la corre el instalador al actualizar).
- Documentación formal: [Manual de usuario](MANUAL_DE_USUARIO.md), [Manual de operación](MANUAL_DE_OPERACION.md), [Solución de problemas](SOLUCION_DE_PROBLEMAS.md) y [Ficha del servidor](FICHA_DEL_SERVIDOR.md).

## Pendientes de producto

Detalle de cada hallazgo en la [auditoría del 2026-12-03](auditorias/AUDITORIA_2026-12-03.md).

### Prioridad alta

| Pendiente | Referencia |
|---|---|
| Editar o eliminar periodos (la fecha de inicio decide la semana de todos) | QA-05 |
| Administrar administradores desde la app (alta, baja, cambio de contraseña) | Auditoría §4 |

### Prioridad media

| Pendiente | Referencia |
|---|---|
| Evitar desactivar el único periodo activo | QA-06 |
| Expiración de sesiones de docente y admin, y cierre al cambiar la contraseña | QA-07 |
| Validar el formato de correo en la carga masiva | QA-08 |
| Registrar en bitácora altas, carga masiva, datos de empresa e inicios de sesión | QA-09 |
| Panel del docente adaptable a celular | QA-10 |
| Editar y reactivar docentes | QA-11 |
| Cambio de contraseña voluntario | QA-12 |
| Respuestas 400 en lugar de 500 ante datos inválidos | QA-13 |
| Actualizar dependencias con vulnerabilidades (`xlsx`, Express) | QA-14 |
| Carga masiva de docentes | RF-07 |
| HTTPS en la red local | RNF-07 |

### Prioridad baja

QA-15 a QA-21 (validaciones menores, mensajes y presentación en reportes), tabla `administradores` sin uso, errores de lint preexistentes (`cargar` antes de su declaración), reportes extra con `sede` y `tipo_contrato`, y fechas de inicio por asignación para rezagados (hoy se resuelve con correcciones).

### Mejoras sugeridas

Panel de alertas para el administrador, observaciones por semana, constancia de cumplimiento en PDF, vista previa en la carga masiva, semanas no laborables e historial de periodos para el docente.

## Bloqueos externos

- **TI:** confirmación de IP reservadas, copia externa de respaldos, apertura de segmentos de red si otros equipos lo requieren, plan para Windows 10.
- **Coordinación de Estadías / Subdirección:** fechas oficiales del periodo, lista de rezagados y definición de reportes extra.

## Seguridad

- El `JWT_SECRET` y la contraseña de la BD del servidor son **nuevos y aleatorios**, generados por el instalador; los valores que se expusieron en chats de trabajo solo existen en equipos de desarrollo.
- La cuenta de desarrollo `admin@dualcheck.edu` / `admin123` **no existe** en el servidor.
- Sin HTTPS (RNF-07).

## Contactos del proyecto

- Equipo: Diego (desarrollo, líder), Alan Dibenhi Ledezma Hernández y Giancarlo Villarreal García (pruebas), Ángel Gabriel Ortega Segura y Elisa Paola Martínez Martínez (documentación). Grupo 15IEVND4N.
- Líder oficial: Lic. Nubia Del Carmen Romay Franyutti.
- Asesores/solicitantes: Ing. José Luis García Muñoz, Lic. Flor Edith Sahagún Sánchez, Ing. Omar Alejandro Mata Garza, MEBC. Felipe de Jesús Ramírez Turrubiartes, Ing. Paul Azuara Castillo.
