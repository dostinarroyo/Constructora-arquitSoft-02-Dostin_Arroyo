const maq = id => document.getElementById(id);
const fichaMaq = maq('ficha-equipo');
const operarMaq = maq('operar-equipo');
const dialogoMaq = maq('dialogo-equipo');
const nombresEstadosMaq = { DISPONIBLE: 'Disponible', ASIGNADA: 'En operación',
  EN_MANTENIMIENTO: 'En mantenimiento', FUERA_DE_SERVICIO: 'Fuera de servicio', BAJA: 'Desactivado' };
const nombresEventosMaq = { ASIGNACION: 'Asignación', UTILIZACION: 'Utilización', PREVENTIVO: 'Preventivo',
  CORRECTIVO: 'Correctivo', MANTENIMIENTO: 'Mantenimiento sin tipo', BAJA: 'Desactivación' };
const titulosOperacionMaq = { ASIGNAR: 'Asignar a obra', FINALIZAR_ASIGNACION: 'Finalizar asignación',
  UTILIZAR: 'Registrar utilización', MANTENIMIENTO: 'Registrar mantenimiento', FINALIZAR_MANTENIMIENTO: 'Finalizar mantenimiento',
  DESACTIVAR: 'Desactivar equipo' };
const filtrosMaq = ['buscar-equipo', 'estado-equipo', 'tipo-equipo', 'propiedad-equipo', 'obra-equipo'];
const fechaMaq = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima' });
const jornadaMaq = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'America/Lima' });
const dineroMaq = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
let inventarioMaq = [];
let eventosMaq = [];
let obrasMaq = [];
let paginaMaq = 1;
let puedeEditarMaq = false;
let equipoMaq;
let accionMaq;

const codigoMaq = id => 'MAQ-' + String(id).padStart(3, '0');
const estadoMaq = e => e.desactivado ? 'BAJA' : e.estado;
const propiedadMaq = e => ({ PROPIA: 'Propia', ALQUILADA: 'Alquilada' })[e.ficha?.propiedad];
const capacidadMaq = e => e.ficha?.capacidad == null ? null : e.ficha.capacidad + ' ' + e.ficha.unidad;

async function prepararMaquinaria(rol) {
  puedeEditarMaq = rol === 'PROYECTOS';
  maq('nuevo-equipo').hidden = !puedeEditarMaq;
  obrasMaq = await datosApi('/api/proyectos');
  for (const selector of [maq('obra-equipo'), fichaMaq.elements.proyectoId, operarMaq.elements.proyectoId]) {
    opcionesCatalogo(selector, obrasMaq, obra => codigoProyecto(obra.id) + ' · ' + obra.nombre);
  }
  await recargarMaquinaria();
}

async function recargarMaquinaria() {
  [inventarioMaq, eventosMaq] = await Promise.all([datosApi('/api/equipos'), datosApi('/api/equipos/historial')]);
  const tipos = [...new Set(inventarioMaq.map(e => e.ficha?.tipo).filter(Boolean))].sort((a,b) => a.localeCompare(b,'es'));
  opcionesCatalogo(maq('tipo-equipo'), tipos.map(tipo => ({id:tipo})), t => t.id);
  opcionesCatalogo(maq('equipo-historial'), inventarioMaq, e => codigoMaq(e.id) + ' · ' + e.nombre);
  mostrarInventarioMaq();
  mostrarEventosMaq();
}

function tablaMaq(id, titulos, datos, vacio = 'Sin registros para mostrar.') {
  const destino = maq(id);
  destino.replaceChildren();
  if (!datos.length) {
    const texto = document.createElement('p');
    texto.className = 'maquinaria-vacio';
    texto.textContent = vacio;
    destino.append(texto);
    return;
  }
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of titulos) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = titulo;
    cabecera.append(th);
  }
  const cuerpo = tabla.createTBody();
  for (const datosFila of datos) {
    const fila = cuerpo.insertRow();
    for (const dato of datosFila) {
      const celda = fila.insertCell();
      if (dato instanceof Node) celda.append(dato);
      else celda.textContent = dato ?? '—';
    }
  }
  destino.append(tabla);
}

function iconoMaq(nombre) {
  const icono = document.createElement('i');
  icono.dataset.lucide = nombre;
  icono.setAttribute('aria-hidden', 'true');
  return icono;
}

function etiquetaMaq(texto, estilo, icono) {
  const n = document.createElement('span');
  n.className = 'maq-etiqueta maq-' + estilo.toLowerCase();
  if (icono) n.append(iconoMaq(icono));
  n.append(texto);
  return n;
}

