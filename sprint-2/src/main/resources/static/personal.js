const nodoPersonal = id => document.getElementById(id);
const fichaPersonal = nodoPersonal('ficha-trabajador');
const formularioAsignacion = nodoPersonal('asignar-personal');
const dialogoPersonal = nodoPersonal('dialogo-personal');
const confirmacionPersonal = nodoPersonal('confirmar-personal');
const catalogoPersonal = nodoPersonal('catalogo-personal');
const mensajePersonal = nodoPersonal('estado-personal');
const fechaPersonal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' });
const hoyPersonal = () => fechaPersonal.format(new Date());
const monedaPersonal = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
let fichasPersonal = [];
let asignacionesPersonal = [];
let opcionesPersonal = [];
let puedeEditarPersonal = false;
let puedeAsignarPersonal = false;
let paginaPersonal = 1;
let fichaEnEdicion;
let reasignacionPersonal;
let confirmarOperacionPersonal;

const codigoPersonal = id => 'TRA-' + String(id).padStart(3, '0');
const nombrePersonal = p => p ? p.nombres + ' ' + p.apellidos : '—';
const trabajadorPersonal = id => fichasPersonal.find(p => p.id === id);
const vigentePersonal = (a, fecha) => (a.inicio ? a.inicio <= fecha : a.legadaVigente)
  && (!a.finEstimado || a.finEstimado >= fecha) && (!a.cierre || a.cierre > fecha);
const actualPersonal = (id, fecha = hoyPersonal()) => asignacionesPersonal.find(a => a.trabajadorId === id && vigentePersonal(a, fecha));
const estadoPersonalFicha = (p, a) => p.activo ? a ? 'Asignado' : 'Disponible' : 'Inactivo';

function opcionesDirectorio(id, valores) {
  const campo = nodoPersonal(id);
  const anterior = campo.value;
  campo.options.length = 1;
  for (const valor of [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))) {
    campo.add(new Option(valor, valor));
  }
  campo.value = [...campo.options].some(o => o.value === anterior) ? anterior : '';
}

async function prepararPersonal(rol) {
  puedeEditarPersonal = rol === 'PERSONAL';
  puedeAsignarPersonal = puedeEditarPersonal || rol === 'PROYECTOS';
  document.querySelectorAll('#personal [data-ficha-personal]').forEach(n => { n.hidden = !puedeEditarPersonal; });
  nodoPersonal('panel-asignar-personal').hidden = !puedeAsignarPersonal;
  nodoPersonal('nueva-asignacion-personal').hidden = !puedeAsignarPersonal;
  const obras = await datosApi('/api/proyectos');
  for (const campo of [formularioAsignacion.elements.proyectoId, nodoPersonal('filtro-obra-personal'),
    nodoPersonal('obra-asistencia-personal'), nodoPersonal('resumen-obra-personal')]) {
    opcionesCatalogo(campo, obras, o => o.nombre);
  }
  formularioAsignacion.elements.inicio.value = hoyPersonal();
  fichaPersonal.elements.ingreso.max = hoyPersonal();
  nodoPersonal('fecha-asistencia-personal').value = hoyPersonal();
  nodoPersonal('fecha-asistencia-personal').max = hoyPersonal();
  await recargarPersonal();
}

async function recargarPersonal() {
  [fichasPersonal, asignacionesPersonal, opcionesPersonal] = await Promise.all([
    datosApi('/api/personal'), datosApi('/api/personal/asignaciones'),
    puedeEditarPersonal ? datosApi('/api/personal/catalogo') : []
  ]);
  opcionesCatalogo(formularioAsignacion.elements.trabajadorId, fichasPersonal.filter(p => p.activo), nombrePersonal);
  opcionesCatalogo(nodoPersonal('filtro-historial-personal'), fichasPersonal, nombrePersonal);
  opcionesDirectorio('filtro-cargo-personal', fichasPersonal.map(p => p.cargo));
  opcionesDirectorio('filtro-especialidad-personal', fichasPersonal.map(p => p.especialidad));
  for (const [id, tipo] of [['cargos-personal', 'CARGO'], ['especialidades-personal', 'ESPECIALIDAD']]) {
    nodoPersonal(id).replaceChildren(...opcionesPersonal.filter(o => o.tipo === tipo && o.activa).map(o => new Option(o.nombre)));
  }
  mostrarDirectorioPersonal();
  mostrarAsignacionesPersonal();
  mostrarHistoriaPersonal();
  mostrarObraPersonal();
  if (puedeEditarPersonal && !nodoPersonal('personal-asistencia').hidden) await mostrarAsistenciaPersonal();
}

