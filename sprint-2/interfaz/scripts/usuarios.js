const nodoUsuario = id => document.getElementById(id);
const rutaUsuarios = '/api/usuarios';
const formatoAccesoUsuario = new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeStyle:'short',timeZone:'America/Lima'});
const fechaAccesoUsuario = fecha => fecha ? formatoAccesoUsuario.format(new Date(fecha)) : 'Sin registro';
const permisosUsuario = {
  ADMINISTRADOR:['—','—','—','—','—','—','—','Consulta, registro y edición'],
  GERENCIA:['Consulta y autorización de archivo','Consulta y archivo','—','—','—','Consulta y resolución de expedientes','Consulta consolidada','—'],
  PROYECTOS:['Consulta, registro y edición','Consulta, registro y edición','Consulta de materiales','Consulta y gestión de asignaciones','Consulta, registro y edición','Resumen por obra en Reportes','Consulta operativa','—'],
  ALMACEN:['Consulta de catálogo','Consulta por obra','Consulta, registro y edición','—','—','—','Consulta de almacén','—'],
  PERSONAL:['Consulta de catálogo','Consulta por obra','—','Consulta, registro y edición','—','—','Consulta de personal','—'],
  FINANZAS:['Consulta de catálogo','Consulta de partidas','Consulta de entregas','Consulta de costos','—','Consulta, registro y edición','Consulta financiera','—'],
  REVISION:['Consulta','Consulta','Consulta','Consulta','Consulta','Consulta y observación','Consulta consolidada','Consulta básica']
};

function tablaUsuarios(columnas, filas) {
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const nombre of columnas) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = nombre;
    cabecera.append(th);
  }
  const cuerpo = tabla.createTBody();
  for (const fila of filas) {
    const tr = cuerpo.insertRow();
    for (const valor of fila) tr.insertCell().append(valor ?? '—');
  }
  return filas.length ? tabla : 'Sin resultados.';
}

function etiquetaUsuario(texto, clase) {
  const etiqueta = document.createElement('span');
  etiqueta.className = clase;
  etiqueta.textContent = texto;
  return etiqueta;
}

function botonUsuario(icono, accion, cuenta, ejecutar) {
  return accionProyecto(icono, accion, {nombre:cuenta.usuario}, ejecutar);
}