function obraMaq(e) {
  if (!e.proyectoId) return 'Sin asignar';
  const obra = obrasMaq.find(o => o.id === e.proyectoId);
  const nombre = obra?.nombre || eventosMaq.find(ev => ev.proyectoId === e.proyectoId && ev.obra)?.obra;
  return codigoProyecto(e.proyectoId) + (nombre ? ' · ' + nombre : '');
}

function accionesMaq(e, operaciones, incluirDetalle = false) {
  const grupo = document.createElement('div');
  grupo.className = 'acciones-proyecto';
  if (incluirDetalle) grupo.append(accionProyecto('eye','Ver',e,() => abrirFichaMaq(e,true)));
  if (!puedeEditarMaq || !e || e.desactivado) return grupo;
  for (const [icono, texto, operacion] of operaciones) {
    grupo.append(accionProyecto(icono, texto, e, () => operacion === 'EDITAR' ? abrirFichaMaq(e) : abrirOperacionMaq(e,operacion)));
  }
  return grupo;
}

function accionesInventarioMaq(e) {
  const operaciones = [['pencil','Editar','EDITAR']];
  if (e.estado === 'DISPONIBLE') operaciones.push(['calendar-plus','Asignar a obra','ASIGNAR']);
  if (e.estado === 'ASIGNADA') operaciones.push(['clock','Registrar utilización','UTILIZAR'],
    ['calendar-check','Finalizar asignación','FINALIZAR_ASIGNACION']);
  else if (e.estado === 'EN_MANTENIMIENTO') operaciones.push(['wrench','Finalizar mantenimiento','FINALIZAR_MANTENIMIENTO']);
  else operaciones.push(['wrench','Registrar mantenimiento','MANTENIMIENTO'],['archive','Desactivar','DESACTIVAR']);
  return accionesMaq(e, operaciones, true);
}

function mostrarInventarioMaq() {
  const activos = inventarioMaq.filter(e => !e.desactivado);
  maq('maq-total').textContent = activos.length;
  for (const [id,estado] of [['disponibles','DISPONIBLE'],['operacion','ASIGNADA'],['mantenimiento','EN_MANTENIMIENTO']]) {
    maq('maq-' + id).textContent = activos.filter(e => e.estado === estado).length;
  }
  const [texto,estado,tipo,propiedad,obra] = filtrosMaq.map(id => maq(id).value);
  const busca = texto.trim().toLocaleLowerCase('es');
  const filas = inventarioMaq.filter(e => (estado ? estadoMaq(e) === estado : !e.desactivado)
    && (!tipo || e.ficha?.tipo === tipo) && (!propiedad || e.ficha?.propiedad === propiedad)
    && (!obra || String(e.proyectoId) === obra) && [codigoMaq(e.id), e.nombre, e.ficha?.marca || '']
      .some(valor => valor.toLocaleLowerCase('es').includes(busca)));
  const limite = 5;
  const paginas = Math.max(1, Math.ceil(filas.length / limite));
  paginaMaq = Math.min(paginaMaq,paginas);
  const inicio = (paginaMaq - 1) * limite;
  const iconos = { DISPONIBLE:'circle-check', ASIGNADA:'play', EN_MANTENIMIENTO:'wrench', FUERA_DE_SERVICIO:'circle-x', BAJA:'archive' };
  tablaMaq('directorio-equipos',['Código','Maquinaria','Tipo','Marca / Modelo','Capacidad','Propiedad','Obra asignada','Estado','Acciones'],
    filas.slice(inicio,inicio+limite).map(e => {
      const nombre = document.createElement('span');
      nombre.className = 'maq-nombre';
      nombre.append(iconoMaq(/volquete|camión/i.test(e.nombre) ? 'truck' : 'tractor'),e.nombre);
      const situacion = estadoMaq(e);
      return [codigoMaq(e.id),nombre,e.ficha?.tipo ? etiquetaMaq(e.ficha.tipo,'tipo') : null,
        [e.ficha?.marca,e.ficha?.modelo].filter(Boolean).join(' / ') || null,capacidadMaq(e),
        e.ficha?.propiedad ? etiquetaMaq(propiedadMaq(e),e.ficha.propiedad,e.ficha.propiedad === 'PROPIA' ? 'house' : 'handshake') : null,
        obraMaq(e),etiquetaMaq(nombresEstadosMaq[situacion],situacion,iconos[situacion]),accionesInventarioMaq(e)];
    }), 'Ningún equipo coincide con los filtros.');
  maq('contador-equipos').textContent = filas.length
    ? 'Mostrando ' + (inicio+1) + '–' + Math.min(inicio+limite,filas.length) + ' de ' + filas.length + ' equipos' : 'Sin resultados';
  maq('pagina-equipos').textContent = paginaMaq + ' / ' + paginas;
  maq('equipos-anterior').disabled = paginaMaq === 1;
  maq('equipos-siguiente').disabled = paginaMaq === paginas;
  window.lucide?.createIcons();
}