function tablaPersonal(id, titulos, filas, vacio = 'Sin registros para mostrar.') {
  const destino = nodoPersonal(id);
  destino.replaceChildren();
  if (!filas.length) { destino.textContent = vacio; return; }
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of titulos) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = titulo;
    cabecera.append(th);
  }
  const cuerpo = tabla.createTBody();
  for (const datos of filas) {
    const fila = cuerpo.insertRow();
    for (const dato of datos) {
      const celda = fila.insertCell();
      if (dato instanceof Node) celda.append(dato);
      else celda.textContent = dato ?? '—';
    }
  }
  destino.append(tabla);
  window.lucide?.createIcons();
}

function etiquetaPersonal(estado) {
  const n = document.createElement('span');
  n.className = 'estado-proyecto estado-personal-' + estado.toLowerCase();
  n.textContent = estado;
  return n;
}

function accionesTrabajadorPersonal(p, asignacion) {
  const grupo = document.createElement('div');
  grupo.className = 'acciones-proyecto';
  const accion = (icono, texto, ejecutar) => grupo.append(accionProyecto(icono, texto, {nombre: nombrePersonal(p)}, ejecutar));
  accion('eye', 'Ver', () => verFichaPersonal(p));
  if (puedeEditarPersonal) accion('pencil', 'Editar', () => editarFichaPersonal(p));
  if (puedeAsignarPersonal && p.activo) accion('link', asignacion ? 'Reasignar a' : 'Asignar a', () => abrirAsignacionPersonal(p, asignacion));
  accion('history', 'Historial de', () => {
    nodoPersonal('filtro-historial-personal').value = p.id;
    mostrarHistoriaPersonal();
    vistaPersonal('historial');
  });
  if (puedeEditarPersonal && p.activo) accion('user-round-x', 'Desactivar a', () =>
    pedirConfirmacionPersonal('Desactivar a ' + nombrePersonal(p), motivo => guardarFichaPersonal({ ...p, activo: false, motivo }, p.id)));
  return grupo;
}

function mostrarDirectorioPersonal() {
  const fecha = hoyPersonal();
  const actuales = new Map(asignacionesPersonal.filter(a => vigentePersonal(a, fecha)).map(a => [a.trabajadorId, a]));
  const filas = fichasPersonal.map(p => {
    const a = p.activo ? actuales.get(p.id) : null;
    return { p, a, estado: estadoPersonalFicha(p, a) };
  });
  nodoPersonal('personal-total').textContent = filas.length;
  for (const [id, estado] of [['asignados', 'Asignado'], ['disponibles', 'Disponible'], ['inactivos', 'Inactivo']]) {
    nodoPersonal('personal-' + id).textContent = filas.filter(item => item.estado === estado).length;
  }
  const texto = nodoPersonal('buscar-personal').value.trim().toLocaleLowerCase('es');
  const cargo = nodoPersonal('filtro-cargo-personal').value;
  const especialidad = nodoPersonal('filtro-especialidad-personal').value;
  const obra = nodoPersonal('filtro-obra-personal').value;
  const estado = nodoPersonal('filtro-estado-personal').value;
  const filtradas = filas.filter(({p,a,estado: situacion}) => (!cargo || p.cargo === cargo)
    && (!especialidad || p.especialidad === especialidad) && (!obra || String(a?.proyectoId) === obra)
    && (!estado || situacion === estado) && [nombrePersonal(p), codigoPersonal(p.id), p.dni || '']
      .some(v => v.toLocaleLowerCase('es').includes(texto)));
  const limite = 6;
  const paginas = Math.max(1, Math.ceil(filtradas.length / limite));
  paginaPersonal = Math.min(paginaPersonal, paginas);
  const inicio = (paginaPersonal - 1) * limite;
  const titulos = ['Código', 'Nombres y apellidos', ...(puedeEditarPersonal ? ['DNI'] : []),
    'Cargo', 'Especialidad', 'Obra asignada', 'Actividad', 'Estado', 'Acciones'];
  tablaPersonal('directorio-personal', titulos, filtradas.slice(inicio, inicio + limite).map(({p,a,estado}) =>
    [codigoPersonal(p.id), nombrePersonal(p), ...(puedeEditarPersonal ? [p.dni] : []),
      p.cargo, p.especialidad, a?.obra, a?.actividad, etiquetaPersonal(estado), accionesTrabajadorPersonal(p,a)]), 'No hay trabajadores que coincidan.');
  nodoPersonal('contador-personal').textContent = filtradas.length
    ? 'Mostrando ' + (inicio + 1) + '–' + Math.min(inicio + limite, filtradas.length) + ' de ' + filtradas.length : 'Sin resultados';
  nodoPersonal('pagina-personal').textContent = paginaPersonal + ' / ' + paginas;
  nodoPersonal('anterior-personal').disabled = paginaPersonal === 1;
  nodoPersonal('siguiente-personal').disabled = paginaPersonal === paginas;
}