async function prepararUsuarios() {
  const enlace = document.createElement('a');
  enlace.href = '#usuarios';
  enlace.textContent = 'Usuarios y roles';
  nodoUsuario('menu-usuarios').replaceChildren(enlace);
  const estado = nodoUsuario('estado-usuarios');
  if (soloRevision) {
    const cuentas = await datosApi(rutaUsuarios);
    nodoUsuario('cuentas').replaceChildren(tablaUsuarios(['Usuario','Rol','Estado'],
      cuentas.map(c=>[c.usuario,nombresRoles[c.rol],c.activa?'Activo':'Inactivo'])));
    return;
  }
  const filtros = nodoUsuario('filtros-usuarios');
  const formulario = nodoUsuario('alta-usuario');
  const dialogo = nodoUsuario('dialogo-usuario');
  let pagina = 1, solicitud = 0, temporizador, modo, seleccion, roles = [];
  let cursorAuditoria;
  const errorDialogo = nodoUsuario('error-dialogo-usuario');
  const mostrarError = error => { estado.textContent = error.message; };

  async function cargar() {
    const turno = ++solicitud;
    const parametros = new URLSearchParams([...new FormData(filtros)].filter(([,valor])=>valor));
    parametros.set('pagina',pagina);
    const datos = await datosApi(rutaUsuarios+'/gestion?'+parametros);
    if (turno !== solicitud) return;
    if (pagina>1 && !datos.filas.length) { pagina--; return cargar(); }
    if (!roles.length) {
      roles = datos.roles;
      filtros.elements.rol.append(...roles.map(r=>new Option(nombresRoles[r],r)));
      nodoUsuario('usuarios-permisos').querySelector('.tabla').replaceChildren(tablaUsuarios(
        ['Rol','Proyectos','Actividades','Materiales y almacén','Personal','Maquinaria','Finanzas y valorizaciones','Reportes','Usuarios'],
        roles.map(r=>[nombresRoles[r],...permisosUsuario[r]])));
    }
    const totales = [datos.total,roles.length,datos.activos,datos.total-datos.activos];
    nodoUsuario('resumen-usuarios').querySelectorAll('dd').forEach((dd,i)=>{dd.textContent=totales[i];});
    nodoUsuario('cuentas').replaceChildren(tablaUsuarios(
      ['Usuario','Nombres y apellidos','Correo electrónico','Rol','Estado','Último acceso','Acciones'],
      datos.filas.map(c=>[
        nombreCuenta(c),c.nombres,c.correo,etiquetaUsuario(nombresRoles[c.rol],'rol-usuario'),
        etiquetaUsuario(c.activa?'Activo':'Inactivo','estado-cuenta '+(c.activa?'cuenta-activa':'')),
        fechaAccesoUsuario(c.acceso),acciones(c)
      ])));
    const inicio = (pagina-1)*10;
    nodoUsuario('contador-usuarios').textContent = datos.filtrados ?
      `Mostrando ${inicio+1}–${inicio+datos.filas.length} de ${datos.filtrados} usuarios` : '0 usuarios';
    nodoUsuario('usuarios-pagina').textContent = pagina;
    nodoUsuario('usuarios-anterior').disabled = pagina===1;
    nodoUsuario('usuarios-siguiente').disabled = inicio+10>=datos.filtrados;
    window.lucide?.createIcons();
  }

  function nombreCuenta(cuenta) {
    const nombre = document.createElement('strong');
    nombre.className = 'nombre-cuenta';
    nombre.append(etiquetaUsuario(cuenta.usuario.slice(0,2).toUpperCase(),'iniciales-cuenta'),cuenta.usuario);
    return nombre;
  }

  function acciones(cuenta) {
    const grupo = document.createElement('div');
    grupo.className = 'acciones-cuenta';
    grupo.append(botonUsuario('eye','Ver',cuenta,()=>abrir('ver',cuenta)),
      botonUsuario('pencil','Editar',cuenta,()=>abrir('editar',cuenta)),
      botonUsuario('key-round','Restablecer contraseña de',cuenta,()=>abrir('clave',cuenta)));
    if (cuenta.rol!=='ADMINISTRADOR') grupo.append(botonUsuario(cuenta.activa?'lock':'lock-open',
      cuenta.activa?'Desactivar':'Activar',cuenta,()=>cambiarEstado(cuenta).catch(mostrarError)));
    return grupo;
  }

  function abrir(accion, cuenta={}) {
    modo = accion;
    seleccion = cuenta;
    formulario.reset();
    errorDialogo.textContent = '';
    const titulos = {ver:'Datos de la cuenta',editar:'Editar usuario',clave:'Restablecer contraseña',nuevo:'Nuevo usuario'};
    nodoUsuario('titulo-dialogo-usuario').textContent = titulos[modo];
    const selector = formulario.elements.rol;
    const rolesFicha = cuenta.rol==='ADMINISTRADOR' ? [cuenta.rol] : roles.filter(r=>r!=='ADMINISTRADOR');
    selector.replaceChildren(new Option('Selecciona un rol',''),...rolesFicha.map(r=>new Option(nombresRoles[r],r)));
    for (const campo of ['usuario','nombres','correo','rol','clave']) {
      const control = formulario.elements[campo];
      const visible = modo==='clave' ? ['usuario','clave'].includes(campo) : campo!=='clave' || modo==='nuevo';
      control.closest('label').hidden = !visible;
      control.disabled = !visible || modo==='ver' || campo==='usuario' && modo!=='nuevo'
        || campo==='rol' && cuenta.rol==='ADMINISTRADOR';
      control.value = cuenta[campo] ?? '';
    }
    formulario.elements.nombres.required = formulario.elements.correo.required = modo==='nuevo';
    formulario.querySelector('[type=submit]').hidden = modo==='ver';
    dialogo.showModal();
  }

  async function guardar(metodo, ruta, datos) {
    await datosApi(ruta,metodo,datos);
  }

  async function cambiarEstado(cuenta) {
    if (cuenta.activa && !window.confirm(`¿Desactivar la cuenta ${cuenta.usuario}?`)) return;
    await guardar('PUT',rutaUsuarios+'/'+encodeURIComponent(cuenta.usuario),{rol:cuenta.rol,activa:!cuenta.activa});
    await cargar();
    estado.textContent = cuenta.activa?'Cuenta desactivada.':'Cuenta activada.';
  }

  async function cargarAuditoria(antes) {
    const filas = await datosApi(rutaUsuarios+'/auditoria'+(antes?'?antes='+antes:''));
    cursorAuditoria = filas.at(-1)?.id;
    nodoUsuario('usuarios-auditoria').querySelector('.tabla').replaceChildren(tablaUsuarios(
      ['Responsable','Fecha y hora','Módulo','Operación','Registro','Resultado'],
      filas.map(f=>[f.actor,fechaAccesoUsuario(f.fecha),f.modulo,f.operacion,f.registro,
        (f.resultado<300?'Correcto':'Error')+' ('+f.resultado+')'])));
    nodoUsuario('auditoria-siguiente').disabled = filas.length<20;
  }

  formulario.addEventListener('submit',async evento=>{
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(formulario));
    if (modo==='editar' && datos.rol && datos.rol!==seleccion.rol &&
        !window.confirm(`¿Cambiar los permisos de ${seleccion.usuario}?`)) return;
    const boton = evento.submitter;
    boton.disabled = true;
    try {
      const ruta = rutaUsuarios+'/'+encodeURIComponent(seleccion.usuario);
      if (modo==='nuevo') {
        await guardar('POST',rutaUsuarios,{...datos,nombres:datos.nombres.trim(),correo:datos.correo.trim()});
        filtros.reset();
        pagina = 1;
      } else if (modo==='clave') await guardar('PUT',ruta+'/clave',{clave:datos.clave});
      else await guardar('PUT',ruta+'/perfil',{rol:datos.rol || seleccion.rol,
        nombres:datos.nombres.trim() || null,correo:datos.correo.trim() || null});
      dialogo.close();
      formulario.reset();
      await cargar();
      estado.textContent = modo==='clave'?'Contraseña restablecida.':'Cuenta guardada.';
    } catch (error) {
      if (dialogo.open) errorDialogo.textContent=error.message;
      else mostrarError(error);
    } finally { boton.disabled=false; }
  });
  filtros.addEventListener('submit',e=>{e.preventDefault();pagina=1;cargar().catch(mostrarError);});
  filtros.addEventListener('input',()=>{
    clearTimeout(temporizador);
    temporizador=setTimeout(()=>filtros.requestSubmit(),220);
  });
  filtros.addEventListener('reset',()=>setTimeout(()=>filtros.requestSubmit(),0));
  nodoUsuario('usuarios-anterior').onclick=()=>{pagina--;cargar().catch(mostrarError);};
  nodoUsuario('usuarios-siguiente').onclick=()=>{pagina++;cargar().catch(mostrarError);};
  nodoUsuario('nuevo-usuario').onclick=()=>abrir('nuevo');
  nodoUsuario('cerrar-usuario').onclick=()=>{dialogo.close();formulario.reset();};
  nodoUsuario('auditoria-reciente').onclick=()=>cargarAuditoria().catch(mostrarError);
  nodoUsuario('auditoria-siguiente').onclick=()=>cargarAuditoria(cursorAuditoria).catch(mostrarError);
  const pestañas = [...nodoUsuario('pestanas-usuarios').querySelectorAll('button')];
  for (const boton of pestañas) boton.onclick=()=>{
    for (const pestaña of pestañas) {
      pestaña.setAttribute('aria-pressed',String(pestaña===boton));
      nodoUsuario('usuarios-'+pestaña.dataset.seccionUsuario).hidden=pestaña!==boton;
    }
    if (boton.dataset.seccionUsuario==='auditoria') cargarAuditoria().catch(mostrarError);
  };
  await cargar();
  for (const id of ['pestanas-usuarios','resumen-usuarios','filtros-usuarios','nuevo-usuario','paginar-usuarios']) nodoUsuario(id).hidden=false;
}