function mostrarEventosMaq() {
  const formato = fecha => fecha ? fechaMaq.format(new Date(fecha)) : '—';
  const comunes = ['Equipo','Obra','Inicio','Responsable'];
  const asignaciones = eventosMaq.filter(e => e.tipo === 'ASIGNACION' && !e.cierre);
  tablaMaq('tabla-una-asignaciones', [...comunes, ...(puedeEditarMaq ? ['Acciones'] : [])], asignaciones.map(e => [
    e.equipo,e.obra,formato(e.apertura),e.usuario,...(puedeEditarMaq ? [accionesMaq(inventarioMaq.find(eq => eq.id === e.equipoId),
      [['clock','Registrar utilización','UTILIZAR'],['calendar-check','Finalizar asignación','FINALIZAR_ASIGNACION']])] : [])]));
  const usos = eventosMaq.filter(e => e.tipo === 'UTILIZACION');
  tablaMaq('tabla-una-utilizacion',['Equipo','Obra','Jornada','Horas','Costo','Observaciones','Responsable'],
    usos.map(e => [e.equipo,e.obra,e.fecha,e.horas,dineroMaq.format(e.costo),e.nota,e.usuario]));
  const mantenimientos = eventosMaq.filter(e => ['PREVENTIVO','CORRECTIVO','MANTENIMIENTO'].includes(e.tipo));
  tablaMaq('tabla-una-mantenimientos',['Equipo','Tipo','Inicio','Fin','Descripción','Motivo de cierre',
    ...(puedeEditarMaq ? ['Acciones'] : [])], mantenimientos.map(e => [
    e.equipo,nombresEventosMaq[e.tipo],formato(e.apertura),formato(e.cierre),e.nota,e.motivoCierre,
    ...(puedeEditarMaq ? [e.cierre ? null : accionesMaq(inventarioMaq.find(eq => eq.id === e.equipoId),
      [['wrench','Finalizar mantenimiento','FINALIZAR_MANTENIMIENTO']])] : [])]));
  const filtro = maq('equipo-historial').value;
  tablaMaq('tabla-una-historial',['Equipo','Evento','Obra','Registro','Cierre','Detalle','Responsable','Motivo de cierre','Usuario de cierre'],
    eventosMaq.filter(e => !filtro || String(e.equipoId) === filtro).map(e => [e.equipo,nombresEventosMaq[e.tipo],e.obra,
      formato(e.apertura),formato(e.cierre),e.nota,e.usuario,e.motivoCierre,e.usuarioCierre]));
  window.lucide?.createIcons();
}

function abrirDialogoMaq(titulo) {
  maq('titulo-dialogo-equipo').textContent = titulo;
  maq('detalle-equipo').replaceChildren();
  maq('mensaje-dialogo-equipo').textContent = '';
  fichaMaq.hidden = operarMaq.hidden = true;
  fichaMaq.reset();
  operarMaq.reset();
  if (!dialogoMaq.open) dialogoMaq.showModal();
}

function abrirFichaMaq(eq, detalle = false) {
  equipoMaq = eq;
  abrirDialogoMaq(detalle ? eq.nombre : eq ? 'Editar ' + codigoMaq(eq.id) : 'Registrar maquinaria');
  if (detalle) {
    const f = eq.ficha;
    for (const [nombre,dato] of [['Código',codigoMaq(eq.id)],['Tipo',f?.tipo],['Marca',f?.marca],
      ['Modelo',f?.modelo],['Capacidad',capacidadMaq(eq)],['Propiedad',propiedadMaq(eq)],['Estado',nombresEstadosMaq[estadoMaq(eq)]],
      ['Obra',obraMaq(eq)],['Observaciones',f?.observaciones]]) {
      const grupo = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = nombre;
      dd.textContent = dato ?? '—';
      grupo.append(dt,dd);
      maq('detalle-equipo').append(grupo);
    }
    const historial = document.createElement('button');
    historial.type = 'button';
    historial.className = 'secundario';
    historial.textContent = 'Ver historial';
    historial.addEventListener('click', () => {
      dialogoMaq.close();
      maq('equipo-historial').value = eq.id;
      mostrarEventosMaq();
      document.querySelector('[data-maq="historial"]').click();
    });
    maq('detalle-equipo').append(historial);
    return;
  }
  fichaMaq.hidden = false;
  maq('codigo-equipo').textContent = eq ? codigoMaq(eq.id) : 'El código se asigna al guardar.';
  if (eq) for (const [campo, valor] of Object.entries({nombre:eq.nombre, estado:eq.estado, proyectoId:eq.proyectoId, ...eq.ficha})) {
    fichaMaq.elements[campo].value = valor ?? '';
  }
  fichaMaq.elements.estado.disabled = Boolean(eq && ['ASIGNADA','EN_MANTENIMIENTO'].includes(eq.estado));
  actualizarObraMaq();
  fichaMaq.elements.nombre.focus();
}