function mostrarAsignacionesPersonal() {
  const hoy = hoyPersonal();
  tablaPersonal('asignaciones-personal', ['Trabajador','Cargo','Obra','Actividad','Inicio','Fin estimado','Estado',
    ...(puedeAsignarPersonal ? ['Acciones'] : [])], asignacionesPersonal.filter(a =>
    trabajadorPersonal(a.trabajadorId)?.activo && (vigentePersonal(a, hoy) || a.inicio > hoy && (!a.cierre || a.cierre > a.inicio)))
    .map(a => {
      const p = trabajadorPersonal(a.trabajadorId);
      const grupo = document.createElement('div');
      grupo.className = 'acciones-proyecto';
      if (puedeAsignarPersonal) {
        if (vigentePersonal(a, hoy)) grupo.append(accionProyecto('link', 'Reasignar a', {nombre:nombrePersonal(p)}, () => abrirAsignacionPersonal(p,a)));
        grupo.append(accionProyecto('circle-x', 'Finalizar asignación de', {nombre:nombrePersonal(p)}, () =>
          pedirConfirmacionPersonal('Finalizar asignación de ' + nombrePersonal(p), async motivo => {
            await datosApi('/api/personal/asignaciones/' + a.id + '/finalizacion', 'POST', {motivo});
            await recargarPersonal();
          })));
      }
      return [nombrePersonal(p), p.cargo, a.obra, a.actividad, a.inicio, a.finEstimado,
        etiquetaPersonal(vigentePersonal(a,hoy) ? 'Asignado' : 'Programado'), ...(puedeAsignarPersonal ? [grupo] : [])];
    }));
}

function mostrarHistoriaPersonal() {
  const filtro = nodoPersonal('filtro-historial-personal').value;
  tablaPersonal('historial-personal', ['Trabajador','Obra','Actividad','Función','Inicio','Fin estimado','Cierre','Motivo','Observaciones'],
    asignacionesPersonal.filter(a => !filtro || String(a.trabajadorId) === filtro).map(a => [
      nombrePersonal(trabajadorPersonal(a.trabajadorId)), a.obra, a.actividad, a.funcion, a.inicio, a.finEstimado, a.cierre, a.motivo, a.observaciones
    ]));
}

async function mostrarObraPersonal() {
  const selector = nodoPersonal('resumen-obra-personal');
  const obra = selector.value;
  const fecha = hoyPersonal();
  const asignados = asignacionesPersonal.filter(a => String(a.proyectoId) === obra && vigentePersonal(a, fecha) && trabajadorPersonal(a.trabajadorId)?.activo);
  const tecnicos = asignados.filter(a => /ingenier|supervisor/i.test(trabajadorPersonal(a.trabajadorId).cargo)).length;
  const operativos = asignados.filter(a => /maestro|capataz|operari|operador|oficial|peón|peon/i.test(trabajadorPersonal(a.trabajadorId).cargo)).length;
  nodoPersonal('totales-obra-personal').textContent = obra
    ? asignados.length + ' asignados · ' + tecnicos + ' ingenieros y supervisores · ' + operativos + ' operativos' : 'Selecciona una obra.';
  for (const [id, agrupador] of [['cargos', a => trabajadorPersonal(a.trabajadorId).cargo],
    ['especialidades', a => trabajadorPersonal(a.trabajadorId).especialidad || 'Sin especialidad'],
    ['actividades', a => a.actividad || 'Obra completa']]) {
    const grupos = new Map();
    for (const a of asignados) { const clave = agrupador(a); grupos.set(clave, (grupos.get(clave) || 0) + 1); }
    tablaPersonal(id + '-obra-personal', ['Grupo','Trabajadores'], [...grupos]);
  }
  const costo = nodoPersonal('costos-obra-personal');
  costo.textContent = '';
  if (!puedeEditarPersonal || !obra) return;
  try {
    const datos = await datosApi('/api/personal/costos/' + obra);
    if (selector.value === obra) costo.textContent = 'Costo de mano de obra: ' + monedaPersonal.format(datos.total) +
      ' · ' + datos.jornadasPresentes + ' jornadas presentes · ' + datos.pendientes + ' sin tarifa registrada';
  } catch (error) { if (selector.value === obra) costo.textContent = error.message; }
}

