# Manual de instalación del servidor — DualCheck UT (Windows)

Instala DualCheck UT en la computadora de la universidad que hará de servidor en la red local. Sigue los pasos en orden. Todo se ejecuta en **PowerShell** en esa máquina.

- Cambia cada `<...>` por tu valor. No guardes contraseñas reales en este archivo ni las subas a GitHub.
- Cada bloque es un comando. Cópialos uno por uno.
- Errores conocidos de Windows y su solución: [`docs/DESPLIEGUE_Y_WINDOWS.md`](docs/DESPLIEGUE_Y_WINDOWS.md).

---

## 0. Antes de empezar

- Necesitas una cuenta con permisos de **administrador** en la máquina.
- Pide a TI una **IP fija** o una reserva DHCP para el servidor y anótala. Puedes ver la IP actual con `ipconfig`.
  - Esa IP queda escrita en el cliente al compilarlo (`VITE_API_URL`). Si cambia, la app deja de abrir en todos los equipos hasta volver a compilar.
- Si te conectas por Escritorio Remoto: `mstsc /v:<IP_DEL_SERVIDOR>`.

## 1. Preparar Windows (PowerShell como administrador)

Clic derecho en PowerShell → "Ejecutar como administrador".

La semana actual de la estadía se calcula con el reloj del servidor, así que pon la zona horaria de Ciudad de México:

```powershell
tzutil /s "Central Standard Time (Mexico)"
```

Evita que la PC se suspenda (si se duerme, la app se cae):

```powershell
powercfg /change standby-timeout-ac 0
```

```powershell
powercfg /hibernate off
```

Instala Git, Node.js LTS y MySQL 8.0. Con `winget` es un comando por programa:

```powershell
winget install Git.Git
```

```powershell
winget install OpenJS.NodeJS.LTS
```

```powershell
winget install Oracle.MySQL
```

Si no hay `winget`, descarga los instaladores:
- Git: https://git-scm.com/download/win
- Node.js LTS: https://nodejs.org
- MySQL Installer: https://dev.mysql.com/downloads/installer/ (instala "Server")

Al configurar MySQL, elige y **anota** la contraseña de `root`.

Deja el servicio de MySQL en inicio **automático**. Si queda en "Manual", después de un reinicio la base no arranca y la app falla:

```powershell
Set-Service MySQL80 -StartupType Automatic
```

Cierra esta ventana de administrador.

## 2. Herramientas de Node (PowerShell normal)

Abre una PowerShell **normal**, sin administrador. Permite que corran los comandos `pnpm` y `pm2`:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

```powershell
npm install -g pnpm pm2
```

Si `npm` no se reconoce, cierra y vuelve a abrir PowerShell para que tome el PATH nuevo.

## 3. Descargar el código

```powershell
git clone https://github.com/Eleyercus/DualCheckApp.git C:\DualCheckApp
```

## 4. Crear la base de datos

Agrega MySQL al PATH de esta ventana:

```powershell
$env:Path += ";C:\Program Files\MySQL\MySQL Server 8.0\bin"
```

Crea la base y las tablas desde `schema.sql`. En PowerShell no funciona `mysql < archivo.sql`; se usa `source`:

```powershell
mysql -u root -p --default-character-set=utf8mb4 -e "source C:/DualCheckApp/server/schema.sql"
```

Crea un usuario propio para la app (no uses `root` en la app):

```powershell
mysql -u root -p -e "CREATE USER 'dualcheck'@'localhost' IDENTIFIED BY '<CONTRASEÑA_BD>'; GRANT ALL PRIVILEGES ON dualcheck_db.* TO 'dualcheck'@'localhost'; FLUSH PRIVILEGES;"
```

Comprueba que la base trae las restricciones contra duplicados (debe mostrar 2 filas):

```powershell
mysql -u root -p dualcheck_db -e "SHOW INDEX FROM asistencia WHERE Key_name='uq_asignacion_semana'"
```

