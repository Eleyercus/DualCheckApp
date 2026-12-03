# DualCheck UT

**Sistema de Validación de Estadías — Universidad Tecnológica de Cadereyta (UTCAD)**

DualCheck UT valida la asistencia semanal de los estudiantes en estadía con **doble confirmación**: el docente asesor registra cada semana y el estudiante la confirma. Incluye carga masiva de estudiantes desde Excel, asignación de asesores, correcciones de semanas pasadas aprobadas por el administrador y reportes en PDF y Excel.

La aplicación funciona dentro de la red local de la universidad y no depende de servicios externos.

## Documentación

Los manuales formales para imprimir o entregar están en **Word y PDF** en [`docs/manuales/`](docs/manuales/): Manual de usuario, Manual de instalación, Manual de operación, Guía de solución de problemas y Ficha del servidor. Se generan a partir de los archivos `.md` de abajo con `scripts/generar_manuales.py` y `scripts/exportar_manuales_pdf.ps1`; si cambias un `.md`, vuelve a generarlos.

| Documento | Para quién | Contenido |
|---|---|---|
| [Manual de usuario](docs/MANUAL_DE_USUARIO.md) | Administradores, docentes y estudiantes | Uso de la aplicación por perfil, ciclo de un cuatrimestre, preguntas frecuentes |
| [Manual de instalación](DEPLOY.md) | Responsable técnico | Instalación del servidor en Windows (automática con script o manual) |
| [Manual de operación](docs/MANUAL_DE_OPERACION.md) | Responsable técnico y TI | Configuración, respaldos y restauración, cuentas, cambios frecuentes, actualizaciones, mantenimiento |
| [Solución de problemas](docs/SOLUCION_DE_PROBLEMAS.md) | Administradores, responsable técnico y TI | Diagnóstico por síntoma y significado de cada mensaje de error |
| [Ficha del servidor](docs/FICHA_DEL_SERVIDOR.md) | Responsable técnico | Plantilla para registrar los datos de la instalación (se llena fuera del repositorio) |
| [Instalación local](docs/INSTALACION_LOCAL.md) | Equipo de desarrollo | Instalar la app en una PC o laptop con datos de prueba |
| [Arquitectura](docs/ARQUITECTURA.md) | Equipo de desarrollo | Modelo de datos, API y flujos |
| [Decisiones de diseño](docs/DECISIONES.md) | Equipo de desarrollo | Qué se decidió y por qué |
| [Estado y pendientes](docs/ESTADO_Y_PENDIENTES.md) | Equipo de desarrollo | Avance, pendientes de producto y bloqueos |
| [Trampas de Windows y PowerShell](docs/DESPLIEGUE_Y_WINDOWS.md) | Equipo de desarrollo | Errores ya vistos al instalar en Windows y su solución |
| [Auditorías](docs/auditorias/) | Equipo de desarrollo | Resultados de las auditorías de calidad |

## Funcionalidades

- Tres perfiles con permisos separados: **administrador**, **docente** y **estudiante**.
- Inicio de sesión con JWT, bloqueo tras 5 intentos fallidos y cambio de contraseña obligatorio en el primer ingreso.
- Periodos de 13 semanas con un solo periodo activo; la semana actual se calcula automáticamente.
- Registro de estudiantes individual o por carga masiva desde Excel, con control de requisitos documentales.
- Asignación de asesores con validación por parte del docente.
- Asistencia semanal con doble confirmación y correcciones retroactivas aprobadas por el administrador.
- Restricción opcional para que los estudiantes solo entren desde un equipo autorizado.
- Reportes por periodo, docente y estudiante en PDF y Excel.
- Bitácora de acciones relevantes.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Cliente | React 19, Vite, React Router, Axios |
| Servidor | Node.js, Express, JWT, bcryptjs, Multer, ExcelJS, PDFKit |
| Base de datos | MySQL 8 (`mysql2`) |
| Producción | Windows, pm2, tareas programadas de Windows |
| Paquetes | pnpm |

## Desarrollo local

Requisitos: Node.js LTS, pnpm y MySQL 8. La guía detallada para Windows está en [Instalación local](docs/INSTALACION_LOCAL.md).

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone https://github.com/Eleyercus/DualCheckApp.git
   cd DualCheckApp/server && pnpm install
   cd ../client && pnpm install
   ```

2. Crea la base de datos desde el esquema:

   ```bash
   mysql -u root -p --default-character-set=utf8mb4 -e "source server/schema.sql"
   ```

3. Crea `server/.env` (no se sube a GitHub):

   ```env
   PORT=3001
   JWT_SECRET=una_clave_larga_y_aleatoria
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=tu_password_de_mysql
   DB_NAME=dualcheck_db
   IP_EQUIPO_ESTUDIANTE=
   ```

4. Crea un administrador de desarrollo y, si quieres, datos de prueba (desde `server/`):

   ```bash
   node scripts/crear_admin.js
   node scripts/seed_datos_prueba.js
   ```

   `crear_admin.js` sin argumentos crea `admin@dualcheck.edu` / `admin123`, **solo para desarrollo**. Los datos de prueba usan correos `@seed.local` y se eliminan con `server/scripts/limpiar_datos_prueba.sql`.

5. Inicia el servidor y el cliente en dos terminales:

   ```bash
   cd server && pnpm dev
   cd client && pnpm dev
   ```

   Abre `http://localhost:5173`. La API responde en `http://localhost:3001`.

### Verificación

Desde `client/`:

```bash
pnpm lint
pnpm build
```

## Estructura del proyecto

```text
client/                  Aplicación React (vistas por perfil, componentes, servicios)
server/src/              API Express: rutas, controladores, middleware y configuración
server/schema.sql        Esquema de la base de datos (fuente de verdad)
server/scripts/          Crear administrador, datos de prueba, migraciones y limpieza
scripts/                 Instalador automático del servidor Windows
docs/                    Manuales y documentación técnica
DEPLOY.md                Manual de instalación del servidor
```

## Contribuir

1. Crea una rama a partir de `main`: `git switch -c nombre-del-cambio`.
2. Ejecuta `pnpm lint` y `pnpm build` en `client/` antes de abrir un pull request.
3. Describe en el pull request qué cambiaste y cómo lo verificaste.
4. **Nunca** incluyas archivos `.env`, contraseñas, tokens ni datos reales de estudiantes. El repositorio es público.

## Soporte

Para reportar un problema o solicitar una mejora, abre un [Issue](https://github.com/Eleyercus/DualCheckApp/issues) con los pasos para reproducirlo, el resultado esperado y el mensaje de error, sin incluir datos sensibles.

## Equipo

Proyecto integrador desarrollado por el grupo 15IEVND4N de la Universidad Tecnológica de Cadereyta con metodología XP (iteraciones). Mantenimiento: [Eleyercus](https://github.com/Eleyercus).