async function mostrarAsistenciaPersonal() {
  const destino = nodoPersonal('lista-asistencia-personal');
  const obra = nodoPersonal('obra-asistencia-personal');
  const jornada = nodoPersonal('fecha-asistencia-personal');
  const proyectoId = Number(obra.value);
  const fecha = jornada.value;
  destino.textContent = 'Selecciona una obra y una fecha.';
  if (!proyectoId || !fecha) return;
  try {
    const registros = await datosApi('/api/personal/asistencia?' + new URLSearchParams({obra:proyectoId,fecha}));
    if (Number(obra.value) !== proyectoId || jornada.value !== fecha) return;
    const candidatos = new Set(registros.map(r => r.trabajadorId));
    for (const a of asignacionesPersonal.filter(a => a.proyectoId === proyectoId && vigentePersonal(a, fecha))) {
      const p = trabajadorPersonal(a.trabajadorId);
      if (p && (!p.ingreso || p.ingreso <= fecha) && (a.inicio || p.activo || a.cierre)) candidatos.add(p.id);
    }
    destino.replaceChildren();
    for (const id of candidatos) {
      const p = trabajadorPersonal(id);
      const registro = registros.find(r => r.trabajadorId === id);
      const fila = document.createElement('section');
      fila.className = 'jornada-personal';
      const nombre = document.createElement('strong');
      nombre.textContent = nombrePersonal(p);
      fila.append(nombre);
      if (registro) {
        const dato = document.createElement('p');
        dato.textContent = registro.estado + ' · ' + registro.horas + ' h' + (registro.observaciones ? ' · ' + registro.observaciones : '');
        fila.append(dato);
      } else {
        const formulario = document.createElement('form');
        formulario.className = 'campos-personal';
        formulario.innerHTML = '<label>Estado<select name="estado"><option>PRESENTE</option><option>AUSENTE</option><option>PERMISO</option><option>DESCANSO</option></select></label>' +
          '<label>Horas<input type="number" name="horas" min="0.01" max="24" step="0.01" value="8" required></label>' +
          '<label>Observaciones<input name="observaciones" maxlength="1000"></label><button type="submit">Registrar asistencia</button>';
        formulario.elements.estado.addEventListener('change', () => {
          formulario.elements.horas.disabled = formulario.elements.estado.value !== 'PRESENTE';
        });
        formulario.addEventListener('submit', e => guardarRecurso(e, mensajePersonal, async () => {
          const { estado, horas, observaciones } = Object.fromEntries(new FormData(formulario));
          await datosApi('/api/personal/asistencia','POST',{ trabajadorId:id, proyectoId, fecha, estado, horas:Number(horas || 0), observaciones });
          await mostrarAsistenciaPersonal();
          mostrarObraPersonal();
        }, 'Asistencia registrada.'));
        fila.append(formulario);
      }
      destino.append(fila);
    }
    if (!candidatos.size) destino.textContent = 'Sin trabajadores asignados para esta jornada.';
  } catch (error) {
    if (Number(obra.value) === proyectoId && jornada.value === fecha) destino.textContent = error.message;
  }
}

function abrirDialogoPersonal(titulo) {
  nodoPersonal('titulo-dialogo-personal').textContent = titulo;
  nodoPersonal('detalle-personal').replaceChildren();
  nodoPersonal('mensaje-dialogo-personal').textContent = '';
  confirmacionPersonal.hidden = true;
  catalogoPersonal.hidden = true;
  nodoPersonal('opciones-catalogo-personal').hidden = true;
  if (!dialogoPersonal.open) dialogoPersonal.showModal();
}

