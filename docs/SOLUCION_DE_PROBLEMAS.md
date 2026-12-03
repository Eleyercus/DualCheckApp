# GUÍA DE SOLUCIÓN DE PROBLEMAS — DUALCHECK UT

**Diagnóstico y resolución de fallas**
Universidad Tecnológica de Cadereyta (UTCAD)

| Dato | Valor |
|---|---|
| Versión del documento | 1.0 |
| Fecha | 3 de diciembre de 2026 |
| Dirigido a | Administradores de la aplicación, responsable técnico y personal de TI |
| Documentos relacionados | [Manual de operación](MANUAL_DE_OPERACION.md) · [Manual de usuario](MANUAL_DE_USUARIO.md) · [Manual de instalación](../DEPLOY.md) · [Trampas de Windows y PowerShell](DESPLIEGUE_Y_WINDOWS.md) |

---

## Contenido

1. [Cómo usar esta guía](#1-cómo-usar-esta-guía)
2. [Diagnóstico rápido](#2-diagnóstico-rápido)
3. [La aplicación no abre](#3-la-aplicación-no-abre)
4. [Problemas al iniciar sesión](#4-problemas-al-iniciar-sesión)
5. [Mensajes de error dentro de la aplicación](#5-mensajes-de-error-dentro-de-la-aplicación)
6. [Problemas del servidor](#6-problemas-del-servidor)
7. [Problemas con los respaldos](#7-problemas-con-los-respaldos)
8. [Problemas durante la instalación](#8-problemas-durante-la-instalación)
9. [Cuándo escalar y qué información reunir](#9-cuándo-escalar-y-qué-información-reunir)

---

## 1. Cómo usar esta guía

1. Ubica el **síntoma** en el índice.
2. Sigue las comprobaciones **en orden**: van de la causa más común a la menos común.
3. Si nada funciona, reúne la información de la sección 9 y escala el problema.

Los comandos se ejecutan en el servidor, en **PowerShell como administrador**, salvo que se indique otro equipo. Los comandos de pm2 se escriben con `.cmd` (`pm2.cmd list`).

---

## 2. Diagnóstico rápido

Ejecuta estas comprobaciones en el servidor. La primera que falle indica dónde está el problema.

| # | Comprobación | Comando | Resultado esperado |
|---|---|---|---|
| 1 | MySQL corriendo | `Get-Service MySQL*` | `Running` |
| 2 | Procesos de la app | `pm2.cmd list` | `dualcheck-api` y `dualcheck-web` en `online` |
| 3 | API responde | `Invoke-RestMethod http://localhost:3001/` | *Servidor DualCheck funcionando correctamente* |
| 4 | Web responde | `(Invoke-WebRequest http://localhost:5173 -UseBasicParsing).StatusCode` | `200` |
| 5 | Responde por la IP | `Invoke-RestMethod http://<IP_DEL_SERVIDOR>:3001/` | El mismo mensaje del paso 3 |
| 6 | Reglas de firewall | `Get-NetFirewallRule -DisplayName 'DualCheck*' \| Select-Object DisplayName, Enabled` | Dos reglas, `True` |

Desde el **equipo del usuario** (PowerShell normal):

| # | Comprobación | Comando | Resultado esperado |
|---|---|---|---|
| 7 | Conexión a la web | `Test-NetConnection <IP_DEL_SERVIDOR> -Port 5173` | `TcpTestSucceeded : True` |
| 8 | Conexión a la API | `Test-NetConnection <IP_DEL_SERVIDOR> -Port 3001` | `TcpTestSucceeded : True` |

---

## 3. La aplicación no abre

### 3.1 No abre en ningún equipo, ni en el servidor

**Causa probable:** los procesos de la app no están corriendo.

1. `pm2.cmd list`. Si la lista está vacía, restaura los procesos guardados:

   ```powershell
   pm2.cmd resurrect
   ```

2. Si un proceso aparece como `errored` o `stopped`, revisa su registro:

   ```powershell
   pm2.cmd logs dualcheck-api --lines 50
   ```

   y busca el error en la sección 6.

3. Si la lista está vacía y `resurrect` no restaura nada, vuelve a ejecutar el instalador (ver [Manual de operación](MANUAL_DE_OPERACION.md), sección 10.1). Conserva los datos.

### 3.2 Abre en el servidor, pero no en los demás equipos

**Causa probable:** algo bloquea la conexión en la red.

1. Comprueba las reglas del firewall (diagnóstico #6). Si no existen, créalas:

   ```powershell
   New-NetFirewallRule -DisplayName "DualCheck API" -Direction Inbound -Protocol TCP -LocalPort 3001 -Action Allow -Profile Any
   ```

   ```powershell
   New-NetFirewallRule -DisplayName "DualCheck Web" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Any
   ```

2. Si el servidor tiene un **antivirus con firewall propio** (ESET, Kaspersky, Avast, etc.), agrega los puertos 3001 y 5173 como excepción en ese programa.
3. Ejecuta el diagnóstico #7 desde el otro equipo. Si da `False`, la red de la universidad está separando los equipos: ver 3.3.

### 3.3 Abre en algunos equipos y en otros no

| Situación | Causa | Solución |
|---|---|---|
| `TcpTestSucceeded : False` y el equipo está en otro segmento de red (otra VLAN, Wi‑Fi o un rango de IP distinto) | La red de la universidad no permite el paso entre segmentos | Pedir a TI que permita el tráfico de ese segmento hacia la IP del servidor en los puertos **5173** y **3001** |
| `TcpTestSucceeded : True` pero el navegador no abre | El navegador usa un **proxy** que no deja pasar a direcciones internas | Agregar la IP del servidor a las excepciones del proxy: *Configuración de Windows → Red e Internet → Proxy → "No usar el proxy para estas direcciones"* |
| El navegador cambia la dirección a `https://` | Se está forzando HTTPS; la app usa HTTP | Escribir la dirección completa con `http://` y `:5173` |
| Se escribió solo la IP, sin puerto | Falta el puerto | Usar `http://<IP_DEL_SERVIDOR>:5173` |

> El nombre que Windows da a una conexión ("Red", "Red 6", etc.) no indica en qué segmento está el equipo. Usa `ipconfig` para ver su IP real.

### 3.4 La página abre, pero aparece "Error al iniciar sesión" con cualquier usuario

**Causa probable:** el navegador abre la web (5173) pero no llega a la API (3001).

1. Desde ese equipo, ejecuta el diagnóstico #8. Si falla, la regla del puerto 3001 falta o la red lo bloquea (3.2 y 3.3).
2. Si funciona, la IP compilada en el cliente es incorrecta. En el servidor:

   ```powershell
   Get-Content C:\DualCheckApp\client\.env.production
   ```

   Debe decir `VITE_API_URL=http://<IP_DEL_SERVIDOR>:3001/api` con la IP **actual**. Si no, corrígela y recompila (Manual de operación, sección 9.2).

### 3.5 Después de reiniciar el servidor, la app no levanta

1. Espera **2 minutos**: la tarea de arranque espera un minuto a que MySQL esté listo.
2. Revisa que MySQL esté en automático:

   ```powershell
   Get-Service MySQL* | Select-Object Name, Status, StartType
   ```

   Si está en `Manual`: `Set-Service <NombreDelServicio> -StartupType Automatic`.
3. Revisa la tarea de arranque:

   ```powershell
   Get-ScheduledTask -TaskName 'DualCheck arranque' | Get-ScheduledTaskInfo | Select-Object LastRunTime, LastTaskResult
   ```

   Si `LastTaskResult` no es `0`, lo más común es que **la contraseña de Windows cambió**. Actualízala (Manual de operación, sección 9.3).
4. Mientras tanto, levanta la app a mano: `pm2.cmd resurrect`.

---

## 4. Problemas al iniciar sesión

| Mensaje | Causa | Solución |
|---|---|---|
| *Credenciales incorrectas* | Correo o contraseña equivocados | Revisar mayúsculas y que el correo sea el registrado (los estudiantes usan su **correo personal**). Si no la recuerda, el administrador la restablece. |
| *Cuenta bloqueada temporalmente. Intenta más tarde.* | 5 intentos fallidos | Esperar 15 minutos, o que el administrador restablezca la contraseña (también desbloquea) |
| *Tu cuenta está desactivada. Contacta a coordinación de estadías.* | El usuario fue dado de baja | El administrador cambia el estatus del estudiante a Activo o Reincorporado. Un docente dado de baja hoy solo se reactiva en la base de datos. |
| *El acceso de estudiantes solo está permitido desde el equipo autorizado en la universidad.* | Restricción por IP activa y el estudiante está en otro equipo | Usar el equipo autorizado. Si es el equipo correcto, su IP cambió: ver 6.6. |
| *Tu sesión expiró o no es válida. Inicia sesión de nuevo.* | Pasaron los 15 minutos de sesión del estudiante, o se renovó `JWT_SECRET` | Volver a iniciar sesión |
| *Error al iniciar sesión* (sin más detalle) | El navegador no llega a la API | Ver 3.4 |
| El administrador olvidó su contraseña | — | Restablecerla en el servidor con `crear_admin.js` (Manual de operación, sección 8.2) |

---

## 5. Mensajes de error dentro de la aplicación

### 5.1 Administrador

| Mensaje | Causa | Solución |
|---|---|---|
| *No hay un periodo activo. Crea o activa un periodo antes de asignar.* | No hay periodo activo | Activar o crear un periodo en Periodos |
| *[Estudiante] no puede ser asignado. Faltan: …* | Requisitos documentales incompletos | Marcar los requisitos entregados en el detalle del estudiante |
| *El estudiante está dado de baja; reincorpóralo antes de asignarlo.* | Estatus de baja | Cambiar el estatus a Reincorporado |
| *El docente está dado de baja.* | Se intentó asignar a un docente inactivo | Elegir otro docente |
| *El docente tiene N asignación(es) activa(s)…* | Se intentó dar de baja a un docente con alumnos | Concluir o cancelar sus asignaciones primero |
| *La matrícula … ya está registrada* / *El correo ya está registrado* | Registro duplicado | Buscar al estudiante existente; no se registra dos veces |
| *Al archivo le faltan las columnas: …* | El Excel no tiene las columnas obligatorias | Descargar la plantilla y respetar los encabezados |
| *No se encontró la fila de encabezados…* | El archivo no tiene la columna Matrícula | Usar la plantilla |
| *El archivo es demasiado grande (máximo 5 MB).* | Archivo pesado | Quitar hojas, imágenes o formato innecesario |
| *Errores: Fila N: …* (después de una carga) | Filas con datos faltantes o duplicados | Corregir solo esas filas y volver a cargarlas; las demás ya se guardaron |
| *La fecha de inicio debe ser anterior a la fecha de fin* | Fechas invertidas | Corregir las fechas |
| *Para cerrar el periodo escribe su nombre exactamente como aparece.* | El nombre no coincide | Escribirlo igual, con mayúsculas y espacios |
| *Esta solicitud ya fue procesada* | Otro administrador la resolvió antes | Recargar la página |
| *La cuenta está dada de baja; reactívala antes de restablecer su contraseña.* | Se intentó restablecer la contraseña de una cuenta inactiva | Reactivar primero |

### 5.2 Docente

| Mensaje | Causa | Solución |
|---|---|---|
| *Debes validar la asignación antes de registrar asistencia* | Falta validar al estudiante | Clic en **Validar asignación** |
| *La semana N ya pasó. Para registrarla debes enviar una solicitud de corrección…* | Solo se registra la semana actual | Usar **Solicitar corrección** |
| *No puedes registrar la semana N. Aún no ha llegado…* | Semana futura | Esperar a esa semana |
| *El periodo aún no ha iniciado.* | La fecha de inicio del periodo es futura | Esperar al inicio o revisar la fecha del periodo |
| *La asistencia de esta semana ya fue registrada* | Ya estaba registrada | Ninguna |
| *Ya hay una solicitud pendiente para la semana N…* | Solicitud duplicada | Esperar la respuesta del administrador |
| *Debes proporcionar un motivo de al menos 10 caracteres* | Motivo muy corto | Explicar con más detalle |
| *No hay un periodo activo configurado* | No hay periodo activo | Avisar a coordinación |

### 5.3 Estudiante

| Mensaje | Causa | Solución |
|---|---|---|
| *Sin asesor asignado* | No tiene asignación en el periodo activo | Acudir a coordinación |
| *Tu asesor aún no valida tu asignación* | El docente no ha validado | Avisar al asesor |
| *El docente aún no ha registrado la asistencia de esta semana* | El docente no registró esa semana | Esperar o avisar al asesor |
| *Ya confirmaste tu asistencia esta semana* | Ya estaba confirmada | Ninguna |
| *Acceso restringido al equipo autorizado para estudiantes.* | Se usa fuera del equipo autorizado | Usar el equipo autorizado |

### 5.4 Errores generales

| Mensaje | Causa | Solución |
|---|---|---|
| *Error interno del servidor* | Falla no controlada en la API | Revisar `pm2.cmd logs dualcheck-api --lines 50` en el momento del error (sección 6) |
| La página se queda en "Cargando…" o regresa sola al inicio de sesión | Sesión expirada o la API dejó de responder | Volver a iniciar sesión; si se repite, diagnóstico rápido |
| La semana actual es incorrecta para todos | Fecha de inicio del periodo equivocada o reloj del servidor mal configurado | Revisar `Get-Date` y la zona horaria (`tzutil /g`, debe ser *Central Standard Time (Mexico)*). Si la fecha del periodo está mal, requiere corrección en la base de datos por el responsable técnico. |
| Se ve una versión anterior después de actualizar | Caché del navegador | `Ctrl + F5` |

---

## 6. Problemas del servidor

### 6.1 La API se reinicia constantemente o aparece como `errored`

Revisa el registro y busca la primera línea de error:

```powershell
pm2.cmd logs dualcheck-api --lines 80
```

| Error en el registro | Causa | Solución |
|---|---|---|
| `Access denied for user 'dualcheck'@'localhost'` | La contraseña de `server\.env` no coincide con la de MySQL | Manual de operación, sección 9.4 |
| `ECONNREFUSED 127.0.0.1:3306` o `connect ECONNREFUSED` | MySQL está detenido | `Start-Service <NombreDelServicio>` y `pm2.cmd restart dualcheck-api` |
| `Unknown database 'dualcheck_db'` | La base no existe | Restaurar un respaldo (Manual de operación, 7.5) o volver a ejecutar el instalador |
| `Table 'dualcheck_db.<tabla>' doesn't exist` | Base incompleta | Restaurar el último respaldo completo |
| `EADDRINUSE: address already in use :::3001` | Otro programa usa el puerto 3001 | Ver 6.4 |
| `Cannot find module …` | Faltan dependencias | `cd C:\DualCheckApp\server; pnpm.cmd install; pm2.cmd restart dualcheck-api` |
| La primera variable de `.env` no se lee (por ejemplo, el puerto) | El archivo se guardó con BOM | Volver a guardarlo sin BOM (Manual de operación, 4.2) |

### 6.2 MySQL no arranca

```powershell
Get-Service MySQL*
```

```powershell
Start-Service <NombreDelServicio>
```

Si no arranca, revisa el registro de errores de MySQL. En una instalación automática está en `C:\ProgramData\MySQL\data\<NOMBRE_DEL_EQUIPO>.err`. Causas comunes: disco lleno (6.5) u otro programa ocupando el puerto 3306.

### 6.3 `pm2` no se reconoce o "la ejecución de scripts está deshabilitada"

| Mensaje | Solución |
|---|---|
| *La ejecución de scripts está deshabilitada en este sistema* | Usar `pm2.cmd` en lugar de `pm2`. Alternativa: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (cambio de seguridad de Windows) |
| *pm2 no se reconoce como nombre de un cmdlet* | Usar la ruta completa: `& "$env:APPDATA\npm\pm2.cmd" list`. Si funciona, falta `%APPDATA%\npm` en el PATH. |
| `pm2.cmd list` aparece vacío aunque la app funciona | Se abrió PowerShell con **otro usuario de Windows**. pm2 es por usuario: usar la cuenta con la que se instaló |

### 6.4 Puerto ocupado

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3001,5173,3306 -ErrorAction SilentlyContinue | Select-Object LocalPort, OwningProcess, @{n='Proceso';e={(Get-Process -Id $_.OwningProcess).ProcessName}}
```

Si el proceso no es de DualCheck (`node` para 3001 y 5173, `mysqld` para 3306), identifícalo con TI antes de detenerlo.

### 6.5 Disco lleno

```powershell
Get-PSDrive C | Select-Object @{n='Libre GB';e={[math]::Round($_.Free/1GB,1)}}
```

Libera espacio con `pm2.cmd flush` (registros antiguos) y moviendo respaldos viejos fuera del servidor. Con el disco lleno, MySQL y los respaldos fallan.

### 6.6 Los estudiantes ya no pueden entrar desde el equipo autorizado

La IP del equipo autorizado cambió.

1. En ese equipo, ejecuta `ipconfig` y anota la IP actual.
2. En el servidor, revisa la configurada:

   ```powershell
   Select-String -Path C:\DualCheckApp\server\.env -Pattern '^IP_EQUIPO'
   ```

3. Actualízala (Manual de operación, 9.1) y pide a TI que fije la IP del equipo para que no vuelva a cambiar.

---

## 7. Problemas con los respaldos

| Síntoma | Causa | Solución |
|---|---|---|
| No hay respaldos recientes en `C:\Respaldos` | La tarea no se ejecutó o falló | Revisar `Get-ScheduledTask -TaskName 'DualCheck respaldo' \| Get-ScheduledTaskInfo` y ejecutarla a mano (`Start-ScheduledTask`) |
| `Access denied; you need the PROCESS privilege` | Falta `--no-tablespaces` | Volver a ejecutar el instalador para regenerar `respaldo.ps1` |
| `Access denied for user 'dualcheck'` | La contraseña de `respaldo.cnf` no coincide | Manual de operación, 9.4 |
| Archivo de 0 KB o sin `-- Dump completed` al final | Respaldo interrumpido (disco lleno, MySQL detenido) | Resolver la causa y ejecutar un respaldo manual |
| Caracteres extraños en el respaldo | Se generó con `>` en PowerShell (UTF-16) | Usar el script oficial, que usa `--result-file` |

---

## 8. Problemas durante la instalación

El instalador guarda su registro en `%USERPROFILE%\dualcheck_instalacion_<fecha>.log`. Se puede volver a ejecutar las veces necesarias: los pasos ya hechos se saltan y la base de datos se conserva.

| Síntoma | Causa | Solución |
|---|---|---|
| *winget no se reconoce* (Windows 10) | App Installer instalado pero fuera del PATH de la sesión de administrador | El instalador corregido ya lo busca solo. Para usarlo a mano: `$wg = Resolve-Path "C:\Program Files\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe" \| Select-Object -Last 1 -ExpandProperty Path; $env:Path += ";$wg"` |
| *Add-AppxPackage … 0x80073D02 … recursos en uso* | App Installer ya está instalado y en uso | No es un error real; usar la solución anterior |
| No aparece "Instalador de aplicación" en Microsoft Store | Store bloqueada por políticas de la universidad | Usar la solución de la primera fila, o instalar Git, Node.js LTS y MySQL 8 a mano desde sus sitios oficiales |
| *Faltan: Git, Node.js LTS, MySQL Server. No hay winget* | Ninguna de las anteriores funcionó | Instalar los tres programas a mano, cerrar y abrir PowerShell como administrador y volver a ejecutar el instalador |
| *Get-Service : No se encuentra ningún servicio con el nombre 'Service successfully installed.'* | Error de la versión anterior del instalador (ya corregido) | El servicio sí quedó creado: volver a ejecutar el instalador |
| *El usuario root de MySQL no tiene contraseña* | MySQL se acaba de inicializar | Normal: elegir la contraseña de root y guardarla |
| `[PM2][ERROR] Process or Namespace dualcheck-api not found` | El instalador intenta borrar el proceso anterior antes de crearlo | Normal en la primera instalación |
| Avisos `npm warn install-scripts`, `New major version of npm`, `Tarball download average speed …` | Avisos informativos o red lenta | No requieren acción |
| *Windows no acepto la contrasena o la cuenta* | Contraseña de Windows incorrecta en el paso de arranque | Escribirla de nuevo; tras 3 intentos, crear la tarea después (Manual de operación, 9.3) |
| *MySQL respondio con error* en el paso de base de datos | Contraseña de root incorrecta | Volver a ejecutar y escribir la contraseña correcta |

Otros errores de PowerShell que ya ocurrieron en el proyecto (BOM en `.env`, `<` en `mysql`, codificación, etc.) están en [Trampas de Windows y PowerShell](DESPLIEGUE_Y_WINDOWS.md).

---

## 9. Cuándo escalar y qué información reunir

| A quién | Cuándo |
|---|---|
| **TI de la universidad** | Problemas de red entre segmentos, proxy, IP fijas o reservas, firewall de la red, hardware del servidor, cuentas de Windows |
| **Responsable técnico de la aplicación** | Errores en los registros de la API, correcciones de datos en la base, restauraciones, actualizaciones |
| **Coordinación de estadías** | Dudas de uso, fechas de periodos, altas y bajas de usuarios |

Antes de escalar, reúne:

1. Qué se intentaba hacer, con qué perfil y desde qué equipo (su IP, con `ipconfig`).
2. El mensaje exacto o una captura de pantalla.
3. Fecha y hora aproximada del error.
4. La salida de `pm2.cmd list` y de `pm2.cmd logs dualcheck-api --lines 50`.
5. Si el problema afecta a todos los usuarios o solo a algunos.

> No envíes contraseñas, el contenido de `server\.env` ni respaldos por chat o correo.
