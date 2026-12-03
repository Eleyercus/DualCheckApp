# MANUAL DE OPERACIÓN DEL SERVIDOR — DUALCHECK UT

**Administración técnica, configuración y mantenimiento**
Universidad Tecnológica de Cadereyta (UTCAD)

| Dato | Valor |
|---|---|
| Versión del documento | 1.0 |
| Fecha | 3 de diciembre de 2026 |
| Dirigido a | Responsable técnico de la aplicación y personal de TI |
| Documentos relacionados | [Manual de instalación](../DEPLOY.md) · [Manual de usuario](MANUAL_DE_USUARIO.md) · [Solución de problemas](SOLUCION_DE_PROBLEMAS.md) · [Ficha del servidor](FICHA_DEL_SERVIDOR.md) |

---

## Contenido

1. [Alcance](#1-alcance)
2. [Componentes de la instalación](#2-componentes-de-la-instalación)
3. [Ubicación de archivos](#3-ubicación-de-archivos)
4. [Configuración](#4-configuración)
5. [Operación diaria](#5-operación-diaria)
6. [Tareas programadas](#6-tareas-programadas)
7. [Respaldos y restauración](#7-respaldos-y-restauración)
8. [Cuentas y contraseñas](#8-cuentas-y-contraseñas)
9. [Cambios de configuración frecuentes](#9-cambios-de-configuración-frecuentes)
10. [Actualizar la aplicación](#10-actualizar-la-aplicación)
11. [Inicio y cierre de cuatrimestre](#11-inicio-y-cierre-de-cuatrimestre)
12. [Seguridad](#12-seguridad)
13. [Plan de mantenimiento](#13-plan-de-mantenimiento)

---

## 1. Alcance

Este manual describe cómo operar el servidor de DualCheck UT una vez instalado: revisar que funcione, cambiar su configuración, respaldar y restaurar la información, administrar cuentas y actualizar la aplicación.

Para instalar desde cero consulta el [Manual de instalación](../DEPLOY.md). Para fallas concretas, la guía de [Solución de problemas](SOLUCION_DE_PROBLEMAS.md).

### 1.1 Convenciones

- Todos los comandos se ejecutan en **PowerShell como administrador** en el servidor: clic derecho en PowerShell → *Ejecutar como administrador*.
- Los comandos de pm2 se escriben con **`.cmd`** (`pm2.cmd list`). Así funcionan aunque Windows tenga bloqueada la ejecución de scripts (`pm2.ps1`).
- `<valor>` indica un dato que debes sustituir.
- Nunca escribas contraseñas en documentos, chats o archivos que se suban a GitHub. El repositorio es **público**.

---

## 2. Componentes de la instalación

```
 Equipos de la red (navegador)
          │  http://<IP_DEL_SERVIDOR>:5173
          ▼
 ┌─────────────────────────── Servidor Windows ───────────────────────────┐
 │  dualcheck-web  (pm2, puerto 5173)  →  sirve client\dist               │
 │  dualcheck-api  (pm2, puerto 3001)  →  Node.js + Express               │
 │  MySQL          (servicio Windows, puerto 3306, solo local)            │
 │  Tarea "DualCheck arranque"  →  pm2 resurrect al encender la PC        │
 │  Tarea "DualCheck respaldo"  →  mysqldump diario a las 22:00           │
 └────────────────────────────────────────────────────────────────────────┘
```

| Componente | Detalle |
|---|---|
| Cliente web | React compilado en `C:\DualCheckApp\client\dist`, servido por pm2 en el puerto **5173** (`dualcheck-web`) |
| API | Node.js + Express en el puerto **3001** (`dualcheck-api`) |
| Base de datos | MySQL 8, base `dualcheck_db`, usuario `dualcheck`. El puerto 3306 **no** se abre en el firewall |
| Gestor de procesos | pm2, instalado para el usuario de Windows que hizo la instalación |
| Servicio de MySQL | `MySQL` si lo creó el instalador automático; `MySQL80` o `MySQL84` si se usó MySQL Installer. Para verlo: `Get-Service MySQL*` |
| Arranque | Tarea programada **DualCheck arranque**: ejecuta `pm2 resurrect` un minuto después de encender la PC, aunque nadie inicie sesión |
| Respaldo | Tarea programada **DualCheck respaldo**: diario a las 22:00, como SYSTEM, conserva 30 días |

Puertos que deben estar abiertos hacia el servidor: **5173** (web) y **3001** (API). El navegador de cada usuario se conecta a los dos.

---

## 3. Ubicación de archivos

| Ruta | Contenido | ¿Se respalda? |
|---|---|---|
| `C:\DualCheckApp` | Código de la aplicación (clon de GitHub) | Se recupera de GitHub |
| `C:\DualCheckApp\server\.env` | Configuración de la API y **secretos** (contraseña de la BD, `JWT_SECRET`) | Copia aparte, protegida |
| `C:\DualCheckApp\client\.env.production` | URL de la API que se compila dentro del cliente | Se puede regenerar |
| `C:\DualCheckApp\respaldo.ps1` | Script del respaldo diario | Se puede regenerar con el instalador |
| `C:\DualCheckApp\respaldo.cnf` | Credenciales que usa el respaldo (**secreto**) | Se puede regenerar con el instalador |
| `C:\Respaldos` | Respaldos diarios `dualcheck_AAAA-MM-DD_HHMM.sql` | **Copiar fuera del servidor** |
| `C:\ProgramData\MySQL\data` | Datos de MySQL (instalación automática) | Se respalda con `mysqldump` |
| `C:\ProgramData\MySQL\my.ini` | Configuración de MySQL (instalación automática) | — |
| `%USERPROFILE%\.pm2\logs` | Registros de la API y de la web | — |
| `%USERPROFILE%\dualcheck_instalacion_*.log` | Registro de cada ejecución del instalador (sin contraseñas) | — |

`server\.env` y `respaldo.cnf` solo los pueden leer Administradores y SYSTEM. Ninguno de los dos se sube a GitHub.

---

## 4. Configuración

### 4.1 Variables de `server\.env`

| Variable | Descripción | Ejemplo |
|---|---|---|
| `PORT` | Puerto de la API | `3001` |
| `DB_HOST` | Servidor de MySQL | `localhost` |
| `DB_USER` | Usuario de MySQL de la app | `dualcheck` |
| `DB_PASSWORD` | Contraseña de ese usuario | *(secreto)* |
| `DB_NAME` | Nombre de la base | `dualcheck_db` |
| `JWT_SECRET` | Clave con la que se firman las sesiones. Si cambia, todos deben volver a iniciar sesión | *(secreto, 96 caracteres)* |
| `IP_EQUIPO_ESTUDIANTE` | IP del equipo o equipos autorizados para estudiantes, separadas por comas. **Vacía = sin restricción** | `192.168.10.50` |

### 4.2 Editar `server\.env` de forma segura

El archivo debe guardarse **sin BOM**. Con `Out-File -Encoding utf8`, PowerShell 5.1 agrega una marca invisible al inicio y la primera variable deja de leerse. Usa este comando, que cambia una sola variable y conserva las demás:

```powershell
$f='C:\DualCheckApp\server\.env'; $clave='<VARIABLE>'; $valor='<VALOR>'; $t=[IO.File]::ReadAllText($f) -replace "(?m)^$clave=.*$","$clave=$valor"; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))
```

Revisa una variable sin mostrar las demás:

```powershell
Select-String -Path C:\DualCheckApp\server\.env -Pattern '^IP_EQUIPO'
```

Después de cualquier cambio, reinicia la API:

```powershell
pm2.cmd restart dualcheck-api
```

### 4.3 `client\.env.production`

Contiene una sola línea:

```
VITE_API_URL=http://<IP_DEL_SERVIDOR>:3001/api
```

Este valor se **copia dentro del cliente al compilarlo**. Cambiar el archivo no tiene efecto hasta volver a compilar (sección 9.2).

---

## 5. Operación diaria

### 5.1 Comprobar que todo funciona

```powershell
pm2.cmd list
```

`dualcheck-api` y `dualcheck-web` deben estar en `online`. Si la columna `↺` (reinicios) crece, el proceso se está cayendo: revisa los registros.

```powershell
Invoke-RestMethod http://localhost:3001/
```

Debe responder *"Servidor DualCheck funcionando correctamente"*.

```powershell
Get-Service MySQL* | Select-Object Name, Status, StartType
```

MySQL debe estar `Running` y `Automatic`.

### 5.2 Iniciar, detener y reiniciar

| Acción | Comando |
|---|---|
| Reiniciar la API | `pm2.cmd restart dualcheck-api` |
| Reiniciar la web | `pm2.cmd restart dualcheck-web` |
| Reiniciar todo | `pm2.cmd restart all` |
| Detener la API (por ejemplo, para restaurar un respaldo) | `pm2.cmd stop dualcheck-api` |
| Iniciar la API detenida | `pm2.cmd start dualcheck-api` |
| Restaurar los procesos guardados | `pm2.cmd resurrect` |
| Guardar la lista actual de procesos | `pm2.cmd save` |
| Reiniciar MySQL | `Restart-Service <NombreDelServicio>` |

> Después de agregar o quitar procesos de pm2, ejecuta `pm2.cmd save`. La tarea de arranque restaura la última lista guardada.

### 5.3 Consultar registros

```powershell
pm2.cmd logs dualcheck-api --lines 50
```

`Ctrl + C` para salir. Para vaciar los registros antiguos: `pm2.cmd flush`.

### 5.4 Después de un corte de luz o reinicio

No hay que hacer nada: MySQL arranca como servicio y la tarea **DualCheck arranque** levanta la app un minuto después. Para confirmarlo, espera 2 minutos y ejecuta `pm2.cmd list`.

---

## 6. Tareas programadas

```powershell
Get-ScheduledTask -TaskName 'DualCheck*' | Get-ScheduledTaskInfo | Select-Object TaskName, LastRunTime, LastTaskResult, NextRunTime
```

`LastTaskResult = 0` significa que la última ejecución terminó bien.

| Tarea | Cuándo | Cuenta | Qué hace |
|---|---|---|---|
| DualCheck arranque | Al encender la PC (+1 min) | Usuario de Windows que instaló | `pm2.cmd resurrect` |
| DualCheck respaldo | Diario, 22:00 | SYSTEM | Ejecuta `C:\DualCheckApp\respaldo.ps1` |

Ejecutar una tarea a mano:

```powershell
Start-ScheduledTask -TaskName 'DualCheck respaldo'
```

> La tarea de arranque guarda la **contraseña del usuario de Windows**. Si esa contraseña cambia, la tarea deja de funcionar sin avisar. Ver la sección 9.3.

---

## 7. Respaldos y restauración

### 7.1 Qué se respalda

La tarea diaria genera `C:\Respaldos\dualcheck_AAAA-MM-DD_HHMM.sql` con toda la base `dualcheck_db` (estructura y datos) y borra los archivos de más de 30 días.

### 7.2 Verificar los respaldos

```powershell
Get-ChildItem C:\Respaldos | Sort-Object LastWriteTime -Descending | Select-Object -First 5 Name, @{n='KB';e={[math]::Round($_.Length/1KB)}}, LastWriteTime
```

Debe haber un archivo por día y ninguno debe pesar 0 KB. Un respaldo completo termina con la línea `-- Dump completed`:

```powershell
Get-Content (Get-ChildItem C:\Respaldos\dualcheck_*.sql | Sort-Object LastWriteTime | Select-Object -Last 1).FullName -Tail 1
```

### 7.3 Respaldo manual

Antes de cualquier actualización o cambio importante:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File C:\DualCheckApp\respaldo.ps1
```

### 7.4 Copia fuera del servidor

Si falla el disco del servidor, se pierden la base **y** los respaldos. Copia `C:\Respaldos` a otro lugar al menos una vez por semana: una carpeta de red de TI, una unidad USB o el almacenamiento institucional. Los respaldos contienen datos personales de estudiantes: guárdalos en un lugar con acceso restringido.

### 7.5 Restaurar un respaldo

> **Atención:** restaurar **reemplaza** todos los datos actuales por los del respaldo. Lo registrado después de la fecha del respaldo se pierde. Haz primero un respaldo manual del estado actual (7.3).

1. Detén la API para que nadie escriba durante la restauración:

   ```powershell
   pm2.cmd stop dualcheck-api
   ```

2. Ubica el cliente de MySQL y restaura (pide la contraseña de `root`):

   ```powershell
   $mysql = (Get-ChildItem 'C:\Program Files\MySQL\MySQL Server *\bin\mysql.exe' | Select-Object -Last 1).FullName
   ```

   ```powershell
   & $mysql -u root -p --default-character-set=utf8mb4 -e "source C:/Respaldos/<archivo>.sql"
   ```

   Usa diagonales normales (`/`) en la ruta del archivo.

3. Inicia la API y comprueba que se puede iniciar sesión:

   ```powershell
   pm2.cmd start dualcheck-api
   ```

---

## 8. Cuentas y contraseñas

### 8.1 Inventario de credenciales

| Credencial | Para qué sirve | Dónde vive |
|---|---|---|
| Usuario de Windows del servidor | Entrar al servidor; la usa la tarea de arranque | Resguardo físico o gestor de contraseñas |
| `root` de MySQL | Administrar MySQL y restaurar respaldos | Resguardo físico o gestor de contraseñas |
| `dualcheck` de MySQL | La usa la app | `server\.env` y `respaldo.cnf` (no hace falta memorizarla) |
| `JWT_SECRET` | Firma las sesiones | `server\.env` |
| Administrador(es) de la app | Entrar al panel de administración | Gestor de contraseñas del responsable |

Registra **dónde** se guarda cada una en la [Ficha del servidor](FICHA_DEL_SERVIDOR.md), nunca la contraseña misma.

### 8.2 Crear otro administrador o restablecer su contraseña

La aplicación no tiene pantalla para administrar administradores; se hace en el servidor con `crear_admin.js`. Si el correo ya existe como administrador, el script **restablece su contraseña y lo desbloquea**.

Este comando pide la contraseña sin mostrarla y evita que quede en el historial de PowerShell:

```powershell
cd C:\DualCheckApp\server; $s = Read-Host 'Contraseña del administrador' -AsSecureString; $p = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)); node scripts\crear_admin.js <correo> $p; Remove-Variable s, p
```

Recomendaciones:

- Usa una **cuenta por persona**. La bitácora registra quién aprueba correcciones y quién hace cambios; con una cuenta compartida eso se pierde.
- Contraseña de 14 caracteres o más: una frase de varias palabras sin relación, unidas con guiones, más un número.

### 8.3 Desactivar a un administrador

Cuando una persona deja de administrar la aplicación, desactiva su cuenta (no se borra, para conservar la bitácora):

```powershell
& $mysql -u root -p dualcheck_db -e "UPDATE usuarios SET estatus = 0 WHERE correo = '<correo>' AND perfil = 'administrador';"
```

(`$mysql` se define en la sección 7.5.) Comprueba antes que quede al menos otro administrador activo:

```powershell
& $mysql -u root -p dualcheck_db -e "SELECT correo, estatus FROM usuarios WHERE perfil = 'administrador';"
```

### 8.4 Contraseñas de docentes y estudiantes

Se restablecen desde la aplicación (panel del administrador → Docentes o Estudiantes → **Restablecer contraseña**). Ver el [Manual de usuario](MANUAL_DE_USUARIO.md), sección 4.

---

## 9. Cambios de configuración frecuentes

### 9.1 Equipo autorizado para estudiantes

El equipo debe tener **IP fija** o una reserva DHCP de TI. Para saber si su IP es fija, en ese equipo:

```powershell
Get-NetIPInterface -AddressFamily IPv4 -ConnectionState Connected | Select-Object InterfaceAlias, Dhcp
```

`Dhcp = Disabled` indica IP fija. Luego, en el servidor:

| Acción | Valor de `IP_EQUIPO_ESTUDIANTE` |
|---|---|
| Un equipo | `192.168.10.50` |
| Varios equipos | `192.168.10.50,192.168.10.51` |
| Quitar la restricción | *(vacío)* |

Cámbialo con el comando de la sección 4.2 y reinicia la API. La restricción aplica al inicio de sesión y a la confirmación de asistencia de los estudiantes; docentes y administradores pueden entrar desde cualquier equipo.

### 9.2 Cambiar la IP del servidor

La IP del servidor está **compilada dentro del cliente**. Si cambia, la aplicación deja de funcionar en todos los equipos hasta recompilar.

1. Escribe la nueva IP:

   ```powershell
   "VITE_API_URL=http://<NUEVA_IP>:3001/api" | Set-Content -Encoding ascii C:\DualCheckApp\client\.env.production
   ```

2. Recompila el cliente y reinicia la web:

   ```powershell
   cd C:\DualCheckApp\client; pnpm.cmd build; pm2.cmd restart dualcheck-web
   ```

3. Informa a los usuarios la nueva dirección `http://<NUEVA_IP>:5173`.

Alternativa: volver a ejecutar el instalador (sección 10.1) y elegir la nueva IP.

### 9.3 Cambió la contraseña de Windows del servidor

La tarea **DualCheck arranque** deja de funcionar. Actualízala (pide la nueva contraseña sin mostrarla):

```powershell
$s = Read-Host 'Nueva contraseña de Windows' -AsSecureString; $p = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)); Set-ScheduledTask -TaskName 'DualCheck arranque' -User "$env:USERDOMAIN\$env:USERNAME" -Password $p | Out-Null; Remove-Variable s, p
```

Después reinicia el servidor y confirma que la app levanta sola. La tarea de respaldo corre como SYSTEM y no se ve afectada.

### 9.4 Cambiar la contraseña del usuario `dualcheck` de MySQL

La contraseña está en tres lugares y deben coincidir: MySQL, `server\.env` y `respaldo.cnf`. Elige una de 12 caracteres o más, con letras y números, sin espacios, comillas, `\`, `#`, `$` ni `` ` ``.

```powershell
& $mysql -u root -p -e "ALTER USER 'dualcheck'@'localhost' IDENTIFIED BY '<NUEVA>';"
```

Después cambia `DB_PASSWORD` en `server\.env` (sección 4.2), reemplaza la contraseña en `C:\DualCheckApp\respaldo.cnf` y reinicia la API. La forma más sencilla de dejar todo consistente es volver a ejecutar el instalador después de borrar `server\.env`: pedirá la contraseña nueva y regenerará los archivos.

> Al borrar `server\.env` también se genera un `JWT_SECRET` nuevo: todos deberán iniciar sesión otra vez. Si la restricción de estudiantes estaba activa, vuelve a configurarla (9.1).

### 9.5 Renovar `JWT_SECRET`

Hazlo si sospechas que el archivo `.env` se expuso. Todas las sesiones abiertas se cierran.

```powershell
$nuevo = node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```powershell
$f='C:\DualCheckApp\server\.env'; $t=[IO.File]::ReadAllText($f) -replace '(?m)^JWT_SECRET=.*$',"JWT_SECRET=$nuevo"; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false)); pm2.cmd restart dualcheck-api
```

---

## 10. Actualizar la aplicación

Antes de actualizar: avisa a los usuarios, elige un horario sin uso y haz un **respaldo manual** (7.3).

### 10.1 Método recomendado: volver a ejecutar el instalador

```powershell
powershell -ExecutionPolicy Bypass -File C:\DualCheckApp\scripts\instalar_servidor.ps1
```

El instalador descarga los cambios de `main`, **conserva la base de datos** y aplica las migraciones, mantiene `server\.env`, recompila el cliente y reinicia los procesos. Responde así a sus preguntas:

| Pregunta | Respuesta |
|---|---|
| Contraseña de root de MySQL | La de root |
| ¿Crear otro administrador o restablecer uno? | **No** (Enter), salvo que lo necesites |
| IP que usarán los demás equipos | La IP del servidor |
| Contraseña de tu usuario de Windows | La actual |

El script en disco es la versión anterior a la actualización; si la actualización cambió el propio instalador, ejecútalo una segunda vez.

### 10.2 Método manual

```powershell
cd C:\DualCheckApp; git pull origin main
```

```powershell
cd C:\DualCheckApp\server; pnpm.cmd install; Get-ChildItem scripts -Filter 'migrar_*.js' | ForEach-Object { node "scripts\$($_.Name)" }; pm2.cmd restart dualcheck-api
```

```powershell
cd C:\DualCheckApp\client; pnpm.cmd install; pnpm.cmd build; pm2.cmd restart dualcheck-web
```

Las migraciones están escritas para poder ejecutarse más de una vez sin dañar datos.

### 10.3 Verificación posterior

1. `pm2.cmd list`: ambos procesos `online` y sin reinicios en aumento.
2. Desde otro equipo, iniciar sesión como administrador y abrir Estudiantes y Reportes.
3. En los equipos de los usuarios, recargar la página con `Ctrl + F5` para descartar la versión anterior guardada en el navegador.

---

## 11. Inicio y cierre de cuatrimestre

### 11.1 Al iniciar

1. Respaldo manual.
2. Confirmar con coordinación de estadías las fechas oficiales.
3. Cerrar el periodo anterior y crear el nuevo, revisando la **fecha de inicio**.
4. Revisar que la fecha y hora del servidor sean correctas (`Get-Date`); la semana actual depende de ellas.
5. Confirmar que el equipo de estudiantes mantiene su IP y que la restricción está configurada.

### 11.2 Al cerrar

1. Descargar los reportes finales en PDF y Excel y archivarlos.
2. Cerrar el periodo desde la aplicación.
3. Respaldo manual y copia fuera del servidor.

---

## 12. Seguridad

| Medida | Estado / acción |
|---|---|
| Contraseñas de administradores | Únicas, de 14 caracteres o más, guardadas en un gestor de contraseñas |
| Cuentas compartidas | Evitarlas: una cuenta de administrador por persona |
| Secretos (`.env`, `respaldo.cnf`) | Solo legibles por Administradores; nunca se suben a GitHub |
| Puerto de MySQL | No abrir el 3306 en el firewall |
| HTTPS | **No implementado.** El tráfico viaja sin cifrar dentro de la red local. Pendiente (RNF-07) |
| Sesiones de docente y administrador | No expiran: cerrar sesión siempre en equipos compartidos |
| Sistema operativo | Windows 10 dejó de recibir actualizaciones de seguridad gratuitas en octubre de 2025. Se recomienda migrar a Windows 11 o contratar actualizaciones extendidas (ESU) |
| Respaldos | Contienen datos personales: guardarlos con acceso restringido |
| Acceso físico | El servidor debe estar en un lugar con acceso controlado |

---

## 13. Plan de mantenimiento

| Frecuencia | Actividad |
|---|---|
| Diaria (automática) | Respaldo de la base a las 22:00 |
| Semanal | Revisar que haya respaldos de los últimos 7 días (7.2) y copiarlos fuera del servidor (7.4) |
| Semanal | Revisar `pm2.cmd list` y el espacio libre en disco (`Get-PSDrive C`) |
| Mensual | Revisar las tareas programadas (sección 6) y aplicar actualizaciones de Windows en horario sin uso; después, confirmar que la app levantó sola |
| Por cuatrimestre | Tareas de la sección 11; revisar la lista de administradores activos (8.3) |
| Anual | Probar una restauración completa en un equipo de pruebas y renovar las contraseñas de administradores y de `root` |
