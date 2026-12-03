<#
.SYNOPSIS
  Instalador del servidor de DualCheck UT para Windows (PowerShell 5.1).

.DESCRIPTION
  Instala y configura todo lo de DEPLOY.md en una sola ejecucion:
  Git, Node.js, MySQL, base de datos, API, cliente web, firewall,
  arranque automatico al encender la PC y respaldo diario.

  Solo pide lo que no debe automatizarse: contrasenas (no se muestran
  en pantalla ni quedan en el registro), la IP del servidor y confirmaciones.

  Se puede ejecutar varias veces: cada paso revisa si ya esta hecho.
  Si la base de datos ya tiene tablas, NO vuelve a correr schema.sql
  (borraria los datos); en su lugar aplica las migraciones.

.EXAMPLE
  Descarga este archivo y, en PowerShell como administrador:
    powershell -ExecutionPolicy Bypass -File .\instalar_servidor.ps1

.EXAMPLE
  Si el repo ya esta clonado:
    powershell -ExecutionPolicy Bypass -File C:\DualCheckApp\scripts\instalar_servidor.ps1
#>
[CmdletBinding()]
param(
  [string]$Ruta = 'C:\DualCheckApp',
  [string]$Rama = 'main',
  [string]$Repo = 'https://github.com/Eleyercus/DualCheckApp.git',
  [string]$IpServidor = '',
  [string]$NombreBD = 'dualcheck_db',
  [string]$UsuarioBD = 'dualcheck',
  [string]$CarpetaRespaldos = 'C:\Respaldos',
  [string]$HoraRespaldo = '22:00'
)

$ErrorActionPreference = 'Stop'
$script:Utf8SinBom = New-Object System.Text.UTF8Encoding $false

# --- Utilidades de salida ----------------------------------------------------

function Write-Paso([string]$Texto) { Write-Host ''; Write-Host "==> $Texto" -ForegroundColor Cyan }
function Write-Ok([string]$Texto) { Write-Host "    OK  $Texto" -ForegroundColor Green }
function Write-Info([string]$Texto) { Write-Host "    $Texto" }
function Write-Aviso([string]$Texto) { Write-Host "    AVISO  $Texto" -ForegroundColor Yellow }

function Confirmar([string]$Pregunta, [bool]$PorDefecto = $true) {
  $sufijo = if ($PorDefecto) { '[S/n]' } else { '[s/N]' }
  $r = Read-Host "    $Pregunta $sufijo"
  if ([string]::IsNullOrWhiteSpace($r)) { return $PorDefecto }
  return $r.Trim().ToLower().StartsWith('s')
}

# Ejecuta un programa externo y falla si su codigo de salida no es 0
function Invoke-Nativo([string]$Exe, [string[]]$Argumentos, [string]$Directorio = '') {
  if ($Directorio) { Push-Location $Directorio }
  try {
    & $Exe @Argumentos
    $codigo = $LASTEXITCODE
  } finally {
    if ($Directorio) { Pop-Location }
  }
  if ($codigo -ne 0) { throw "Fallo: $Exe $($Argumentos -join ' ') (codigo $codigo)" }
}

# Igual, pero sin fallar (para borrar procesos que tal vez no existen)
function Invoke-NativoOpcional([string]$Exe, [string[]]$Argumentos) {
  & $Exe @Argumentos | Out-Null
  $global:LASTEXITCODE = 0
}

function Actualizar-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Escribir-Archivo([string]$Archivo, [string]$Contenido) {
  [System.IO.File]::WriteAllText($Archivo, $Contenido, $script:Utf8SinBom)
}

# Deja un archivo legible solo por Administradores y SYSTEM (por SID: funciona en Windows en espanol)
function Restringir-Archivo([string]$Archivo) {
  Invoke-Nativo 'icacls.exe' @($Archivo, '/inheritance:r', '/grant:r', '*S-1-5-32-544:F', '*S-1-5-18:F') | Out-Null
}

