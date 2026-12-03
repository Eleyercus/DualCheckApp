# Despliegue en Windows y trampas de PowerShell

Manual completo: [`DEPLOY.md`](../DEPLOY.md) (la forma recomendada es el instalador automático). Aquí van el resumen de la instalación manual y los errores de Windows y PowerShell que ya ocurrieron en el proyecto. Para fallas de operación, consulta [Solución de problemas](SOLUCION_DE_PROBLEMAS.md).

## Objetivo

Una PC Windows de la universidad que hace de servidor en la red local (IP fija), sin Node ni MySQL al inicio.

## Secuencia resumida

El detalle de cada paso está en `DEPLOY.md`.

```powershell
# Como administrador
tzutil /s "Central Standard Time (Mexico)"
powercfg /change standby-timeout-ac 0
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Oracle.MySQL
Get-Service MySQL* | Set-Service -StartupType Automatic

# PowerShell normal
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
npm install -g pnpm pm2
git clone https://github.com/Eleyercus/DualCheckApp.git C:\DualCheckApp

# BD (schema.sql crea la base) + usuario propio
mysql -u root -p --default-character-set=utf8mb4 -e "source C:/DualCheckApp/server/schema.sql"

# Backend: crear .env (ver abajo), luego
cd C:\DualCheckApp\server ; pnpm install
node scripts/crear_admin.js <correo> <contraseña>
pm2 start src/index.js --name dualcheck-api

# Frontend: crear .env.production, luego
cd C:\DualCheckApp\client ; pnpm install ; pnpm build
pm2 serve dist 5173 --spa --name dualcheck-web
pm2 save

# Arranque sin iniciar sesión (no usar pm2-windows-startup)
schtasks /create /tn "DualCheck arranque" /tr "C:\Users\$env:USERNAME\AppData\Roaming\npm\pm2.cmd resurrect" /sc onstart /ru $env:USERNAME /rp *
```

Puertos a abrir en el firewall: 3001 (API) y 5173 (web). Respaldo diario: paso 9 de `DEPLOY.md`.

Crear los `.env` sin BOM:

```powershell
Set-Content -Path C:\DualCheckApp\server\.env -Encoding ascii -Value @(
  'PORT=3001',
  'JWT_SECRET=<clave larga y aleatoria>',
  'DB_HOST=localhost',
  'DB_USER=dualcheck',
  'DB_PASSWORD=<password>',
  'DB_NAME=dualcheck_db',
  'IP_EQUIPO_ESTUDIANTE='
)
Set-Content -Path C:\DualCheckApp\client\.env.production -Encoding ascii -Value 'VITE_API_URL=http://<IP>:3001/api'
```

Verificación del backend (es POST, no GET):

```powershell
Invoke-RestMethod -Uri http://localhost:3001/api/auth/login -Method Post -ContentType 'application/json' -Body '{"correo":"x","password":"y"}'
```

Un 401 "Credenciales incorrectas" significa que la API y la BD responden. `GET /` devuelve el mensaje de health.

## Errores ya vistos y su solución