function verFichaPersonal(p) {
  abrirDialogoPersonal(nombrePersonal(p));
  const a = p.activo ? actualPersonal(p.id) : null;
  const campos = [['Código',codigoPersonal(p.id)],['Cargo',p.cargo],['Especialidad',p.especialidad],
    ['Estado laboral',p.activo ? 'Activo' : 'Inactivo'],['Estado de asignación',estadoPersonalFicha(p,a)],['Obra',a?.obra],['Actividad',a?.actividad]];
  if (puedeEditarPersonal) campos.push(['DNI',p.dni],['Celular',p.celular],['Fecha de ingreso',p.ingreso],
    ['Modalidad',p.modalidad],['Tarifa',p.tarifa == null ? null : monedaPersonal.format(p.tarifa)]);
  for (const [etiqueta, dato] of campos) {
    const grupo = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = etiqueta;
    dd.textContent = dato ?? '—';
    grupo.append(dt,dd);
    nodoPersonal('detalle-personal').append(grupo);
  }
}

function pedirConfirmacionPersonal(titulo, operacion) {
  abrirDialogoPersonal(titulo);
  confirmarOperacionPersonal = operacion;
  confirmacionPersonal.reset();
  confirmacionPersonal.hidden = false;
  confirmacionPersonal.elements.motivo.focus();
}

function editarFichaPersonal(p) {
  fichaEnEdicion = p;
  fichaPersonal.reset();
  if (p) for (const campo of ['nombres','apellidos','dni','cargo','activo','especialidad','celular','ingreso','modalidad','tarifa']) {
    fichaPersonal.elements[campo].value = p[campo] ?? '';
  }
  nodoPersonal('titulo-ficha-personal').textContent = p ? 'Editar ' + codigoPersonal(p.id) : 'Registrar nuevo trabajador';
  nodoPersonal('cancelar-edicion-personal').hidden = !p;
  if (p) fichaPersonal.elements.nombres.focus();
}

async function guardarFichaPersonal(datos,id) {
  await datosApi('/api/personal' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', datos);
  editarFichaPersonal();
  await recargarPersonal();
  mensajePersonal.textContent = datos.activo ? 'Ficha guardada.' : 'Ficha inactiva guardada.';
}

async function actualizarActividadesPersonal() {
  const { proyectoId, actividadId } = formularioAsignacion.elements;
  const obra = proyectoId.value;
  opcionesCatalogo(actividadId, [], a => a.nombre, '');
  if (!obra) return;
  try {
    const actividades = await datosApi('/api/proyectos/' + obra + '/actividades');
    if (proyectoId.value === obra) opcionesCatalogo(actividadId, actividades, a => a.nombre, '');
  } catch (error) { if (proyectoId.value === obra) mensajePersonal.textContent = error.message; }
}

function abrirAsignacionPersonal(p, anterior) {
  reasignacionPersonal = anterior;
  formularioAsignacion.reset();
  formularioAsignacion.elements.actividadId.options.length = 1;
  formularioAsignacion.elements.inicio.value = hoyPersonal();
  formularioAsignacion.elements.trabajadorId.value = p?.id || '';
  formularioAsignacion.elements.trabajadorId.disabled = Boolean(anterior);
  formularioAsignacion.elements.motivo.required = Boolean(anterior);
  nodoPersonal('motivo-reasignacion-personal').hidden = !anterior;
  nodoPersonal('cancelar-asignacion-personal').hidden = !anterior;
  nodoPersonal('titulo-asignar-personal').textContent = anterior ? 'Reasignar a ' + nombrePersonal(p) : 'Asignar trabajador a obra';
  vistaPersonal('trabajadores');
  if (p) formularioAsignacion.elements.proyectoId.focus();
}

function vistaPersonal(vista) {
  for (const boton of document.querySelectorAll('[data-personal-vista]')) {
    const activa = boton.dataset.personalVista === vista;
    boton.setAttribute('aria-pressed', activa);
    nodoPersonal('personal-' + boton.dataset.personalVista).hidden = !activa;
  }
  if (vista === 'asistencia') mostrarAsistenciaPersonal();
}

function mostrarCatalogoPersonal() {
  tablaPersonal('opciones-catalogo-personal', ['Catálogo','Nombre','Estado','Acción'], opcionesPersonal.map(o => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'secundario';
    boton.textContent = 'Editar';
    boton.addEventListener('click', () => {
      catalogoPersonal.elements.tipo.value = o.tipo;
      catalogoPersonal.elements.nombre.value = o.nombre;
      catalogoPersonal.elements.activa.value = String(o.activa);
      catalogoPersonal.elements.nombre.focus();
    });
    return [o.tipo === 'CARGO' ? 'Cargo' : 'Especialidad',o.nombre,o.activa ? 'Activo' : 'Inactivo',boton];
  }));
}