## 5. Backend (API)

Genera un `JWT_SECRET` nuevo y cópialo:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Crea `server\.env`. Usa `-Encoding ascii`: con `Out-File -Encoding utf8`, PowerShell 5.1 agrega una marca invisible (BOM) y la primera variable no se lee.

```powershell
@"
PORT=3001
DB_HOST=localhost
DB_USER=dualcheck
DB_PASSWORD=<CONTRASEÑA_BD>
DB_NAME=dualcheck_db
JWT_SECRET=<EL_SECRETO_GENERADO>
IP_EQUIPO_ESTUDIANTE=
"@ | Set-Content -Encoding ascii C:\DualCheckApp\server\.env
```

```powershell
cd C:\DualCheckApp\server; pnpm install
```

Crea el administrador real. **No** ejecutes `seed_datos_prueba.js` ni uses la cuenta de desarrollo `admin@dualcheck.edu` / `admin123` en el servidor.

```powershell
node scripts/crear_admin.js <correo_admin> <contraseña_fuerte>
```

La contraseña queda en el historial de PowerShell. Cierra la ventana al terminar este paso o borra el historial.

Levanta la API con pm2:

```powershell
pm2 start src/index.js --name dualcheck-api
```

Comprueba que responde. Debe decir "Servidor DualCheck funcionando correctamente":

```powershell
Invoke-RestMethod http://localhost:3001/
```

Si falla, revisa el log: `pm2 logs dualcheck-api --lines 50`.

## 6. Frontend (cliente web)

Escribe la IP del servidor en la configuración del cliente:

```powershell
"VITE_API_URL=http://<IP_DEL_SERVIDOR>:3001/api" | Set-Content -Encoding ascii C:\DualCheckApp\client\.env.production
```

```powershell
cd C:\DualCheckApp\client; pnpm install; pnpm build
```

Sirve la carpeta `dist` con el servidor estático que ya trae pm2. En Windows es más confiable que `pm2 start "serve ..."`.

```powershell
pm2 serve dist 5173 --spa --name dualcheck-web
```

Guarda la lista de procesos para poder restaurarla al reiniciar:

```powershell
pm2 save
```

## 7. Firewall (PowerShell como administrador)

```powershell
New-NetFirewallRule -DisplayName "DualCheck API" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow
```

```powershell
New-NetFirewallRule -DisplayName "DualCheck Web" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow
```

Si la red de la universidad tiene otro firewall, pide a TI que permita los puertos 3001 y 5173 hacia el servidor.

## 8. Arranque automático al encender la PC

No uses `pm2-windows-startup`: solo levanta la app cuando alguien **inicia sesión** en Windows. En su lugar, crea una tarea programada que restaure pm2 al encender la PC, aunque nadie inicie sesión. Pedirá la contraseña de tu usuario de Windows:

```powershell
schtasks /create /tn "DualCheck arranque" /tr "C:\Users\$env:USERNAME\AppData\Roaming\npm\pm2.cmd resurrect" /sc onstart /ru $env:USERNAME /rp *
```

**Prueba obligatoria:**
1. Reinicia la PC y **no** inicies sesión.
2. Desde otro equipo, abre `http://<IP_DEL_SERVIDOR>:5173`. Si la app abre, el arranque automático funciona.

## 9. Respaldo diario de la base de datos

Crea la carpeta de respaldos:

```powershell
New-Item -ItemType Directory -Force C:\Respaldos
```

Guarda la contraseña del usuario de la base en un archivo de opciones, para que no quede escrita en el comando del respaldo:

```powershell
"[client]`nuser=dualcheck`npassword=<CONTRASEÑA_BD>" | Set-Content -Encoding ascii C:\DualCheckApp\respaldo.cnf
```

Crea el script de respaldo:

