# MANUAL DE USUARIO — DUALCHECK UT

**Sistema de Validación de Estadías**
Universidad Tecnológica de Cadereyta (UTCAD)

| Dato | Valor |
|---|---|
| Versión del documento | 1.0 |
| Fecha | 3 de diciembre de 2026 |
| Dirigido a | Administradores, docentes asesores y estudiantes en estadía |
| Documentos relacionados | [Manual de operación](MANUAL_DE_OPERACION.md) · [Solución de problemas](SOLUCION_DE_PROBLEMAS.md) |

---

## Contenido

1. [Introducción](#1-introducción)
2. [Conceptos básicos](#2-conceptos-básicos)
3. [Acceso al sistema](#3-acceso-al-sistema)
4. [Perfil administrador](#4-perfil-administrador)
5. [Perfil Vinculación](#5-perfil-vinculación)
6. [Perfil docente asesor](#6-perfil-docente-asesor)
7. [Perfil estudiante](#7-perfil-estudiante)
8. [Ciclo de trabajo de un cuatrimestre](#8-ciclo-de-trabajo-de-un-cuatrimestre)
9. [Limitaciones conocidas y cómo resolverlas](#9-limitaciones-conocidas-y-cómo-resolverlas)
10. [Preguntas frecuentes](#10-preguntas-frecuentes)
11. [Glosario](#11-glosario)

---

## 1. Introducción

DualCheck UT es una aplicación web que valida la asistencia semanal de los estudiantes que realizan su **estadía**. Cada semana se registra con **doble confirmación**:

1. El **docente asesor** registra que el estudiante asistió.
2. El **estudiante** confirma ese registro.

Una semana solo cuenta como validada cuando existen las dos confirmaciones.

La aplicación funciona dentro de la **red local de la universidad**. No requiere internet ni instalar nada en los equipos de los usuarios: basta con un navegador.

### 1.1 Perfiles de usuario

| Perfil | Quién lo usa | Qué hace |
|---|---|---|
| **Administrador** | Coordinación de estadías | Configura periodos, registra estudiantes y docentes, asigna asesores, aprueba correcciones y genera reportes |
| **Vinculación** | Personal del área de Vinculación | Inicia el proceso de estadía: registra estudiantes (uno por uno o desde Excel), edita sus datos, requisitos y empresa |
| **Docente asesor** | Profesores asesores | Valida a sus estudiantes asignados, registra la asistencia semanal y solicita correcciones |
| **Estudiante** | Alumnos en estadía | Confirma su asistencia semanal desde el equipo autorizado de la universidad |

### 1.2 Requisitos para usar el sistema

- Un equipo conectado a la red de la universidad.
- Un navegador actualizado: Google Chrome, Microsoft Edge o Mozilla Firefox.
- La dirección de la aplicación, que proporciona la coordinación de estadías. Tiene la forma `http://<IP_DEL_SERVIDOR>:5173`.

---

## 2. Conceptos básicos

| Concepto | Descripción |
|---|---|
| **Periodo** | Cuatrimestre de estadías, con fecha de inicio y fecha de fin. Solo hay **un periodo activo** a la vez. |
| **Semana** | Cada periodo tiene **13 semanas**. La semana actual se calcula automáticamente a partir de la fecha de inicio del periodo activo. Antes de la fecha de inicio, la semana es 0 y no se puede registrar nada. |
| **Requisitos documentales** | Tres documentos que el estudiante debe entregar antes de que se le asigne asesor: Datos de Estadía, Carta de No Adeudo (o Convenio de Pago) y Carta de Servicios Escolares. |
| **Asignación** | Vínculo entre un estudiante, su docente asesor y el periodo. Un estudiante solo puede tener **una asignación activa** en todo el sistema. |
| **Validación de la asignación** | Paso que hace el docente para confirmar que el estudiante asignado sí le corresponde. Sin esta validación no se puede registrar asistencia. |
| **Doble confirmación** | Registro del docente más confirmación del estudiante para una misma semana. |
| **Corrección** | Solicitud del docente para registrar una semana que ya pasó. La aprueba o la rechaza el administrador. |

### 2.1 Estados de una semana

| Color | Significado |
|---|---|
| Verde | Doble validación completa: el docente registró y el estudiante confirmó |
| Naranja | El docente registró; falta la confirmación del estudiante |
| Gris claro | Sin registro del docente |
| Gris oscuro | Semana futura: todavía no se puede registrar |

---

## 3. Acceso al sistema

### 3.1 Iniciar sesión

1. Abre el navegador y escribe la dirección de la aplicación, por ejemplo `http://<IP_DEL_SERVIDOR>:5173`. Incluye `http://` y `:5173`.
2. Escribe tu **correo electrónico** y tu **contraseña**.
3. Haz clic en **Entrar al sistema**.

El sistema te lleva automáticamente al panel que corresponde a tu perfil.

### 3.2 Correo y contraseña inicial

| Perfil | Correo con el que entras | Contraseña inicial |
|---|---|---|
| Administrador | El que se registró al instalar o crear la cuenta | La que se definió en ese momento |
| Docente | Su correo institucional | Apellido paterno en minúsculas, sin acentos ni espacios, seguido de `123`. Ejemplo: Muñoz → `munoz123`; De la Cruz → `delacruz123`. El administrador la ve al dar de alta al docente. |
| Estudiante | Su correo personal (el registrado en la carga) | Su matrícula |

### 3.3 Cambio de contraseña obligatorio

La primera vez que entras, o después de que el administrador restablece tu contraseña, el sistema muestra la ventana **Cambio de contraseña requerido**. No puedes usar el sistema hasta completarlo.

1. Escribe la contraseña actual (la inicial o la temporal).
2. Escribe la nueva contraseña dos veces.
3. Haz clic en **Establecer nueva contraseña**.

La nueva contraseña debe:

- Tener al menos **8 caracteres**.
- Incluir **letras y números**.
- Ser diferente de la contraseña actual.

### 3.4 Bloqueo por intentos fallidos

Después de **5 intentos fallidos** la cuenta se bloquea durante **15 minutos** y aparece el mensaje *"Cuenta bloqueada temporalmente. Intenta más tarde."* Pasado ese tiempo se desbloquea sola. Si el usuario no recuerda su contraseña, el administrador puede restablecerla (secciones 4.3.4, 4.4.3 y 4.8), lo que también desbloquea la cuenta.

### 3.5 Duración de la sesión

| Perfil | Duración |
|---|---|
| Estudiante | La sesión expira a los **15 minutos**. Además, se cierra sola tras **90 segundos sin actividad**, porque el equipo de estudiantes es compartido. |
| Docente y administrador | La sesión se mantiene hasta que el usuario hace clic en **Cerrar sesión**. **Cierra siempre la sesión** al terminar, sobre todo en equipos compartidos. |

### 3.6 Olvidé mi contraseña

El sistema no envía correos de recuperación. Acude con la coordinación de estadías: el administrador genera una **contraseña temporal** que deberás cambiar al entrar.

---

## 4. Perfil administrador

### 4.1 Panel principal

El menú lateral tiene siete secciones:

| Sección | Para qué sirve |
|---|---|
| **Periodos** | Crear y administrar los cuatrimestres |
| **Estudiantes** | Registrar estudiantes, revisar requisitos y administrar su acceso |
| **Docentes** | Registrar asesores y administrar su acceso |
| **Vinculación** | Crear y administrar las cuentas del personal de Vinculación |
| **Asignaciones** | Vincular estudiantes con docentes asesores |
| **Correcciones** | Aprobar o rechazar solicitudes de semanas pasadas |
| **Reportes** | Descargar reportes en PDF o Excel |

En la parte inferior del menú se muestra el correo de la cuenta y el botón **Cerrar sesión**.

#### Herramientas comunes de las tablas

- **Buscador:** filtra la tabla mientras escribes.
- **Filtros:** listas desplegables por carrera, grupo, estatus, docente, etc. El botón **Limpiar filtros** los quita todos.
- **Tarjetas de resumen:** muestran totales. Al hacer clic en una tarjeta, la tabla se filtra por ese criterio.
- **Ordenar:** haz clic en el título de una columna.
- **Paginación:** elige cuántas filas ver (10, 25, 50 o 100).

### 4.2 Periodos

> **Importante:** la fecha de inicio del periodo determina la semana actual de **todos** los docentes y estudiantes. Revísala con cuidado antes de guardar: hoy **no se puede editar ni eliminar** un periodo desde la aplicación.

#### 4.2.1 Crear un periodo

1. Entra a **Periodos** y haz clic en **+ Nuevo periodo**.
2. Escribe el **nombre** (por ejemplo, *Enero - Abril 2027*).
3. Selecciona la **fecha de inicio** y la **fecha de fin**. El sistema muestra la duración aproximada en semanas.
4. Haz clic en **Crear periodo**.

Si no hay otro periodo activo, el nuevo queda **activo** de inmediato. Si ya hay uno activo, el nuevo se crea **inactivo** y se activa después.

#### 4.2.2 Activar o desactivar un periodo

- **Activar:** el periodo pasa a ser el único activo; los demás se desactivan.
- **Desactivar:** el sistema queda sin periodo activo. Mientras tanto no se pueden hacer asignaciones nuevas ni registrar asistencia. Úsalo solo de forma temporal.

#### 4.2.3 Cerrar un periodo

Al terminar el cuatrimestre, **Cerrar periodo**:

- Marca como **concluidas** todas sus asignaciones activas.
- Deja el periodo inactivo.
- **No borra ningún dato.** El historial, la asistencia y los reportes siguen disponibles.

Para confirmar, el sistema pide escribir el **nombre exacto** del periodo. Las asignaciones concluidas no se pueden reactivar.

#### 4.2.4 Ver los alumnos de un periodo anterior

El botón **Ver alumnos** abre la sección Estudiantes filtrada por ese periodo, para consultas históricas.

### 4.3 Estudiantes

#### 4.3.1 Vista de la tabla

El selector **Mostrando** permite elegir qué estudiantes ver:

| Opción | Qué muestra |
|---|---|
| Periodo activo | Estudiantes con asignación en el periodo activo, más los que están pendientes de asignar |
| Periodo anterior — *nombre* | Consulta histórica de ese periodo |
| Todos los registros | Todos los estudiantes del sistema |

Las tarjetas de resumen muestran el total en la vista, los activos, los que **no tienen requisitos completos** y los que tienen baja.

#### 4.3.2 Carga masiva desde Excel (recomendada)

1. Haz clic en **Descargar plantilla** y llena el archivo, o usa el formato de control de estadías de la coordinación.
2. Columnas **obligatorias**: **Matrícula, Apellido Paterno, Nombre(s) y Correo Personal**.
3. Columnas opcionales: Abrev. carrera, GEN (generación), Carrera, Grupo, Apellido Materno, Tel. Casa, Tel. Celular, Dirección, Colonia, C.P., Sexo y Programa.
4. Columnas de requisitos: **Datos Estadías**, **Carta N/A o Convenio** y **Carta Servicios Escolares**. Escribe **Sí** o **X** si el documento ya se entregó.
5. Selecciona el archivo y haz clic en **Cargar archivo**. Tamaño máximo: 5 MB.

Al terminar, el sistema muestra cuántos registros se cargaron y la lista de errores **por número de fila** (por ejemplo, matrícula o correo ya registrados). Las filas correctas se guardan aunque otras tengan errores; corrige solo las filas con error y vuelve a cargarlas.

Cada estudiante cargado puede entrar con su **correo personal** y su **matrícula** como contraseña inicial.

#### 4.3.3 Registrar un estudiante individual

1. Haz clic en **+ Nuevo estudiante**.
2. **Datos personales:** matrícula, correo personal, nombre(s) y apellido paterno son obligatorios.
3. **Requisitos:** marca los documentos entregados. Los tres son necesarios para asignar asesor.
4. **Datos de estadía (opcional):** empresa, responsable, RFC, dirección, etc.
5. Haz clic en **Guardar estudiante**.

Si algún dato quedó mal, se corrige después desde el detalle del estudiante con el botón **Editar** (4.3.4).

#### 4.3.4 Detalle del estudiante

El botón **Ver detalle** abre la ficha del estudiante, donde se puede:

| Acción | Descripción |
|---|---|
| **Editar** (Datos personales) | Corregir matrícula, nombre, correo, grupo, carrera, teléfonos, dirección o sexo. El correo personal es también el usuario de acceso del estudiante; su contraseña no cambia |
| **Editar** (Datos de la empresa) | Capturar o corregir la empresa, el responsable, el RFC y demás datos de la estadía |
| **Guardar requisitos** | Marcar o desmarcar los documentos entregados |
| **Guardar estatus** | Cambiar el estatus del estudiante (tabla siguiente) |
| **Dar de baja al estudiante** | Quita el acceso y cancela su asignación activa |
| **Restablecer contraseña** | Genera una contraseña temporal y desbloquea la cuenta |

| Estatus | Efecto |
|---|---|
| Activo | Puede iniciar sesión |
| Baja | No puede iniciar sesión; se cancela su asignación activa |
| Baja por reprobación | Igual que Baja, pero queda registrado el motivo |
| Reincorporado | Recupera el acceso y queda pendiente de asignar asesor |

### 4.4 Docentes

#### 4.4.1 Registrar un docente

1. Haz clic en **+ Nuevo docente**.
2. Escribe nombre(s), apellido paterno, correo institucional (obligatorios), apellido materno y programa educativo.
3. Guarda. El sistema muestra la **contraseña inicial** en un aviso amarillo, con el botón **Copiar**.

> La contraseña inicial **solo se muestra una vez**. Anótala y entrégala personalmente al docente.

#### 4.4.2 Dar de baja a un docente

Solo se puede dar de baja a un docente que **no tenga asignaciones activas**. Primero concluye o cancela sus asignaciones en la sección Asignaciones. Hoy no se puede reactivar a un docente desde la aplicación.

#### 4.4.3 Restablecer la contraseña de un docente

El botón **Restablecer contraseña** genera una contraseña temporal de 8 caracteres, desbloquea la cuenta y obliga a cambiarla al entrar. Se muestra una sola vez.

#### 4.4.4 Entrega segura de contraseñas

- Entrega las contraseñas **en persona**, no por WhatsApp ni por correo.
- No las anotes en lugares visibles.
- El usuario debe cambiarla en su primer ingreso; el sistema lo obliga.

### 4.5 Asignaciones

Requisitos para asignar a un estudiante:

- Debe existir un **periodo activo**.
- El estudiante debe tener los **3 requisitos** entregados.
- El estudiante no debe tener otra asignación activa.
- El estudiante y el docente deben estar activos.

#### 4.5.1 Crear una asignación

1. Haz clic en **+ Nueva asignación** (o en **Asignar ahora** desde el aviso de pendientes).
2. Busca al **estudiante** por nombre, matrícula o grupo.
3. Busca al **docente**. La lista muestra cuántos alumnos tiene cada uno.
4. Revisa el resumen y haz clic en **Confirmar asignación**.

Las tarjetas muestran las asignaciones activas, los estudiantes **pendientes de asignar** y los docentes participando. La sección **Carga por docente** ayuda a repartir a los estudiantes de forma equilibrada.

#### 4.5.2 Concluir o cancelar

| Acción | Cuándo usarla | Resultado |
|---|---|---|
| **Concluir** | El estudiante terminó su estadía | La asignación queda como concluida; su historial se conserva |
| **Cancelar** | La asignación fue un error o el estudiante cambia de asesor | El estudiante queda sin asesor y se le puede asignar otro |

### 4.6 Correcciones

Cuando un docente no registró una semana a tiempo, envía una **solicitud de corrección**. La sección muestra cada solicitud con fecha, docente, estudiante, semana, motivo y estatus.

- **Aprobar:** la semana queda registrada de forma retroactiva por parte del docente. Después, el estudiante debe confirmarla desde su panel.
- **Rechazar:** se puede escribir un motivo (opcional), que queda en el historial.

Solo se procesan solicitudes **pendientes**. Toda aprobación y rechazo queda registrado con el nombre de quién lo hizo.

### 4.7 Reportes

1. Elige el tipo de reporte.
2. Selecciona el **periodo** y, si aplica, el docente o el estudiante.
3. Haz clic en **Descargar PDF** o **Descargar Excel**. El archivo se guarda en la carpeta de descargas.

| Reporte | Contenido |
|---|---|
| **General del periodo** | Todos los estudiantes del periodo: matrícula, grupo, carrera, asesor, semanas validadas, porcentaje de avance y estatus |
| **Por docente** | Estudiantes del docente con una columna por semana: registrado (✓), pendiente (·) o sin registro (-) |
| **Por estudiante** | Las 13 semanas del estudiante: registro del docente, confirmación del estudiante y estado final |

### 4.8 Personal de Vinculación

En la sección **Vinculación** el administrador crea las cuentas del personal que registra a los estudiantes.

1. Haz clic en **+ Nueva cuenta**.
2. Escribe nombre(s), apellido paterno y correo institucional (obligatorios) y apellido materno.
3. Guarda. El sistema genera una **contraseña inicial aleatoria** y la muestra una sola vez en el aviso amarillo, con el botón **Copiar**. La persona deberá cambiarla en su primer ingreso.

Desde la tabla también se puede **Restablecer contraseña**, **Dar de baja** (la persona ya no puede entrar) y **Reactivar** una cuenta dada de baja.

---

## 5. Perfil Vinculación

El personal de Vinculación inicia el proceso de estadía de los estudiantes. Al entrar ve un panel con una sola sección, **Estudiantes**, que funciona igual que la del administrador (4.3) con estas acciones:

| Puede | No puede (lo hace el administrador) |
|---|---|
| Ver la tabla de estudiantes por periodo, buscar y filtrar | Cambiar el estatus ni dar de baja a un estudiante |
| Registrar estudiantes uno por uno (4.3.3) | Restablecer la contraseña de un estudiante |
| Cargar estudiantes desde Excel y descargar la plantilla (4.3.2) | Asignar asesores, administrar docentes o periodos |
| Editar datos personales y datos de la empresa (4.3.4) | Resolver correcciones ni descargar reportes |
| Marcar los requisitos entregados | |

Cuando un estudiante tiene los tres requisitos completos, el administrador ya puede asignarle asesor.

---

## 6. Perfil docente asesor

### 6.1 Mis estudiantes

Al entrar se muestra la lista **Mis estudiantes** del periodo activo, con tarjetas de resumen: estudiantes asignados, asignaciones validadas y pendientes de validar.

### 6.2 Validar una asignación

Antes de registrar asistencia, confirma que cada estudiante te corresponde:

1. Busca al estudiante marcado como **Pendiente validación**.
2. Haz clic en **Validar asignación**.

Si un estudiante no te corresponde, **no lo valides** y avisa a la coordinación de estadías para que corrija la asignación.

### 6.3 Registrar la asistencia semanal

1. Haz clic en **Registrar asistencia** junto al estudiante.
2. Se muestran las 13 semanas. La semana en curso aparece marcada como **Actual**.
3. En la semana actual, haz clic en **Registrar asistencia**.

La semana queda en naranja (*Esperando confirmación del estudiante*) hasta que el estudiante la confirme; entonces pasa a verde.

Reglas:

- Solo se puede registrar la **semana actual**.
- Las semanas futuras están bloqueadas.
- Cada semana se registra una sola vez.

### 6.4 Solicitar una corrección

Si no registraste una semana que ya pasó:

1. En la tarjeta de esa semana, haz clic en **Solicitar corrección**.
2. Explica el motivo (mínimo **10 caracteres**).
3. Haz clic en **Enviar solicitud**.

La solicitud llega al administrador. Mientras está pendiente no se puede enviar otra para la misma semana. Cuando el administrador la aprueba, la semana queda registrada y el estudiante ya puede confirmarla.

### 6.5 Recomendaciones

- Registra la asistencia **cada semana**, durante la semana en curso, para no depender de correcciones.
- El panel está diseñado para computadora; en celular se puede usar, pero la vista no está optimizada.
- Cierra la sesión al terminar.

---

## 7. Perfil estudiante

### 7.1 Dónde se usa

Si la universidad configuró un **equipo autorizado para estudiantes**, solo podrás entrar desde ese equipo. Desde otro equipo aparecerá: *"El acceso de estudiantes solo está permitido desde el equipo autorizado en la universidad."*

### 7.2 Confirmar tu asistencia

1. Inicia sesión con tu correo personal y tu contraseña.
2. Se muestran tu asesor, el periodo, la semana actual, tus asistencias validadas y las pendientes.
3. En cada semana que tu asesor ya registró (en naranja), haz clic en **Confirmar asistencia**.
4. La semana pasa a verde: *Completada*.

| Color | Significado |
|---|---|
| Verde | Completada |
| Naranja | Pendiente de tu confirmación |
| Gris | Tu asesor todavía no la registra |

### 7.3 Mensajes que puedes ver

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| *Sin asesor asignado* | Aún no tienes asesor en el periodo activo | Acude a coordinación de estadías |
| *Tu asesor aún no ha validado tu asignación* | El docente debe confirmar que le corresponden | Avisa a tu asesor |
| *El docente aún no ha registrado la asistencia de esta semana* | Tu asesor no ha registrado esa semana | Espera o avisa a tu asesor |
| *Ya confirmaste tu asistencia esta semana* | Esa semana ya estaba confirmada | Nada; ya quedó |

### 7.4 Cierre automático de la sesión

Para proteger tu cuenta en el equipo compartido:

- Tras **90 segundos sin actividad**, aparece un aviso con cuenta regresiva: *"Tu sesión se cerrará en N s para el siguiente compañero."* Puedes elegir **Seguir aquí** o **Cerrar ahora**.
- La sesión expira a los **15 minutos** aunque haya actividad.

Al terminar, haz clic en **Salir**.

---

## 8. Ciclo de trabajo de un cuatrimestre

| Momento | Responsable | Actividad |
|---|---|---|
| Antes de iniciar | Administrador | Confirmar con coordinación las fechas oficiales. Cerrar el periodo anterior. Crear y activar el periodo nuevo. |
| Antes de iniciar | Administrador | Registrar docentes nuevos y entregarles su contraseña inicial. |
| Antes de iniciar | Vinculación / Administrador | Cargar a los estudiantes desde Excel y revisar los errores por fila. |
| Al recibir documentos | Vinculación / Administrador | Actualizar los requisitos y datos de empresa de cada estudiante. |
| Semana 1 | Administrador | Asignar asesores a todos los estudiantes con requisitos completos. |
| Semana 1 | Docente | Validar sus asignaciones. |
| Cada semana | Docente | Registrar la asistencia de la semana actual. |
| Cada semana | Estudiante | Confirmar su asistencia en el equipo autorizado. |
| Cuando ocurra | Docente / Administrador | Solicitar y resolver correcciones de semanas pasadas. |
| Durante el periodo | Administrador | Revisar avances con los reportes. |
| Al terminar | Administrador | Descargar los reportes finales, concluir asignaciones y cerrar el periodo. |

---

## 9. Limitaciones conocidas y cómo resolverlas

Estas funciones aún no existen en la aplicación. Mientras se desarrollan, se resuelven así:

| Limitación | Cómo resolverlo hoy |
|---|---|
| No se pueden editar ni eliminar periodos | Revisar las fechas antes de guardar. Si hay un error, solicitar la corrección al responsable técnico antes de que inicien los registros. |
| No se puede reactivar a un docente dado de baja | Solicitar el cambio al responsable técnico |
| No hay carga masiva de docentes | Registrarlos uno por uno |
| Los usuarios no pueden cambiar su contraseña cuando quieran | El administrador la restablece y el usuario elige una nueva al entrar |
| Estudiantes que se incorporan tarde | Sus semanas anteriores se registran con solicitudes de corrección |
| No se pueden crear administradores desde la aplicación | Se crean en el servidor. Ver el [Manual de operación](MANUAL_DE_OPERACION.md). |

---

## 10. Preguntas frecuentes

**¿Por qué no aparece un estudiante para asignar?**
Le faltan requisitos, está dado de baja o ya tiene una asignación activa. Revisa su detalle en Estudiantes.

**¿Por qué el docente no puede registrar una semana?**
Solo se registra la semana actual. Las semanas pasadas requieren una solicitud de corrección; las futuras están bloqueadas. También debe haber validado la asignación.

**La semana actual no coincide con el calendario. ¿Qué pasa?**
Se calcula desde la fecha de inicio del periodo activo. Revisa esa fecha en Periodos y la fecha y hora del servidor.

**¿Se pierden los datos al cerrar un periodo?**
No. Cerrar un periodo solo concluye sus asignaciones y lo desactiva. Todo sigue disponible en reportes y consultas históricas.

**¿Cada cuánto se respalda la información?**
El servidor hace un respaldo automático todos los días a las 22:00 y conserva los últimos 30 días.

**¿Puedo entrar desde mi casa?**
No. La aplicación solo funciona dentro de la red de la universidad.

---

## 11. Glosario

| Término | Definición |
|---|---|
| Asesor | Docente responsable de dar seguimiento a la estadía de un estudiante |
| Bitácora | Registro interno de las acciones relevantes: quién hizo qué y cuándo |
| Estadía | Periodo de prácticas profesionales del estudiante en una empresa |
| Periodo activo | Cuatrimestre en curso; el único en el que se asigna y se registra asistencia |
| Red local | Red interna de la universidad; la aplicación no está publicada en internet |
| Retroactivo | Registro de una semana que ya pasó, mediante una corrección aprobada |
