const formulario = document.querySelector('#valorizacion');
const tabla = document.querySelector('#partidas');
const total = document.querySelector('#total');
const estado = document.querySelector('#estado');
const calcular = document.querySelector('#calcular');
const guardar = document.querySelector('#guardar');
const consulta = document.querySelector('#consulta');
const estadoConsulta = document.querySelector('#estado-consulta');
const altaObra = document.querySelector('#alta-obra');
const estadoObras = document.querySelector('#estado-obras');
const selectorObra = formulario.elements.proyectoId;
const importarMetrados = document.querySelector('#importar-metrados');
importarMetrados.addEventListener('click', async () => {
  const { inicioPeriodo, finPeriodo } = formulario.elements;
  if (![selectorObra, inicioPeriodo, finPeriodo].every(campo => campo.reportValidity())) return;
  const consulta = new URLSearchParams({ desde: inicioPeriodo.value, hasta: finPeriodo.value });
  const obra = selectorObra.value;
  importarMetrados.disabled = true;
  try {
    const partidas = await datosApi('/api/proyectos/' + obra + '/actividades/partidas?' + consulta);
    if (selectorObra.value !== obra || inicioPeriodo.value !== consulta.get('desde') || finPeriodo.value !== consulta.get('hasta')) return;
    if (!partidas.length) {
      estado.textContent = 'No hay metrados netos registrados para este período.';
      return;
    }
    if (partidas.some(partida => partida.metradoEjecutado < 0)) {
      estado.textContent = 'El período incluye ajustes de metrado negativos. Revisa el historial antes de valorizar.';
      return;
    }
    const existentes = new Set([...tabla.querySelectorAll('[name="partida"]')].map(campo => campo.value.trim()));
    for (const partida of partidas) {
      const nombre = partida.partida + ' (' + partida.unidad + ')';
      if (!existentes.has(nombre)) agregarPartida({ partida: nombre, metradoEjecutado: partida.metradoEjecutado });
    }
    for (const fila of tabla.rows) {
      if ([...fila.querySelectorAll('input')].every(campo => !campo.value)) fila.remove();
    }
    limpiarResultado();
    estado.textContent = 'Metrados incorporados. Completa los precios unitarios contractuales.';
  } catch (error) {
    estado.textContent = error.message;
  } finally {
    importarMetrados.disabled = false;
  }
});
const salida = document.querySelector('#cerrar-sesion');
let proteccion;
let soloRevision = false;
let cerrandoSesion = false;
salida.addEventListener('submit', () => { cerrandoSesion = true; });
window.addEventListener('pageshow', () => { cerrandoSesion = false; });
const nombresRoles = {
  ADMINISTRADOR: 'Administración', GERENCIA: 'Gerencia', PROYECTOS: 'Proyectos',
  ALMACEN: 'Almacén', PERSONAL: 'Personal', FINANZAS: 'Finanzas', REVISION: 'Revisión'
};

async function api(ruta, opciones = {}) {
  const respuesta = await fetch(ruta, opciones);
  if (respuesta.status === 401 && !cerrandoSesion) location.assign('/login.html');
  if (respuesta.status === 403) throw new Error('Tu cuenta no tiene acceso a esta operación.');
  return respuesta;
}

async function cargarObras() {
  try {
    const respuesta = await api('/api/proyectos');
    if (!respuesta.ok) throw new Error();
    const obras = await respuesta.json();
    obras.forEach(obra => {
      if (!Array.from(selectorObra.options).some(opcion => opcion.value === String(obra.id))) {
        selectorObra.add(new Option(obra.nombre, obra.id));
      }
    });
    if (!obras.length) estadoObras.textContent = 'Registra una obra para empezar.';
  } catch {
    estadoObras.textContent = 'No se pudo cargar el catálogo de obras.';
  }
}