```powershell
@'
$destino = "C:\Respaldos\dualcheck_$(Get-Date -Format yyyy-MM-dd_HHmm).sql"
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" --defaults-extra-file=C:\DualCheckApp\respaldo.cnf --single-transaction --no-tablespaces --default-character-set=utf8mb4 --databases dualcheck_db --result-file=$destino
Get-ChildItem C:\Respaldos\dualcheck_*.sql | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item
'@ | Set-Content -Encoding ascii C:\DualCheckApp\respaldo.ps1
```

Qué hace el script:
- Guarda una copia por fecha en `C:\Respaldos` y borra las de más de 30 días.
- `--defaults-extra-file` debe ir antes que las demás opciones de `mysqldump`.
- `--no-tablespaces` evita el error de permiso `PROCESS` con el usuario `dualcheck`.
- `--result-file` evita que la salida quede en UTF-16, que es lo que pasa con `>` en PowerShell.

Pruébalo una vez a mano. Debe aparecer un `.sql` en `C:\Respaldos`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File C:\DualCheckApp\respaldo.ps1
```

Prográmalo todos los días a las 22:00:

```powershell
schtasks /create /tn "DualCheck respaldo" /tr "powershell -NoProfile -ExecutionPolicy Bypass -File C:\DualCheckApp\respaldo.ps1" /sc daily /st 22:00 /ru $env:USERNAME /rp *
```

Copia `C:\Respaldos` a una USB o a Drive con regularidad: si el disco falla, se pierden la base y los respaldos juntos.

Para restaurar un respaldo:

```powershell
mysql -u root -p --default-character-set=utf8mb4 -e "source C:/Respaldos/<archivo>.sql"
```

## 10. Probar desde otra computadora de la red

1. Abre `http://<IP_DEL_SERVIDOR>:5173` y entra con el administrador del paso 5.
2. Crea el **periodo real**. Revisa la **fecha de inicio** antes de guardar: de ella sale la semana actual de todos y todavía no se puede editar desde la app.
3. Prueba el flujo con un docente y un estudiante ficticios. Después dalos de baja.
4. No cargues estudiantes reales hasta que coordinación de estadías confirme fechas y datos.

## 11. Restricción por IP de estudiantes (opcional)

Si `IP_EQUIPO_ESTUDIANTE` está vacía, los estudiantes pueden entrar desde cualquier equipo de la red. Para limitar el acceso al equipo de recepción:

1. En ese equipo, ejecuta `ipconfig` y anota su IP. Debe ser fija, igual que la del servidor.
2. Pon esa IP en `C:\DualCheckApp\server\.env`. Para varios equipos, separa las IP con comas.
3. Reinicia la API para que lea el cambio:

```powershell
pm2 restart dualcheck-api --update-env
```

## 12. Actualizar la app cuando haya cambios en GitHub

Descarga los cambios:

```powershell
cd C:\DualCheckApp; git pull
```

Actualiza la API:

```powershell
cd C:\DualCheckApp\server; pnpm install; pm2 restart dualcheck-api
```

Recompila el cliente y reinícialo:

```powershell
cd C:\DualCheckApp\client; pnpm install; pnpm build; pm2 restart dualcheck-web
```

Haz un respaldo (paso 9) antes de actualizar. Si el cambio trae una migración (`server/scripts/migrar_*.js`), córrela desde `server` después del respaldo.

## Comandos útiles

```powershell
pm2 list
```

```powershell
pm2 logs dualcheck-api --lines 50
```

```powershell
pm2 restart all --update-env
```

| Síntoma | Qué revisar |
|---|---|
| `Access denied for user 'dualcheck'@'localhost'` | La contraseña de `server\.env` debe ser la misma que la del paso 4 |
| La app abre pero no deja iniciar sesión | `VITE_API_URL` en `client\.env.production`; recompila con `pnpm build` |
| No abre desde otro equipo | Firewall del paso 7 y firewall de la red (TI) |
| Después de reiniciar la PC no funciona | Que el servicio `MySQL80` esté en automático y que exista la tarea "DualCheck arranque" |
