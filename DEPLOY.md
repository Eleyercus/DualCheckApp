# Manual de instalación del servidor — DualCheck UT (Windows)

Instala DualCheck UT en la computadora de la universidad que hará de servidor en la red local. Sigue los pasos en orden. Todo se ejecuta en **PowerShell** en esa máquina.

- Cambia cada `<...>` por tu valor. No guardes contraseñas reales en este archivo ni las subas a GitHub.
- Cada bloque es un comando. Cópialos uno por uno.
- Errores conocidos y su solución: [Solución de problemas](docs/SOLUCION_DE_PROBLEMAS.md) y [Trampas de Windows y PowerShell](docs/DESPLIEGUE_Y_WINDOWS.md).
- Después de instalar, la operación diaria (respaldos, cambios de configuración, actualizaciones) está en el [Manual de operación](docs/MANUAL_DE_OPERACION.md).
- Probado en Windows 10 Pro y Windows 11 con PowerShell 5.1.

Hay dos formas de instalar. Haz **una** de las dos:

- **Instalación automática** (recomendada): un script hace todo y solo te pide contraseñas y confirmaciones.
- **Instalación manual** (pasos 0 a 12): los mismos pasos, uno por uno. Úsala si el script falla en algún paso o si quieres entender cada cosa.

---

## Instalación automática

El script [`scripts/instalar_servidor.ps1`](scripts/instalar_servidor.ps1) hace los pasos 1 a 10 de la instalación manual y verifica que la API y la web respondan.

### Qué hace solo

- Configura la zona horaria y desactiva la suspensión.
- Instala Git, Node.js y MySQL con `winget` (te pide confirmar sus licencias).
- Deja MySQL en inicio automático. Si MySQL quedó instalado sin configurar, crea su servicio.
- Clona el repo en `C:\DualCheckApp` (o descarga los cambios si ya existe).
- Crea la base con `schema.sql`. Si la base ya tiene tablas, **no** la vuelve a crear: aplica las migraciones y conserva los datos.
- Crea el usuario `dualcheck` de MySQL, el archivo `server\.env` (sin BOM, con un `JWT_SECRET` aleatorio) y el administrador de la app.
- Compila el cliente con la IP del servidor y levanta la API y la web con pm2.
- Abre los puertos del firewall.
- Crea la tarea de arranque al encender la PC y la de respaldo diario, y hace un respaldo de prueba.

### Qué te pide a ti

Las contraseñas no se ven al escribirlas y no quedan en el registro de la instalación.

1. **La contraseña de `root` de MySQL.** Si MySQL es nuevo, te pide elegirla.
2. **Una contraseña para el usuario `dualcheck` de la base.** No tienes que recordarla: queda guardada en `server\.env`. Debe tener 12 caracteres o más, con letras y números, sin espacios, comillas, `\`, `#`, `$` ni `` ` ``.
3. **El correo y la contraseña del administrador de la app.**
4. **Qué IP usarán los demás equipos.** Detecta las de la PC y propone primero la que tiene salida a la red.
5. **La contraseña de tu usuario de Windows**, para que la app arranque aunque nadie inicie sesión.

### Antes de ejecutarlo

1. **IP del servidor.** Revisa si ya es fija:

   ```powershell
   Get-NetIPInterface -AddressFamily IPv4 -ConnectionState Connected | Select-Object InterfaceAlias, Dhcp
   ```

   `Dhcp = Disabled` indica IP fija. Aun así, pide a TI que confirme que esa IP está reservada o fuera del rango del DHCP, para que no se la asignen a otro equipo. No configures una IP fija por tu cuenta sin que TI te la autorice.

2. **Puertos libres.** Si la PC ya da otros servicios, revisa que nadie use los puertos de la app. Si el comando no muestra nada, están libres:

   ```powershell
   Get-NetTCPConnection -State Listen -LocalPort 3001,5173,3306 -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess
   ```

3. **winget.** El script instala lo que falte con `winget`. Revisa si responde:

   ```powershell
   winget --version
   ```

   En **Windows 10** es común que no lo encuentre en PowerShell como administrador aunque esté instalado. El script lo busca solo, así que puedes continuar. Si no hay `winget` en absoluto (por ejemplo, la Store está bloqueada), instala a mano Git, Node.js LTS y MySQL 8 desde sus sitios oficiales; el script detecta que ya están y continúa.

### Cómo ejecutarlo

1. Abre PowerShell **como administrador**.
2. Descarga el script:

```powershell
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest https://raw.githubusercontent.com/Eleyercus/DualCheckApp/main/scripts/instalar_servidor.ps1 -OutFile "$env:USERPROFILE\Downloads\instalar_servidor.ps1" -UseBasicParsing
```