altaObra.addEventListener('submit', async evento => {
  evento.preventDefault();
  const nombre = altaObra.elements.nombre.value;
  const estadoInicial = altaObra.elements.estado.value;
  const botonAlta = evento.submitter;
  botonAlta.disabled = true;
  try {
    const ficha = await datosFichaProyecto(altaObra);
    const respuesta = await api('/api/proyectos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [proteccion.headerName]: proteccion.token },
      body: JSON.stringify({ nombre, ficha, estado: estadoInicial }),
    });
    const obra = await respuesta.json();
    if (!respuesta.ok) throw new Error(obra.mensaje || 'No se pudo registrar la obra.');
    selectorObra.add(new Option(obra.nombre, obra.id));
    selectorObra.value = obra.id;
    altaObra.reset();
    limpiarResultado();
    seleccionarObraRegistrada({ ...obra, ficha, estado: estadoInicial, avance: 0, archivado: false });
    dialogoAltaProyecto.close();
    estadoDashboard.textContent = 'Proyecto registrado.';
  } catch (error) {
    estadoObras.textContent = error instanceof TypeError ? 'No se pudo conectar con el servidor.' : error.message;
  } finally {
    botonAlta.disabled = false;
  }
});

function limpiarResultado() {
  tabla.querySelectorAll('output').forEach(celda => { celda.textContent = '—'; });
  total.textContent = 'Pendiente';
  estado.textContent = '';
}

function agregarPartida(datos = {}) {
  const fila = document.querySelector('#fila').content.cloneNode(true);
  fila.querySelectorAll('input').forEach(campo => {
    campo.value = datos[campo.name] ?? '';
    campo.readOnly = soloRevision;
  });
  tabla.append(fila);
  limpiarResultado();
}

document.querySelector('#agregar').addEventListener('click', () => agregarPartida());
tabla.addEventListener('click', evento => {
  if (!evento.target.matches('.quitar')) return;
  evento.target.closest('tr').remove();
  if (!tabla.rows.length) agregarPartida();
  limpiarResultado();
});

document.querySelector('#ejemplo').addEventListener('click', () => {
  if (!selectorObra.value && selectorObra.options.length > 1) selectorObra.selectedIndex = 1;
  formulario.elements.inicioPeriodo.value = '2026-11-01';
  formulario.elements.finPeriodo.value = '2026-11-30';
  tabla.replaceChildren();
  agregarPartida({ partida: 'Partida en m²', metradoEjecutado: '10', precioUnitario: '25' });
  agregarPartida({ partida: 'Partida en m³', metradoEjecutado: '4', precioUnitario: '80' });
});

formulario.addEventListener('input', limpiarResultado);

function mostrarResultado(resultado) {
  resultado.partidas.forEach((partida, indice) => {
    tabla.rows[indice].querySelector('output').textContent = mostrarImporte(partida.importe);
  });
  total.textContent = mostrarImporte(resultado.importeTotal);
}

function bloquearEdicion(bloqueada) {
  document.querySelectorAll('#valorizacion input, #valorizacion select, #valorizacion button, #consulta input, #consulta button')
    .forEach(control => { control.disabled = bloqueada; });
  if (soloRevision) selectorObra.disabled = true;
}

formulario.addEventListener('submit', async evento => {
  evento.preventDefault();
  if (soloRevision) return;
  const guardando = evento.submitter === guardar;
  limpiarResultado();
  const solicitud = {
    proyectoId: formulario.elements.proyectoId.value,
    inicioPeriodo: formulario.elements.inicioPeriodo.value,
    finPeriodo: formulario.elements.finPeriodo.value,
    partidas: Array.from(tabla.rows, fila => Object.fromEntries(
      Array.from(fila.querySelectorAll('input'), campo => [campo.name, campo.value])
    ))
  };
  bloquearEdicion(true);
  const boton = guardando ? guardar : calcular;
  const etiqueta = boton.textContent;
  boton.textContent = guardando ? 'Guardando…' : 'Calculando…';
  try {
    const respuesta = await api(guardando ? '/api/valorizaciones' : '/api/valorizaciones/calculo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [proteccion.headerName]: proteccion.token },
      body: JSON.stringify(solicitud)
    });
    const resultado = await respuesta.json();
    if (!respuesta.ok) throw new Error(resultado.mensaje || 'No se pudo completar la operación.');
    mostrarResultado(guardando ? resultado.valorizacion : resultado);
    if (guardando) {
      consulta.elements.registro.value = resultado.id;
      estado.textContent = 'Valorización guardada con el número ' + resultado.id + '.';
    }
  } catch (error) {
    estado.textContent = error instanceof TypeError
      ? 'No se pudo conectar con el servidor. Intenta de nuevo.'
      : error.message;
  } finally {
    bloquearEdicion(false);
    boton.textContent = etiqueta;
  }
});