| Síntoma | Causa | Solución |
|---|---|---|
| `npm.ps1 cannot be loaded` | Execution policy | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` o usar `cmd` |
| `mysql` no se reconoce | MySQL no está en PATH | Agregar `C:\Program Files\MySQL\MySQL Server <versión>\bin` al PATH y reabrir PowerShell |
| `<` no soportado | PowerShell no redirige entrada | `mysql -u root -p --default-character-set=utf8mb4 -e "source C:/ruta/archivo.sql"` (con `Get-Content \|` PowerShell 5.1 puede romper los acentos) |
| La app no levanta tras reiniciar si nadie inicia sesión | `pm2-windows-startup` usa el inicio de sesión del usuario | Tarea programada `onstart` con `pm2 resurrect` (ver `DEPLOY.md`, paso 8) |
| La app falla tras reiniciar: no conecta a MySQL | Servicio de MySQL en inicio Manual | `Get-Service MySQL* \| Set-Service -StartupType Automatic` |
| `mysqldump: Access denied; you need the PROCESS privilege` | MySQL 8 intenta respaldar tablespaces | Agregar `--no-tablespaces` |
| `pm2 start "serve -s dist ..."` no levanta o se reinicia en bucle | `serve` es un `.cmd` en Windows | `pm2 serve dist 5173 --spa --name dualcheck-web` |
| Dump con caracteres rotos / UTF-16 | `>` escribe UTF-16 | `mysqldump --result-file=... --default-character-set=utf8mb4` |
| `.env` con primera variable ignorada | BOM de `Out-File -Encoding utf8` en PS 5.1 | `Set-Content -Encoding ascii` |
| Líneas del `.env` ejecutadas como comandos | Se pegaron en la consola en vez de a un archivo | Escribirlas con `Set-Content` |
| `curl` hace GET y falla con login | `curl` es alias de `Invoke-WebRequest` | `Invoke-RestMethod -Method Post` |
| `Access denied for user 'dualcheck'@'localhost'` | Usuario no existe o contraseña distinta a `.env` | `CREATE USER`/`ALTER USER ... IDENTIFIED BY`, `GRANT ALL ON dualcheck_db.*`, `FLUSH PRIVILEGES`, luego `pm2 flush` y `pm2 restart all --update-env` |
| `Table 'dualcheck_db.periodos' doesn't exist` | BD creada con esquema incompleto | Reimportar `schema.sql` |
| Login falla con `ERR_CONNECTION_REFUSED` | Backend no corriendo | Revisar `pm2 status` / `pnpm dev` |
| `git commit ... git push` en una línea | Se interpreta como argumentos | Separar con salto de línea o `;` |
| `git apply` falla | CRLF / archivos divergidos | Reemplazar archivos completos |
| mojibake en consola | Codificación cp850 | `chcp 65001` y `--default-character-set=utf8mb4` |
| `winget` no se reconoce en PowerShell como administrador (Windows 10) | App Installer instalado, pero su carpeta no está en el PATH de esa sesión | El instalador lo busca solo. A mano: `$wg = Resolve-Path "C:\Program Files\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe" \| Select-Object -Last 1 -ExpandProperty Path; $env:Path += ";$wg"` |
| `Add-AppxPackage ... 0x80073D02 ... recursos en uso` | App Installer ya está instalado y abierto | No hay que reinstalarlo; usar la fila anterior |
| La ruta de `winget` agregada a mano desaparece dentro del instalador | El script recarga el PATH desde el registro de Windows | Corregido: el instalador llama a `winget` con su ruta completa |
| `Get-Service : No se encuentra ningún servicio con el nombre 'Service successfully installed.'` | La salida de `mysqld --install` se mezclaba con el valor que devuelve la función (en PowerShell, todo lo que se imprime dentro de una función forma parte de su resultado) | Corregido con `\| Out-Host`. El servicio sí se había creado: volver a ejecutar el instalador |
| `winget install Oracle.MySQL` termina pero no hay servicio de MySQL | Ese paquete solo copia los programas (MySQL 8.4) | El instalador inicializa la carpeta de datos y registra el servicio `MySQL` |
| `pm2 : ... la ejecución de scripts está deshabilitada` | PowerShell intenta abrir `pm2.ps1` | Usar `pm2.cmd`; la tarea de arranque ya usa `pm2.cmd` |
| La app abre en unos equipos y en otros no | Los equipos están en segmentos de red distintos, o el navegador usa un proxy | `Test-NetConnection <IP> -Port 5173`: si falla, TI debe abrir el paso entre segmentos; si funciona, agregar la IP a las excepciones del proxy |
| `$env:C:\Program Files\... += ...` da error de sintaxis | Se pegó la ruta en lugar de la palabra `Path` | El comando es literal: `$env:Path += ";<ruta>"` |

## Antes de abrir a usuarios reales

1. Rotar secretos y cambiar contraseña del admin.
2. Reset total solo si la BD tiene datos ficticios.
3. Crear el periodo real con fechas confirmadas por Coordinación.
4. Definir la IP del equipo de estudiantes y poner `IP_EQUIPO_ESTUDIANTE`.
5. Programar respaldo diario con `mysqldump` y Task Scheduler (`DEPLOY.md`, paso 9) y probar una restauración.