3. Ejecútalo:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\Downloads\instalar_servidor.ps1"
```

Si ya tienes el repo clonado, también puedes ejecutar `C:\DualCheckApp\scripts\instalar_servidor.ps1` con el mismo comando.

### Si algo falla

- El script se detiene con un mensaje y guarda el registro en `C:\Users\<tu usuario>\dualcheck_instalacion_<fecha>.log`.
- Corrige lo que indique y vuelve a ejecutarlo: los pasos ya hechos se saltan.
- Si `winget` no puede instalar MySQL, instálalo con MySQL Installer (paso 1 de la instalación manual) y vuelve a ejecutar el script.
- Mensajes como `[PM2][ERROR] Process or Namespace ... not found`, `npm warn install-scripts` o `Tarball download average speed` son normales. La lista completa está en [Solución de problemas, sección 8](docs/SOLUCION_DE_PROBLEMAS.md#8-problemas-durante-la-instalación).

### Al terminar

Haz a mano lo que el script no puede hacer:

1. **Prueba de reinicio:** reinicia la PC, espera 2 minutos y abre la app desde otro equipo.
2. **Prueba desde otros equipos de la red**, incluido el del administrador. Si no abre, revisa [Solución de problemas, sección 3](docs/SOLUCION_DE_PROBLEMAS.md#3-la-aplicación-no-abre): suele ser un proxy o una red separada que TI debe abrir.
3. **Confirmar con TI** la IP fija del servidor y la del equipo de estudiantes.
4. **Restricción del equipo de estudiantes** (paso 11), si ya se conoce su IP.
5. **Crear el periodo real** (paso 10).
6. **Copiar los respaldos** fuera de la PC.
7. **Llenar la [Ficha del servidor](docs/FICHA_DEL_SERVIDOR.md)** y resguardar las contraseñas.

Los comandos de pm2 se ejecutan en **PowerShell como administrador** y con `.cmd` (`pm2.cmd list`, `pm2.cmd logs`): así funcionan aunque Windows tenga bloqueada la ejecución de scripts.

---

## Instalación manual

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

Instala Git, Node.js LTS y MySQL 8. Con `winget` es un comando por programa. En Windows 10, si `winget` no se reconoce, mira la sección *Antes de ejecutarlo* de la instalación automática:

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

Deja el servicio de MySQL en inicio **automático**. Si queda en "Manual", después de un reinicio la base no arranca y la app falla. El nombre del servicio depende de la versión (`MySQL80`, `MySQL84` o `MySQL`):

```powershell
Get-Service MySQL* | Set-Service -StartupType Automatic
```

`winget install Oracle.MySQL` instala solo los programas, sin configurar el servidor ni crear el servicio. Si `Get-Service MySQL*` no muestra nada, usa la instalación automática (que lo configura) o MySQL Installer.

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

Agrega MySQL al PATH de esta ventana (toma la carpeta de la versión instalada):

```powershell
$env:Path += ";" + (Get-ChildItem 'C:\Program Files\MySQL\MySQL Server *\bin' | Select-Object -Last 1).FullName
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

Si falla, revisa el log: `pm2 logs dualcheck-api --lines 50`. Si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `pm2.cmd` en lugar de `pm2`.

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
& "C:\Program Files\MySQL\MySQL Server <VERSION>\bin\mysqldump.exe" --defaults-extra-file=C:\DualCheckApp\respaldo.cnf --single-transaction --no-tablespaces --default-character-set=utf8mb4 --databases dualcheck_db --result-file=$destino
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

Escribe `pm2.cmd` si PowerShell bloquea `pm2`. La referencia completa está en el [Manual de operación](docs/MANUAL_DE_OPERACION.md).

```powershell
pm2.cmd list
```

```powershell
pm2.cmd logs dualcheck-api --lines 50
```

```powershell
pm2.cmd restart all --update-env
```

| Síntoma | Qué revisar |
|---|---|
| `Access denied for user 'dualcheck'@'localhost'` | La contraseña de `server\.env` debe ser la misma que la del paso 4 |
| La app abre pero no deja iniciar sesión | `VITE_API_URL` en `client\.env.production`; recompila con `pnpm build` |
| No abre desde otro equipo | Firewall del paso 7, firewall de la red (TI), proxy del navegador o red separada |
| Después de reiniciar la PC no funciona | Que el servicio de MySQL (`Get-Service MySQL*`) esté en automático y que la tarea "DualCheck arranque" exista y tenga la contraseña de Windows vigente |

Más casos en [Solución de problemas](docs/SOLUCION_DE_PROBLEMAS.md).