consulta.addEventListener('submit', async evento => {
  evento.preventDefault();
  const numero = consulta.elements.registro.value;
  estadoConsulta.textContent = 'Consultando…';
  bloquearEdicion(true);
  try {
    const respuesta = await api('/api/valorizaciones/' + encodeURIComponent(numero));
    if (respuesta.status === 404) throw new Error('No se encontró la valorización.');
    if (!respuesta.ok) throw new Error('No se pudo consultar la valorización.');
    const { valorizacion } = await respuesta.json();
    if (!Array.from(selectorObra.options).some(opcion => opcion.value === String(valorizacion.proyectoId))) {
      selectorObra.add(new Option('Obra histórica #' + valorizacion.proyectoId, valorizacion.proyectoId));
    }
    selectorObra.value = valorizacion.proyectoId;
    formulario.elements.inicioPeriodo.value = valorizacion.inicioPeriodo;
    formulario.elements.finPeriodo.value = valorizacion.finPeriodo;
    tabla.replaceChildren();
    valorizacion.partidas.forEach(agregarPartida);
    mostrarResultado(valorizacion);
    estadoConsulta.textContent = 'Valorización ' + numero + ' cargada en el formulario.';
  } catch (error) {
    estadoConsulta.textContent = error instanceof TypeError
      ? 'No se pudo conectar con el servidor.'
      : error.message;
  } finally {
    bloquearEdicion(false);
  }
});

async function prepararSesion() {
  try {
    const [sesion, csrf] = await Promise.all([api('/sesion'), api('/sesion/csrf')]);
    if (!sesion.ok || !csrf.ok) throw new Error();
    const usuario = await sesion.json();
    proteccion = await csrf.json();
    const campo = document.createElement('input');
    campo.type = 'hidden';
    campo.name = proteccion.parameterName;
    campo.value = proteccion.token;
    salida.append(campo);
    salida.querySelector('button').disabled = false;
    mostrarCuenta(usuario);
    soloRevision = usuario.rol === 'REVISION';
    importarMetrados.hidden = usuario.rol !== 'FINANZAS';
    document.body.classList.toggle('solo-revision', soloRevision);
    const puedeConsultarObras = soloRevision || ['PROYECTOS', 'GERENCIA'].includes(usuario.rol);
    const puedeConsultarAlmacen = soloRevision || ['PROYECTOS', 'ALMACEN'].includes(usuario.rol);
    const puedeConsultarPersonal = soloRevision || ['PROYECTOS', 'PERSONAL'].includes(usuario.rol);
    const puedeConsultarFinanzas = soloRevision || usuario.rol === 'FINANZAS';
    const puedeConsultarMaquinaria = soloRevision || usuario.rol === 'PROYECTOS';
    const puedeConsultarReportes = usuario.rol !== 'ADMINISTRADOR';
    if (!puedeConsultarObras) {
      desactivarEnlace('#proyectos');
      desactivarEnlace('#actividades');
    }
    if (!puedeConsultarFinanzas) desactivarEnlace('#finanzas');
    if (!puedeConsultarAlmacen) desactivarEnlace('#almacen');
    if (!puedeConsultarPersonal) desactivarEnlace('#personal');
    if (!puedeConsultarMaquinaria) desactivarEnlace('#maquinaria');
    if (!puedeConsultarReportes) desactivarEnlace('#reportes');
    const usuarios = soloRevision || usuario.rol === 'ADMINISTRADOR' ? prepararUsuarios() : null;
    prepararNavegacion(usuario.rol);
    await usuarios;
    if (puedeConsultarFinanzas) {
      if (soloRevision) {
        selectorObra.disabled = true;
        formulario.querySelectorAll('input').forEach(campo => { campo.readOnly = true; });
      }
      await cargarObras();
      prepararFinanzasObra(usuario.rol);
    }
    if (puedeConsultarObras) await prepararProyectos(usuario.rol);
    if (puedeConsultarAlmacen) await prepararAlmacen(usuario.rol);
    if (puedeConsultarPersonal) await prepararPersonal(usuario.rol);
    if (puedeConsultarMaquinaria) await prepararMaquinaria(usuario.rol);
  } catch {
    document.querySelector('#sesion-activa').textContent = 'No se pudo preparar la sesión. Recarga la página.';
  }
}