# --- Contrasenas -------------------------------------------------------------

function Leer-Secreto([string]$Mensaje) {
  $seguro = Read-Host "    $Mensaje" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

# Para la contrasena de la BD: va en .env, en un archivo de opciones de MySQL y en SQL,
# asi que se limitan los caracteres que rompen esos formatos (espacios, comillas, \, #, $, `)
function Test-PasswordBD([string]$P) {
  return ($P.Length -ge 12) -and ($P -match '[A-Za-z]') -and ($P -match '\d') -and ($P -match '^[A-Za-z0-9!@%^&*()_+=.,:;?~\-]+$')
}

function Test-PasswordAdmin([string]$P) {
  return ($P.Length -ge 10) -and ($P -match '[A-Za-z]') -and ($P -match '\d') -and ($P -notmatch '\s')
}

function Leer-SecretoNuevo([string]$Mensaje, [scriptblock]$Valida, [string]$Regla) {
  while ($true) {
    $p1 = Leer-Secreto $Mensaje
    if (-not (& $Valida $p1)) { Write-Aviso $Regla; continue }
    $p2 = Leer-Secreto 'Escribela otra vez'
    if ($p1 -ne $p2) { Write-Aviso 'No coinciden. Intenta de nuevo.'; continue }
    return $p1
  }
}

function Nuevo-SecretoAleatorio([int]$Bytes = 48) {
  $b = New-Object byte[] $Bytes
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($b)
  $rng.Dispose()
  return -join ($b | ForEach-Object { $_.ToString('x2') })
}

function Escapar-Sql([string]$S) { return $S.Replace('\', '\\').Replace("'", "''") }

# --- Red ---------------------------------------------------------------------

# Primero las interfaces con puerta de enlace (la red real); las virtuales
# (VirtualBox, Hyper-V) normalmente no tienen y quedan al final
function Get-IpCandidatas {
  $conGateway = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { $_.InterfaceIndex })
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notlike 'vEthernet*' -and $_.InterfaceAlias -notlike '*Loopback*' } |
    Select-Object IPAddress, InterfaceAlias, PrefixOrigin, @{ Name = 'Gateway'; Expression = { $conGateway -contains $_.InterfaceIndex } } |
    Sort-Object Gateway -Descending
}

function Elegir-Ip([string]$Sugerida) {
  if ($Sugerida) { return $Sugerida }
  $ips = @(Get-IpCandidatas)
  if ($ips.Count -eq 0) { return (Read-Host '    No detecte la IP. Escribe la IP del servidor') }
  Write-Info 'IP detectadas en esta PC:'
  for ($i = 0; $i -lt $ips.Count; $i++) {
    $tipo = if ($ips[$i].PrefixOrigin -eq 'Dhcp') { 'DHCP, puede cambiar' } else { 'fija' }
    $red = if ($ips[$i].Gateway) { 'con salida a la red' } else { 'sin puerta de enlace, quiza virtual' }
    Write-Info ("  [{0}] {1}  ({2}; {3}; {4})" -f ($i + 1), $ips[$i].IPAddress, $ips[$i].InterfaceAlias, $tipo, $red)
  }
  $r = Read-Host '    Numero de la IP que usaran los demas equipos (Enter = 1, o escribe otra IP)'
  if ([string]::IsNullOrWhiteSpace($r)) { return $ips[0].IPAddress }
  if ($r -match '^\d+$' -and [int]$r -ge 1 -and [int]$r -le $ips.Count) { return $ips[[int]$r - 1].IPAddress }
  return $r.Trim()
}

# --- MySQL -------------------------------------------------------------------

function Buscar-BinMySQL {
  $dirs = @(Get-ChildItem 'C:\Program Files\MySQL' -Directory -Filter 'MySQL Server *' -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName 'bin\mysql.exe') } |
    Sort-Object Name -Descending)
  if ($dirs.Count -eq 0) { return $null }
  return (Join-Path $dirs[0].FullName 'bin')
}