function actualizarObraMaq() {
  const {estado, proyectoId} = fichaMaq.elements;
  proyectoId.disabled = estado.value !== 'ASIGNADA' || estado.disabled;
  proyectoId.required = !proyectoId.disabled;
  if (estado.value !== 'ASIGNADA') proyectoId.value = '';
}

function abrirOperacionMaq(eq, accion) {
  equipoMaq = eq;
  accionMaq = accion;
  abrirDialogoMaq(titulosOperacionMaq[accion] + ' · ' + eq.nombre);
  operarMaq.hidden = false;
  const uso = accion === 'UTILIZAR';
  for (const [id, mostrar] of [['obra',accion === 'ASIGNAR'],['tipo',accion === 'MANTENIMIENTO'],
    ['fecha',uso],['horas',uso],['costo',uso]]) {
    const campo = maq('maq-campo-' + id);
    campo.hidden = !mostrar;
    const entrada = campo.querySelector('input,select');
    entrada.disabled = !mostrar;
    entrada.required = mostrar;
  }
  operarMaq.elements.fecha.max = jornadaMaq.format(new Date());
  operarMaq.elements.fecha.value = operarMaq.elements.fecha.max;
  operarMaq.elements.nota.required = !['ASIGNAR','UTILIZAR'].includes(accion);
  maq('maq-etiqueta-nota').textContent = accion === 'MANTENIMIENTO' ? 'Descripción del mantenimiento'
    : operarMaq.elements.nota.required ? 'Motivo' : 'Observaciones';
  maq('maq-confirmar').textContent = titulosOperacionMaq[accion];
  operarMaq.querySelector('label:not([hidden]) :is(input,select,textarea)').focus();
}

for (const b of document.querySelectorAll('[data-maq]')) b.addEventListener('click', () => {
  for (const tab of document.querySelectorAll('[data-maq]')) {
    tab.setAttribute('aria-pressed',tab === b);
    maq('maq-' + tab.dataset.maq).hidden = tab !== b;
  }
});
for (const id of filtrosMaq) maq(id).addEventListener(id === 'buscar-equipo' ? 'input' : 'change', () => {
  paginaMaq = 1;
  mostrarInventarioMaq();
});
maq('limpiar-equipos').addEventListener('click',() => {
  for (const id of filtrosMaq) maq(id).value = '';
  paginaMaq = 1;
  mostrarInventarioMaq();
});
for (const [id,cambio] of [['equipos-anterior',-1],['equipos-siguiente',1]]) {
  maq(id).addEventListener('click',() => { paginaMaq += cambio; mostrarInventarioMaq(); });
}
maq('equipo-historial').addEventListener('change',mostrarEventosMaq);
maq('nuevo-equipo').addEventListener('click',() => abrirFichaMaq());
fichaMaq.elements.estado.addEventListener('change',actualizarObraMaq);

function guardarMaquinaria(evento, trabajo) {
  return guardarRecurso(evento,maq('mensaje-dialogo-equipo'),async () => {
    await trabajo();
    dialogoMaq.close();
    await recargarMaquinaria();
    maq('estado-maquinaria').textContent = 'Cambios guardados.';
  },'');
}

fichaMaq.addEventListener('submit',e => guardarMaquinaria(e,async () => {
  const {nombre, estado, proyectoId, ...ficha} = Object.fromEntries(new FormData(fichaMaq));
  ficha.capacidad = ficha.capacidad ? Number(ficha.capacidad) : null;
  ficha.propiedad ||= null;
  const id = equipoMaq?.id;
  await datosApi('/api/equipos' + (id ? '/' + id : ''),id ? 'PUT' : 'POST',{
    nombre, estado:estado || equipoMaq.estado, proyectoId: Number(proyectoId) || (estado ? null : equipoMaq.proyectoId), ficha
  });
}));

operarMaq.addEventListener('submit',e => guardarMaquinaria(e,async () => {
  const {tipo,proyectoId,fecha,horas,costo,nota} = Object.fromEntries(new FormData(operarMaq));
  await datosApi('/api/equipos/' + equipoMaq.id + '/operaciones','POST',{
    accion: accionMaq === 'MANTENIMIENTO' ? tipo : accionMaq, proyectoId:Number(proyectoId) || null,
    fecha:fecha || null, horas:horas ? Number(horas) : null, costo:costo ? Number(costo) : null, nota
  });
}));