function mostrarCuenta(usuario) {
  const ahora = new Date();
  const fecha = document.querySelector('#fecha-portada');
  const zona = { timeZone: 'America/Lima' };
  fecha.dateTime = new Intl.DateTimeFormat('sv-SE', zona).format(ahora);
  fecha.textContent = new Intl.DateTimeFormat('es-PE', { ...zona, dateStyle: 'long' }).format(ahora);
  document.querySelector('#nombre-cuenta').textContent = usuario.usuario;
  document.querySelector('#rol-cuenta').textContent = nombresRoles[usuario.rol];
  const partes = usuario.usuario.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const iniciales = partes.length > 1 ? partes.slice(0, 2).map(parte => Array.from(parte)[0]).join('')
    : Array.from(usuario.usuario).slice(0, 2).join('');
  document.querySelector('#avatar-cuenta').textContent = iniciales.toLocaleUpperCase('es');
  document.querySelector('#menu-cuenta').hidden = false;
}

function prepararNavegacion(rol) {
  const puedeVerResumen = ['GERENCIA', 'REVISION'].includes(rol);
  const portada = document.querySelector('.marca-portada');
  const enlaces = [portada, ...document.querySelectorAll('.menu-modulos a')];
  const secciones = document.querySelectorAll('main > section');
  const titulo = document.querySelector('#modulo-activo');
  let reportesPreparados;
  const iconos = ['building-2', 'clipboard-list', 'boxes', 'users', 'truck', 'database', 'chart-no-axes-combined', 'shield-check'];
  document.querySelectorAll('.menu-modulos li').forEach((item, indice) => {
    const icono = document.createElement('i');
    icono.dataset.lucide = iconos[indice];
    icono.className = 'icono-menu';
    icono.setAttribute('aria-hidden', 'true');
    item.append(icono);
  });
  window.lucide?.createIcons();

  function mostrarVista(moverFoco) {
    const activo = enlaces.find(enlace => enlace.hash === location.hash) || portada;
    const destino = activo.hash.slice(1);
    if (location.hash !== activo.hash) history.replaceState(null, '', activo.hash);
    titulo.hidden = activo === portada || destino === 'proyectos';
    if (!titulo.hidden) titulo.textContent = activo.firstChild.textContent.trim();

    for (const enlace of enlaces) {
      if (enlace === activo) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    }
    for (const seccion of secciones) {
      const corresponde = (seccion.dataset.vista || seccion.id) === destino;
      seccion.hidden = !corresponde || (seccion.id === 'panel-gerencia' && !puedeVerResumen);
    }
    if (destino === 'reportes' && !reportesPreparados) {
      reportesPreparados = prepararReportes().catch(error => {
        estadoReporte.textContent = error.message;
        reportesPreparados = null;
      });
    }
    if (destino === 'reportes' && puedeVerResumen) cargarResumenGerencial();
    if (moverFoco) {
      document.getElementById(destino).focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  mostrarVista(false);
  window.addEventListener('hashchange', () => mostrarVista(true));
}

function desactivarEnlace(destino) {
  const enlace = document.querySelector('.menu-modulos a[href="' + destino + '"]');
  const etiqueta = document.createElement('span');
  etiqueta.textContent = enlace.firstChild.textContent.trim();
  enlace.replaceWith(etiqueta);
}

function cargarRoles(selector, actual) {
  for (const [rol, nombre] of Object.entries(nombresRoles)) {
    if (rol !== 'ADMINISTRADOR') selector.add(new Option(nombre, rol, false, rol === actual));
  }
}

async function guardarUsuario(metodo, ruta, datos) {
  const respuesta = await api(ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', [proteccion.headerName]: proteccion.token },
    body: JSON.stringify(datos),
  });
  if (!respuesta.ok) {
    const error = await respuesta.json();
    throw new Error(error.mensaje || 'No se pudo guardar la cuenta.');
  }
}

async function listarUsuarios() {
  const respuesta = await api('/api/usuarios');
  if (!respuesta.ok) throw new Error('No se pudo cargar la lista de usuarios.');
  const lista = document.querySelector('#cuentas');
  const estadoUsuarios = document.querySelector('#estado-usuarios');
  const fragmento = document.createDocumentFragment();
  for (const cuenta of await respuesta.json()) {
    const fila = document.createElement('form');
    fila.className = 'barra fila-cuenta';
    const nombre = document.createElement('strong');
    nombre.textContent = cuenta.usuario;
    fila.append(nombre);
    if (soloRevision) {
      fila.append(nombresRoles[cuenta.rol] + ' · ' + (cuenta.activa ? 'Activa' : 'Inactiva'));
    } else if (cuenta.rol !== 'ADMINISTRADOR') {
      const rol = document.createElement('select');
      rol.setAttribute('aria-label', 'Rol de ' + cuenta.usuario);
      cargarRoles(rol, cuenta.rol);
      const activa = document.createElement('input');
      activa.type = 'checkbox';
      activa.checked = cuenta.activa;
      const etiquetaActiva = document.createElement('label');
      etiquetaActiva.append(activa, 'Activa');
      const guardarCuenta = document.createElement('button');
      guardarCuenta.className = 'secundario';
      guardarCuenta.textContent = 'Guardar';
      fila.append(rol, etiquetaActiva, guardarCuenta);
      fila.addEventListener('submit', async evento => {
        evento.preventDefault();
        guardarCuenta.disabled = true;
        try {
          await guardarUsuario('PUT', '/api/usuarios/' + encodeURIComponent(cuenta.usuario),
            { rol: rol.value, activa: activa.checked });
          estadoUsuarios.textContent = 'Cuenta actualizada.';
        } catch (error) {
          estadoUsuarios.textContent = error.message;
        } finally {
          guardarCuenta.disabled = false;
        }
      });
    } else {
      fila.append('Administración');
    }
    fragmento.append(fila);
  }
  lista.replaceChildren(fragmento);
}

async function prepararUsuarios() {
  const enlace = document.createElement('a');
  enlace.href = '#usuarios';
  enlace.textContent = 'Usuarios y roles';
  document.querySelector('#menu-usuarios').replaceChildren(enlace);
  const alta = document.querySelector('#alta-usuario');
  alta.hidden = soloRevision;
  const estadoUsuarios = document.querySelector('#estado-usuarios');
  cargarRoles(alta.elements.rol);
  alta.addEventListener('submit', async evento => {
    evento.preventDefault();
    const boton = evento.submitter;
    boton.disabled = true;
    try {
      await guardarUsuario('POST', '/api/usuarios', Object.fromEntries(new FormData(alta)));
      alta.reset();
      await listarUsuarios();
      estadoUsuarios.textContent = 'Cuenta creada.';
    } catch (error) {
      estadoUsuarios.textContent = error.message;
    } finally {
      boton.disabled = false;
    }
  });
  await listarUsuarios();
}

agregarPartida();
prepararSesion();