function Buscar-ServicioMySQL {
  return Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -like 'MySQL*' } | Select-Object -First 1
}

# Ejecuta SQL como root con un archivo de opciones temporal (la contrasena no
# aparece en la linea de comandos) y devuelve la salida sin encabezados
function Invoke-MySQL([string]$Bin, [string]$PasswordRoot, [string]$Sql, [string]$BD = '') {
  $cnf = Join-Path $env:TEMP ("dc_" + [guid]::NewGuid().ToString('N') + '.cnf')
  Escribir-Archivo $cnf "[client]`nuser=root`npassword=`"$($PasswordRoot.Replace('\','\\').Replace('"','\"'))`"`n"
  try {
    Restringir-Archivo $cnf
    $argumentos = @("--defaults-extra-file=$cnf", '--default-character-set=utf8mb4', '-N', '-B', '-e', $Sql)
    if ($BD) { $argumentos += $BD }
    $salida = & (Join-Path $Bin 'mysql.exe') @argumentos
    if ($LASTEXITCODE -ne 0) { throw "MySQL respondio con error (codigo $LASTEXITCODE)" }
    return $salida
  } finally {
    Remove-Item $cnf -Force -ErrorAction SilentlyContinue
  }
}

function Test-RootMySQL([string]$Bin, [string]$PasswordRoot) {
  try { Invoke-MySQL $Bin $PasswordRoot 'SELECT 1' | Out-Null; return $true } catch { return $false }
}

# Si MySQL se instalo sin configurar (solo binarios), crea la carpeta de datos y el servicio
function Inicializar-MySQL([string]$Bin) {
  $base = Split-Path $Bin -Parent
  $datos = 'C:\ProgramData\MySQL\data'
  $ini = 'C:\ProgramData\MySQL\my.ini'
  New-Item -ItemType Directory -Force (Split-Path $ini -Parent) | Out-Null
  $ini_contenido = "[mysqld]`nbasedir=$($base.Replace('\','/'))`ndatadir=$($datos.Replace('\','/'))`nport=3306`ncharacter-set-server=utf8mb4`ncollation-server=utf8mb4_unicode_ci`n"
  Escribir-Archivo $ini $ini_contenido
  # Lo que imprimen los programas se manda a la pantalla (Out-Host): si se quedara
  # en la salida de la funcion, se mezclaria con el nombre del servicio que devuelve
  if (-not (Test-Path $datos)) {
    Write-Info 'Inicializando la carpeta de datos de MySQL...'
    Invoke-Nativo (Join-Path $Bin 'mysqld.exe') @("--defaults-file=$ini", '--initialize-insecure', '--console') | Out-Host
  }
  Write-Info 'Registrando el servicio MySQL...'
  Invoke-Nativo (Join-Path $Bin 'mysqld.exe') @('--install', 'MySQL', "--defaults-file=$ini") | Out-Host
  return 'MySQL'
}

# En Windows 10, PowerShell como administrador a veces no encuentra winget aunque
# App Installer este instalado: no queda en el PATH de esa sesion. Se busca el
# ejecutable en las rutas conocidas y se devuelve la ruta completa (o $null).
function Buscar-Winget {
  $cmd = Get-Command winget -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidatos = @(Resolve-Path 'C:\Program Files\WindowsApps\Microsoft.DesktopAppInstaller_*_x64__8wekyb3d8bbwe\winget.exe' -ErrorAction SilentlyContinue |
    Sort-Object { [version]($_.Path -replace '^.*DesktopAppInstaller_([\d.]+)_.*$', '$1') } -Descending |
    ForEach-Object { $_.Path })
  $candidatos += (Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe')
  foreach ($c in $candidatos) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

# --- Pasos -------------------------------------------------------------------

function Paso-Requisitos {
  Write-Paso '1/12  Revisando permisos'
  $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
  if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Ejecuta este script en PowerShell como administrador (clic derecho > Ejecutar como administrador).'
  }
  Write-Ok "Administrador: $env:USERDOMAIN\$env:USERNAME"
}

function Paso-Windows {
  Write-Paso '2/12  Zona horaria y energia'
  tzutil /s 'Central Standard Time (Mexico)'
  Write-Ok "Zona horaria: $(tzutil /g)"
  powercfg /change standby-timeout-ac 0
  powercfg /hibernate off
  Write-Ok 'La PC ya no se suspende ni hiberna'
}

function Paso-Programas {
  Write-Paso '3/12  Git, Node.js y MySQL'
  Actualizar-Path
  $faltan = @()
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { $faltan += @{ Nombre = 'Git'; Id = 'Git.Git' } }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $faltan += @{ Nombre = 'Node.js LTS'; Id = 'OpenJS.NodeJS.LTS' } }
  if (-not (Buscar-BinMySQL)) { $faltan += @{ Nombre = 'MySQL Server'; Id = 'Oracle.MySQL' } }

  if ($faltan.Count -gt 0) {
    $winget = Buscar-Winget
    if (-not $winget) {
      throw "Faltan: $(($faltan | ForEach-Object { $_.Nombre }) -join ', '). No hay winget: instalalos a mano (ver DEPLOY.md) y vuelve a ejecutar."
    }
    Write-Info "winget: $winget"
    Write-Info "Se instalaran con winget: $(($faltan | ForEach-Object { $_.Nombre }) -join ', ')"
    if (-not (Confirmar 'Al continuar aceptas sus licencias. Continuar?')) { throw 'Instalacion cancelada.' }
    foreach ($p in $faltan) {
      Write-Info "Instalando $($p.Nombre)..."
      # Out-Host: la salida de winget no debe mezclarse con la ruta de MySQL que devuelve este paso
      & $winget install --id $p.Id -e --silent --accept-package-agreements --accept-source-agreements | Out-Host
      if ($LASTEXITCODE -ne 0) { Write-Aviso "winget termino con codigo $LASTEXITCODE para $($p.Nombre)" }
    }
    Actualizar-Path
  }

  foreach ($cmd in 'git', 'node', 'npm') {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
      throw "No encuentro '$cmd'. Cierra PowerShell, abre otra como administrador y vuelve a ejecutar el script."
    }
  }
  Write-Ok "Git $((git --version) -replace 'git version ','') | Node $(node -v)"

  $bin = Buscar-BinMySQL
  if (-not $bin) {
    throw 'MySQL Server no quedo instalado. Instalalo con MySQL Installer (https://dev.mysql.com/downloads/installer/), anota la contrasena de root y vuelve a ejecutar.'
  }
  Write-Ok "MySQL en $bin"
  return $bin
}

function Paso-MySQL([string]$Bin) {
  Write-Paso '4/12  Servicio MySQL y contrasena de root'
  $servicio = Buscar-ServicioMySQL
  $recienInicializado = $false
  if (-not $servicio) {
    Write-Aviso 'MySQL esta instalado pero sin servicio. Lo configuro.'
    $nombre = Inicializar-MySQL $Bin
    $servicio = Get-Service -Name $nombre -ErrorAction SilentlyContinue
    if (-not $servicio) { $servicio = Buscar-ServicioMySQL }
    if (-not $servicio) { throw 'No se pudo registrar el servicio de MySQL. Revisa el mensaje de arriba y vuelve a ejecutar el script.' }
    $recienInicializado = $true
  }
  Set-Service $servicio.Name -StartupType Automatic
  if ($servicio.Status -ne 'Running') { Start-Service $servicio.Name }
  Write-Ok "Servicio $($servicio.Name) en inicio automatico y corriendo"

  # MySQL recien inicializado (o instalado sin contrasena): root entra sin contrasena
  if (Test-RootMySQL $Bin '') {
    if (-not $recienInicializado) { Write-Aviso 'El usuario root de MySQL no tiene contrasena.' }
    Write-Info 'Elige la contrasena de root de MySQL y guardala en un lugar seguro.'
    $root = Leer-SecretoNuevo 'Nueva contrasena de root' { param($p) Test-PasswordBD $p } 'Minimo 12 caracteres, letras y numeros, sin espacios, comillas, \, #, $ ni `.'
    Invoke-MySQL $Bin '' "ALTER USER 'root'@'localhost' IDENTIFIED BY '$(Escapar-Sql $root)';" | Out-Null
    Write-Ok 'Contrasena de root establecida'
    return $root
  }

  for ($i = 1; $i -le 3; $i++) {
    $root = Leer-Secreto 'Contrasena de root de MySQL'
    if (Test-RootMySQL $Bin $root) { Write-Ok 'Conexion como root correcta'; return $root }
    Write-Aviso 'No pude conectar con esa contrasena.'
  }
  throw 'No se pudo conectar a MySQL como root.'
}

function Paso-Codigo {
  Write-Paso '5/12  Codigo de DualCheck'
  if (Test-Path (Join-Path $Ruta '.git')) {
    Write-Info "Ya existe $Ruta; descargando cambios de $Rama..."
    Invoke-Nativo 'git' @('-C', $Ruta, 'pull', 'origin', $Rama)
  } else {
    Invoke-Nativo 'git' @('clone', '-b', $Rama, $Repo, $Ruta)
  }
  Write-Ok "Codigo en $Ruta ($((git -C $Ruta log --oneline -1)))"
}

# Devuelve la contrasena del usuario de la BD (de .env si ya existe)
function Paso-BaseDatos([string]$Bin, [string]$Root) {
  Write-Paso '6/12  Base de datos'
  $envServidor = Join-Path $Ruta 'server\.env'
  $pwBD = $null
  if (Test-Path $envServidor) {
    $linea = Get-Content $envServidor | Where-Object { $_ -like 'DB_PASSWORD=*' } | Select-Object -First 1
    if ($linea) { $pwBD = $linea.Substring('DB_PASSWORD='.Length) }
    Write-Info 'Ya existe server\.env: uso su contrasena de la base de datos.'
  }
  if (-not $pwBD) {
    Write-Info "Elige la contrasena del usuario '$UsuarioBD' (la usa la app; no tienes que recordarla, queda en server\.env)."
    $pwBD = Leer-SecretoNuevo "Contrasena para '$UsuarioBD'" { param($p) Test-PasswordBD $p } 'Minimo 12 caracteres, letras y numeros, sin espacios, comillas, \, #, $ ni `.'
  }

  $tablas = [int](Invoke-MySQL $Bin $Root "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '$NombreBD'")
  if ($tablas -gt 0) {
    Write-Ok "La base $NombreBD ya existe con $tablas tablas: NO se vuelve a crear (se conservan los datos)"
    $script:BaseExistia = $true
  } else {
    if ($NombreBD -ne 'dualcheck_db') { throw 'schema.sql crea la base dualcheck_db; para otro nombre crea la base a mano.' }
    $schema = (Join-Path $Ruta 'server\schema.sql').Replace('\', '/')
    Invoke-MySQL $Bin $Root "source $schema" | Out-Null
    Write-Ok "Base $NombreBD creada desde schema.sql"
    $script:BaseExistia = $false
  }

  $u = Escapar-Sql $UsuarioBD
  $p = Escapar-Sql $pwBD
  Invoke-MySQL $Bin $Root "CREATE USER IF NOT EXISTS '$u'@'localhost' IDENTIFIED BY '$p'; ALTER USER '$u'@'localhost' IDENTIFIED BY '$p'; GRANT ALL PRIVILEGES ON ``$NombreBD``.* TO '$u'@'localhost'; FLUSH PRIVILEGES;" | Out-Null
  Write-Ok "Usuario $UsuarioBD con permisos sobre $NombreBD"
  return $pwBD
}

function Paso-Api([string]$PwBD, [string]$Bin, [string]$Root) {
  Write-Paso '7/12  API (backend)'
  $servidor = Join-Path $Ruta 'server'
  $envServidor = Join-Path $servidor '.env'
  if (-not (Test-Path $envServidor)) {
    $contenido = @(
      'PORT=3001',
      'DB_HOST=localhost',
      "DB_USER=$UsuarioBD",
      "DB_PASSWORD=$PwBD",
      "DB_NAME=$NombreBD",
      "JWT_SECRET=$(Nuevo-SecretoAleatorio 48)",
      'IP_EQUIPO_ESTUDIANTE='
    ) -join "`n"
    Escribir-Archivo $envServidor ($contenido + "`n")
    Restringir-Archivo $envServidor
    Write-Ok 'server\.env creado con un JWT_SECRET aleatorio (sin BOM)'
  } else {
    Write-Ok 'server\.env ya existe: se conserva'
  }

  Actualizar-Path
  Invoke-Nativo 'npm.cmd' @('install', '-g', 'pnpm', 'pm2')
  $prefijo = (& npm.cmd prefix -g).Trim()
  $script:Pnpm = Join-Path $prefijo 'pnpm.cmd'
  $script:Pm2 = Join-Path $prefijo 'pm2.cmd'
  Write-Ok "pnpm y pm2 en $prefijo"

  Invoke-Nativo $script:Pnpm @('install') $servidor
  Write-Ok 'Dependencias del servidor instaladas'

  if ($script:BaseExistia) {
    Write-Info 'Aplicando migraciones a la base existente...'
    Get-ChildItem (Join-Path $servidor 'scripts') -Filter 'migrar_*.js' | Sort-Object Name | ForEach-Object {
      Invoke-Nativo 'node' @("scripts\$($_.Name)") $servidor
    }
  }

  $admins = [int](Invoke-MySQL $Bin $Root "SELECT COUNT(*) FROM usuarios WHERE perfil = 'administrador'" $NombreBD)
  $crear = $true
  if ($admins -gt 0) { $crear = Confirmar "Ya hay $admins administrador(es). Crear otro o restablecer uno?" $false }
  if ($crear) {
    do { $correo = (Read-Host '    Correo del administrador de la app').Trim() } until ($correo -match '^[^\s@]+@[^\s@]+\.[^\s@]+$')
    $pwAdmin = Leer-SecretoNuevo 'Contrasena del administrador' { param($p) Test-PasswordAdmin $p } 'Minimo 10 caracteres, con letras y numeros, sin espacios.'
    Invoke-Nativo 'node' @('scripts\crear_admin.js', $correo, $pwAdmin) $servidor
    $pwAdmin = $null
  }

  Invoke-NativoOpcional $script:Pm2 @('delete', 'dualcheck-api')
  Invoke-Nativo $script:Pm2 @('start', (Join-Path $servidor 'src\index.js'), '--name', 'dualcheck-api', '--cwd', $servidor)
  Write-Ok 'API levantada con pm2 (dualcheck-api)'
}

function Paso-Web([string]$Ip) {
  Write-Paso '8/12  Cliente web'
  $cliente = Join-Path $Ruta 'client'
  Escribir-Archivo (Join-Path $cliente '.env.production') "VITE_API_URL=http://${Ip}:3001/api`n"
  Write-Ok "client\.env.production -> http://${Ip}:3001/api"
  Invoke-Nativo $script:Pnpm @('install') $cliente
  Invoke-Nativo $script:Pnpm @('build') $cliente
  Invoke-NativoOpcional $script:Pm2 @('delete', 'dualcheck-web')
  Invoke-Nativo $script:Pm2 @('serve', (Join-Path $cliente 'dist'), '5173', '--spa', '--name', 'dualcheck-web')
  Invoke-Nativo $script:Pm2 @('save')
  Write-Ok 'Cliente compilado y servido en el puerto 5173; procesos guardados (pm2 save)'
}

function Paso-Firewall {
  Write-Paso '9/12  Firewall de Windows'
  foreach ($regla in @(@{ N = 'DualCheck API'; P = 3001 }, @{ N = 'DualCheck Web'; P = 5173 })) {
    if (Get-NetFirewallRule -DisplayName $regla.N -ErrorAction SilentlyContinue) {
      Write-Ok "Regla '$($regla.N)' ya existe"
    } else {
      New-NetFirewallRule -DisplayName $regla.N -Direction Inbound -Protocol TCP -LocalPort $regla.P -Action Allow -Profile Any | Out-Null
      Write-Ok "Puerto $($regla.P) abierto ($($regla.N))"
    }
  }
}

function Paso-Arranque {
  Write-Paso '10/12  Arranque automatico al encender la PC'
  Write-Info 'Para que la app arranque aunque nadie inicie sesion, Windows pide la contrasena'
  Write-Info "de tu usuario ($env:USERDOMAIN\$env:USERNAME). No se guarda en ningun archivo."
  $accion = New-ScheduledTaskAction -Execute $script:Pm2 -Argument 'resurrect'
  $disparador = New-ScheduledTaskTrigger -AtStartup
  $disparador.Delay = 'PT1M'  # da tiempo a que arranque MySQL
  $ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
  for ($i = 1; $i -le 3; $i++) {
    $pwWin = Leer-Secreto 'Contrasena de tu usuario de Windows'
    try {
      Register-ScheduledTask -TaskName 'DualCheck arranque' -Action $accion -Trigger $disparador -Settings $ajustes `
        -User "$env:USERDOMAIN\$env:USERNAME" -Password $pwWin -RunLevel Highest -Force | Out-Null
      $pwWin = $null
      Write-Ok "Tarea 'DualCheck arranque' creada (pm2 resurrect al encender)"
      return
    } catch {
      $pwWin = $null
      Write-Aviso "Windows no acepto la contrasena o la cuenta: $($_.Exception.Message)"
    }
  }
  Write-Aviso "No se creo la tarea de arranque. Creala despues con el paso 8 de DEPLOY.md."
}

function Paso-Respaldo([string]$Bin, [string]$PwBD) {
  Write-Paso '11/12  Respaldo diario'
  New-Item -ItemType Directory -Force $CarpetaRespaldos | Out-Null
  $cnf = Join-Path $Ruta 'respaldo.cnf'
  Escribir-Archivo $cnf "[client]`nuser=$UsuarioBD`npassword=`"$PwBD`"`n"
  Restringir-Archivo $cnf
  $mysqldump = Join-Path $Bin 'mysqldump.exe'
  $script_respaldo = @"
`$destino = "$CarpetaRespaldos\dualcheck_`$(Get-Date -Format yyyy-MM-dd_HHmm).sql"
& "$mysqldump" --defaults-extra-file="$cnf" --single-transaction --no-tablespaces --default-character-set=utf8mb4 --databases $NombreBD --result-file="`$destino"
if (`$LASTEXITCODE -ne 0) { exit `$LASTEXITCODE }
Get-ChildItem "$CarpetaRespaldos\dualcheck_*.sql" | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item
"@
  $archivo = Join-Path $Ruta 'respaldo.ps1'
  Escribir-Archivo $archivo $script_respaldo

  Invoke-Nativo 'powershell.exe' @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $archivo)
  $ultimo = Get-ChildItem "$CarpetaRespaldos\dualcheck_*.sql" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $ultimo -or $ultimo.Length -eq 0) { throw 'El respaldo de prueba no genero un archivo.' }
  Write-Ok "Respaldo de prueba: $($ultimo.FullName) ($([math]::Round($ultimo.Length / 1KB)) KB)"

  $accion = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$archivo`""
  $disparador = New-ScheduledTaskTrigger -Daily -At $HoraRespaldo
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  Register-ScheduledTask -TaskName 'DualCheck respaldo' -Action $accion -Trigger $disparador -Principal $principal -Force | Out-Null
  Write-Ok "Tarea 'DualCheck respaldo' diaria a las $HoraRespaldo (en $CarpetaRespaldos, se guardan 30 dias)"
}

function Paso-Verificar([string]$Ip) {
  Write-Paso '12/12  Verificacion'
  $api = $null
  for ($i = 0; $i -lt 10 -and -not $api; $i++) {
    try { $api = Invoke-RestMethod 'http://localhost:3001/' -TimeoutSec 3 } catch { Start-Sleep -Seconds 1 }
  }
  if ($api) { Write-Ok "API: $($api.mensaje)" } else { Write-Aviso 'La API no responde. Revisa: pm2.cmd logs dualcheck-api --lines 50' }
  try {
    $web = Invoke-WebRequest 'http://localhost:5173/' -UseBasicParsing -TimeoutSec 5
    Write-Ok "Web: HTTP $($web.StatusCode)"
  } catch { Write-Aviso 'El cliente web no responde. Revisa: pm2.cmd logs dualcheck-web --lines 50' }
}

# --- Principal ---------------------------------------------------------------

function Main {
  $log = Join-Path $env:USERPROFILE ("dualcheck_instalacion_" + (Get-Date -Format 'yyyyMMdd_HHmm') + '.log')
  Start-Transcript -Path $log | Out-Null
  try {
    Write-Host 'Instalador del servidor de DualCheck UT' -ForegroundColor Cyan
    Write-Host "Registro de esta instalacion: $log (no incluye contrasenas)"

    Paso-Requisitos
    Paso-Windows
    $bin = Paso-Programas
    $root = Paso-MySQL $bin
    Paso-Codigo
    $pwBD = Paso-BaseDatos $bin $root
    Write-Paso 'IP del servidor'
    $ip = Elegir-Ip $IpServidor
    Write-Ok "Los demas equipos entraran por http://${ip}:5173"
    Paso-Api $pwBD $bin $root
    Paso-Web $ip
    Paso-Firewall
    Paso-Arranque
    Paso-Respaldo $bin $pwBD
    Paso-Verificar $ip
    $root = $null; $pwBD = $null

    Write-Host ''
    Write-Host '================ INSTALACION TERMINADA ================' -ForegroundColor Green
    Write-Host "  App:            http://${ip}:5173"
    Write-Host "  Codigo:         $Ruta"
    Write-Host "  Respaldos:      $CarpetaRespaldos (diario a las $HoraRespaldo)"
    Write-Host '  Comandos pm2:   PowerShell como administrador, con .cmd (pm2.cmd list, pm2.cmd logs)'
    Write-Host ''
    Write-Host '  Falta hacer a mano:' -ForegroundColor Yellow
    Write-Host "   1. Pide a TI que la IP $ip sea fija (o reserva DHCP)."
    Write-Host '   2. Reinicia la PC SIN iniciar sesion y abre la app desde otro equipo.'
    Write-Host '   3. Si no abre desde otro equipo, pide a TI permitir los puertos 3001 y 5173.'
    Write-Host '   4. Crea el periodo real revisando bien la fecha de inicio (no se puede editar).'
    Write-Host "   5. Copia $CarpetaRespaldos a una USB o a Drive de vez en cuando."
  } finally {
    Stop-Transcript | Out-Null
  }
}

# Al cargarlo con ". .\instalar_servidor.ps1" solo define las funciones (para probarlas)
if ($MyInvocation.InvocationName -ne '.') { Main }