document.querySelectorAll('[data-personal-vista]').forEach(b => b.addEventListener('click', () => vistaPersonal(b.dataset.personalVista)));
for (const id of ['buscar-personal','filtro-cargo-personal','filtro-especialidad-personal','filtro-obra-personal','filtro-estado-personal']) {
  nodoPersonal(id).addEventListener(id === 'buscar-personal' ? 'input' : 'change', () => { paginaPersonal = 1; mostrarDirectorioPersonal(); });
}
for (const [id, cambio] of [['anterior-personal',-1],['siguiente-personal',1]]) {
  nodoPersonal(id).addEventListener('click', () => { paginaPersonal += cambio; mostrarDirectorioPersonal(); });
}
nodoPersonal('filtro-historial-personal').addEventListener('change', mostrarHistoriaPersonal);
nodoPersonal('resumen-obra-personal').addEventListener('change', mostrarObraPersonal);
nodoPersonal('obra-asistencia-personal').addEventListener('change', mostrarAsistenciaPersonal);
nodoPersonal('fecha-asistencia-personal').addEventListener('change', mostrarAsistenciaPersonal);
nodoPersonal('cancelar-edicion-personal').addEventListener('click', () => editarFichaPersonal());
for (const id of ['nueva-asignacion-personal','cancelar-asignacion-personal']) {
  nodoPersonal(id).addEventListener('click', () => { abrirAsignacionPersonal(); formularioAsignacion.elements.trabajadorId.focus(); });
}
formularioAsignacion.elements.proyectoId.addEventListener('change', actualizarActividadesPersonal);
formularioAsignacion.addEventListener('submit', e => guardarRecurso(e, mensajePersonal, async () => {
  const datos = Object.fromEntries(new FormData(formularioAsignacion));
  await datosApi('/api/personal/asignaciones','POST',{...datos,
    trabajadorId: Number(formularioAsignacion.elements.trabajadorId.value), proyectoId:Number(datos.proyectoId),
    actividadId:Number(datos.actividadId) || null, finEstimado:datos.finEstimado || null, reemplaza:reasignacionPersonal?.id
  });
  abrirAsignacionPersonal();
  await recargarPersonal();
}, 'Asignación guardada.'));

fichaPersonal.addEventListener('submit', async e => {
  e.preventDefault();
  const id = fichaEnEdicion?.id;
  const datos = Object.fromEntries(new FormData(fichaPersonal));
  datos.activo = datos.activo === 'true';
  datos.ingreso ||= null;
  datos.modalidad ||= null;
  datos.tarifa = datos.tarifa ? Number(datos.tarifa) : null;
  if (fichaEnEdicion?.activo && !datos.activo) {
    pedirConfirmacionPersonal('Desactivar a ' + nombrePersonal(fichaEnEdicion), motivo => guardarFichaPersonal({...datos,motivo},id));
    return;
  }
  await guardarRecurso(e, mensajePersonal, () => guardarFichaPersonal(datos,id), 'Ficha guardada.');
});

confirmacionPersonal.addEventListener('submit', e => guardarRecurso(e, nodoPersonal('mensaje-dialogo-personal'), async () => {
  await confirmarOperacionPersonal(confirmacionPersonal.elements.motivo.value);
  dialogoPersonal.close();
  mensajePersonal.textContent = 'Cambio confirmado.';
}, ''));

nodoPersonal('abrir-catalogo-personal').addEventListener('click', () => {
  abrirDialogoPersonal('Cargos y especialidades');
  catalogoPersonal.reset();
  catalogoPersonal.hidden = false;
  nodoPersonal('opciones-catalogo-personal').hidden = false;
  mostrarCatalogoPersonal();
});
catalogoPersonal.addEventListener('submit', e => guardarRecurso(e, nodoPersonal('mensaje-dialogo-personal'), async () => {
  const datos = Object.fromEntries(new FormData(catalogoPersonal));
  await datosApi('/api/personal/catalogo','PUT',{...datos,activa:datos.activa === 'true'});
  await recargarPersonal();
  mostrarCatalogoPersonal();
}, 'Opción guardada.'));