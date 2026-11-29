const fn = id => document.getElementById(id);
const rutaFin = '/api/finanzas/gestion';
const dialogoFin = fn('fin-dialogo');
const formularioFin = Object.fromEntries(['borrador','contrato','gasto','pago','decision'].map(id => [id,fn('fin-form-' + id)]));
const monedaFin = new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'});
const fechaFin = new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeZone:'America/Lima'});
const hoyFin = () => new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeZone:'America/Lima'}).format(new Date());
const estadosFin = {BORRADOR:'Borrador',PENDIENTE:'Pendiente de revisión',OBSERVADA:'Observada',APROBADA:'Aprobada',ANULADA:'Anulada'};
const cobrosFin = {PENDIENTE:'Pendiente',PARCIAL:'Pago parcial',PAGADO:'Pagado'};
const columnasPartidasFin = ['Código','Descripción','Unidad','Metrado contractual','Valorizado antes','Ejecutado del período',
  'Metrado acumulado','Precio unitario','Importe','Saldo por ejecutar'];
const reporteFin = new Map();
let usuarioFin;
let versionesFin = [];
let actividadesContratoFin = [];
let registrosFin = [];
let obrasFin = [];
let paginaFin = 1;
let vistaFin = 'valorizaciones';
let expedienteFin;
let decisionFin;
let turnoFin = 0;
const numeroFin = id => 'VAL-' + String(id).padStart(4,'0');
const dineroFin = n => n == null ? '—' : monedaFin.format(n);
const obraFin = () => fn('obra-gestion-fin').value;
const rutaObraFin = obra => rutaFin + '/obras/' + obra;
const rutaExpedienteFin = id => rutaFin + '/valorizaciones/' + id;

async function prepararFinanzasObra(usuario) {
  usuarioFin = usuario;
  for (const n of document.querySelectorAll('[data-fin-editar]')) n.hidden = usuario.rol !== 'FINANZAS';
  obrasFin = [...selectorObra.options].slice(1).map(o => ({ id:o.value,nombre:o.textContent }));
  for (const s of [fn('obra-gestion-fin'),fn('fin-filtro-obra'),formularioFin.borrador.elements.obra]) {
    opcionesCatalogo(s,obrasFin,o=>o.nombre);
  }
  if (usuario.rol === 'GERENCIA') {
    fn('contexto-financiero').hidden = fn('fin-legadas').hidden = fn('fin-lateral').hidden = true;
    document.querySelectorAll('[data-fin-vista]:not([data-fin-vista="valorizaciones"])').forEach(b => { b.hidden = true; });
  } else {
    fn('obra-gestion-fin').value = obrasFin[0]?.id || '';
    fn('fin-calculo-legado').hidden = usuario.rol !== 'FINANZAS';
  }
  await recargarFinanzas();
}

function finTabla(destino,titulos,filas,reporte = filas) {
  const nodo = typeof destino === 'string' ? fn(destino) : destino;
  nodo.replaceChildren();
  if (typeof destino === 'string') reporteFin.set(destino,[titulos,...reporte]);
  if (!filas.length) {
    const mensaje = document.createElement('p');
    mensaje.textContent = 'Sin registros para mostrar.';
    nodo.append(mensaje);
    return;
  }
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const nombre of titulos) {
    const celda = document.createElement('th');
    celda.scope = 'col';
    celda.textContent = nombre;
    cabecera.append(celda);
  }
  const cuerpo = tabla.createTBody();
  for (const fila of filas) {
    const tr = cuerpo.insertRow();
    for (const valor of fila) {
      const td = tr.insertCell();
      if (valor instanceof Node) td.append(valor);
      else td.textContent = valor ?? '—';
    }
  }
  nodo.append(tabla);
}

function finBoton(texto,accion) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'secundario';
  boton.textContent = texto;
  boton.addEventListener('click',()=>Promise.resolve().then(accion).catch(error=> {
    fn(dialogoFin.open ? 'fin-dialogo-error' : 'fin-mensaje').textContent=error.message;
  }));
  return boton;
}

function etiquetaFin(estado) {
  const etiqueta = document.createElement('span');
  etiqueta.className = 'estado-proyecto fin-estado-' + estado.toLowerCase();
  etiqueta.textContent = estadosFin[estado];
  return etiqueta;
}

function finRegistrosFiltrados() {
  const busca = fn('fin-buscar').value.trim().toLocaleLowerCase('es');
  const obra = fn('fin-filtro-obra').value;
  const estado = fn('fin-filtro-estado').value;
  const desde = fn('fin-filtro-desde').value;
  const hasta = fn('fin-filtro-hasta').value;
  return registrosFin.filter(({registro:r}) => (!obra || String(r.obra)===obra) && (!estado || r.estado===estado)
    && (!desde || r.fin>=desde) && (!hasta || r.inicio<=hasta)
    && [numeroFin(r.id),r.proyecto,r.responsable].some(s=>s.toLocaleLowerCase('es').includes(busca)));
}

function filaFin({registro:r}) {
  return [numeroFin(r.id),r.proyecto,r.inicio + ' al ' + r.fin,dineroFin(r.detalle.total),estadosFin[r.estado],
    fechaFin.format(new Date(r.fecha)),r.responsable];
}

function mostrarValorizacionesFin() {
  const filas = finRegistrosFiltrados();
  const limite = 8;
  const paginas = Math.max(1,Math.ceil(filas.length/limite));
  paginaFin = Math.min(paginaFin,paginas);
  const inicio = (paginaFin-1)*limite;
  const titulos = ['Código','Proyecto','Período','Importe','Estado','Registro','Responsable'];
  finTabla('fin-listado',[...titulos,'Acciones'],filas.slice(inicio,inicio+limite).map(c=>{
    const fila = filaFin(c);
    fila[4]=etiquetaFin(c.registro.estado);
    return [...fila,finBoton('Ver detalle',()=>verExpedienteFin(c.registro.id))];
  }),filas.map(filaFin));
  fn('fin-pagina').textContent = filas.length ? 'Página ' + paginaFin + ' de ' + paginas + ' · ' + filas.length + ' registros' : 'Sin resultados';
  fn('fin-anterior').disabled = paginaFin === 1;
  fn('fin-siguiente').disabled = paginaFin === paginas;
}

function mostrarLegadasFin(historial) {
  finTabla('fin-listado-legadas',['Registro','Obra','Período','Importe','Acciones'],historial.map(({id,valorizacion:v})=>[
    '#' + id,obrasFin.find(o=>Number(o.id)===v.proyectoId)?.nombre || 'Obra ' + v.proyectoId,v.inicioPeriodo+' al '+v.finPeriodo,
    dineroFin(v.importeTotal),finBoton('Ver registro',()=> {
      abrirFin('Registro histórico #' + id);
      finTabla(fn('fin-detalle'),['Partida','Metrado','Precio unitario','Importe'],
        v.partidas.map(p=>[p.partida,p.metradoEjecutado,dineroFin(p.precioUnitario),dineroFin(p.importe)]));
    })
  ]));
  if(historial.length && !registrosFin.length) fn('fin-legadas').open=true;
}

function graficoFin(id,valores,formato=dineroFin,minimo=1) {
  const destino=fn('fin-grafico-' + id);
  destino.replaceChildren();
  const escala=Math.max(...valores.map(([,v])=>Math.abs(v)),minimo);
  if (!valores.length) { destino.textContent='Sin datos para graficar.'; return; }
  for (const [etiqueta,valor] of valores) {
    const fila=document.createElement('div');
    fila.className='fin-barra-grafico';
    const titulo=document.createElement('span');
    titulo.textContent=etiqueta;
    const importe=document.createElement('strong');
    importe.textContent=formato(valor);
    const barra=document.createElement('progress');
    barra.max=escala;
    barra.value=Math.abs(valor);
    barra.setAttribute('aria-label',etiqueta + ': ' + importe.textContent);
    fila.append(titulo,importe,barra);
    destino.append(fila);
  }
}

function mostrarResumenFin(datos,gastos,pagos) {
  for (const id of ['contractual','aprobado','costo','pendiente']) fn('fin-' + id).textContent=dineroFin(datos?.[id]);
  reporteFin.set('fin-indicadores',[['Concepto','Importe (S/)'],['Monto contractual',datos?.contractual],
    ['Valorizado aprobado',datos?.aprobado],['Costo real',datos?.costo],['Pendiente de cobro',datos?.pendiente]]);
  const cuentas=datos?.valorizaciones || [];
  fn('fin-obra-lateral').textContent=obrasFin.find(o=>o.id===obraFin())?.nombre || '';
  fn('fin-lista-reciente').replaceChildren(...cuentas.slice(0,4).map(c=>{
    const li=document.createElement('li');
    li.append(finBoton(numeroFin(c.registro.id),()=>verExpedienteFin(c.registro.id)), dineroFin(c.registro.detalle.total));
    return li;
  }));
  if(!cuentas.length) {
    const li=document.createElement('li');
    li.textContent='Sin expedientes de revisión para esta obra.';
    fn('fin-lista-reciente').append(li);
  }
  const aprobadas=cuentas.filter(c=>c.registro.estado==='APROBADA');
  const meses=new Map();
  for (const c of aprobadas) {
    const mes=c.registro.fin.slice(0,7);
    meses.set(mes,(meses.get(mes)||0)+c.registro.detalle.total);
  }
  graficoFin('comparacion',datos ? [['Presupuesto',datos.contractual],['Costo real',datos.costo]] : []);
  graficoFin('evolucion',[...meses].sort(([a],[b])=>a.localeCompare(b)));
  graficoFin('recursos',datos?.recursos.map(c=>[c.recurso,c.total]) || []);
  graficoFin('avance',datos?.avance == null ? [] : [['Avance financiero',datos.avance]],n=>n.toFixed(2)+' %',100);
  finTabla('fin-recientes',['Código','Proyecto','Período','Importe','Estado','Registro','Responsable'],
    cuentas.slice(0,6).map(filaFin),cuentas.map(filaFin));
  finTabla('fin-tabla-recursos',['Recurso','Costo registrado','Registros sin costo'],(datos?.recursos || []).map(c=>[c.recurso,dineroFin(c.total),c.sinCosto]));
  finTabla('fin-tabla-gastos',['Fecha','Categoría','Concepto','Importe','Referencia','Responsable'],
    gastos.map(g=>[g.fecha,g.categoria,g.concepto,dineroFin(g.importe),g.referencia,g.usuario]));
  const saldos=aprobadas.map(c=>[numeroFin(c.registro.id),dineroFin(c.registro.detalle.total),dineroFin(c.pagado),dineroFin(c.saldo),cobrosFin[c.cobro]]);
  finTabla('fin-tabla-pagos',['Valorización','Importe aprobado','Cobrado','Saldo','Estado','Acciones'],aprobadas.map((c,i)=>[
    ...saldos[i],c.saldo>0 && usuarioFin.rol==='FINANZAS' ? finBoton('Registrar pago',()=>abrirPagoFin(c))
      : finBoton('Consultar',()=>verExpedienteFin(c.registro.id))
  ]),saldos);
  finTabla('fin-historial-pagos',['Valorización','Fecha','Importe','Medio','Referencia','Responsable'],
    pagos.map(p=>[numeroFin(p.expediente),p.fecha,dineroFin(p.importe),p.medio,p.referencia,p.usuario]));
}

function mostrarVersionFin() {
  const seleccionado=versionesFin.find(v=>String(v.version.numero)===fn('fin-version').value);
  fn('fin-version-detalle').textContent=seleccionado ? dineroFin(seleccionado.version.importe) + ' · '
    + seleccionado.version.motivo + ' · ' + seleccionado.version.usuario : '';
  finTabla('fin-partidas-contrato',['Código','Descripción','Unidad','Metrado contractual','Precio unitario','Importe','Versión'],
    (seleccionado?.partidas || []).map(p=>[p.codigo,p.descripcion,p.unidad,p.contractual,dineroFin(p.precio),
      dineroFin(p.precio*p.contractual),seleccionado.version.numero]));
}

async function cargarObraFin() {
  const turno=++turnoFin;
  const obra=obraFin();
  const controles=['fin-nuevo-presupuesto','fin-nuevo-gasto'].map(fn);
  controles.forEach(b=>{b.disabled=true;});
  let respuesta;
  try {
    respuesta=obra ? await Promise.all(['resumen','presupuestos','gastos','pagos'].map(r=>datosApi(rutaObraFin(obra)+'/'+r)))
      : [null,{versiones:[],actividades:[]},[],[]];
  } catch (error) {
    if(turno===turnoFin) throw error;
    return;
  }
  if (turno!==turnoFin) return;
  const [datos,presupuestos,gastos,pagos]=respuesta;
  versionesFin=presupuestos.versiones;
  actividadesContratoFin=presupuestos.actividades;
  const selector=fn('fin-version');
  const seleccionado=selector.value;
  selector.replaceChildren(...versionesFin.map(({version:v},i)=>new Option('Versión '+v.numero+(i===0?' · Vigente':''),v.numero)));
  if (!versionesFin.length) selector.add(new Option('Sin versiones',''));
  if (versionesFin.some(v=>String(v.version.numero)===seleccionado)) selector.value=seleccionado;
  mostrarVersionFin();
  mostrarResumenFin(datos,gastos,pagos);
  controles.forEach(b=>{b.disabled=!obra;});
}

async function recargarFinanzas() {
  registrosFin=await datosApi(rutaFin + '/valorizaciones');
  mostrarValorizacionesFin();
  if (usuarioFin.rol!=='GERENCIA') {
    const [historial]=await Promise.all([datosApi(rutaFin + '/legadas'),cargarObraFin()]);
    mostrarLegadasFin(historial);
  }
}

function activarVistaFin(vista) {
  vistaFin=vista;
  for (const b of document.querySelectorAll('[data-fin-vista]')) {
    const seleccionada=b.dataset.finVista===vista;
    b.setAttribute('aria-pressed',seleccionada);
    fn('fin-vista-'+b.dataset.finVista).hidden=!seleccionada;
  }
}

function abrirFin(titulo) {
  fn('fin-dialogo-titulo').textContent=titulo;
  fn('fin-dialogo-error').textContent='';
  fn('fin-detalle').replaceChildren();
  for (const form of Object.values(formularioFin)) {
    form.hidden=true;
    form.reset();
  }
  if (!dialogoFin.open) dialogoFin.showModal();
}

function filasPartidasFin(detalle) {
  return detalle.partidas.map(l=>[l.partida.codigo,l.partida.descripcion,l.partida.unidad,l.partida.contractual,l.anterior,
    l.ejecutado,l.acumulado,dineroFin(l.partida.precio),dineroFin(l.importe),l.saldo]);
}

function totalesDetalleFin(d) {
  const acumulado=d.aprobadoAnterior+d.total;
  const avance=d.contractual>0 ? ' · Avance financiero ' + (100*acumulado/d.contractual).toFixed(2) + ' %' : '';
  return 'Total del período ' + dineroFin(d.total) + ' · Acumulado ' + dineroFin(acumulado) + avance;
}

function abrirBorradorFin(r) {
  expedienteFin=r?.id || null;
  abrirFin(r ? 'Editar ' + numeroFin(r.id) : 'Nueva valorización');
  const form=formularioFin.borrador;
  form.hidden=false;
  form.elements.obra.disabled=Boolean(r);
  form.elements.obra.value=r?.obra || obraFin();
  form.elements.inicio.value=r?.inicio || '';
  form.elements.fin.value=r?.fin || '';
  form.elements.observaciones.value=r?.observaciones || '';
  fn('fin-prevision').replaceChildren();
  fn('fin-prevision-total').textContent=(r ? numeroFin(r.id) : 'Código al guardar') + ' · Responsable ' + (r?.responsable || usuarioFin.usuario);
}

function datosBorradorFin() {
  const {obra,inicio,fin,observaciones}=formularioFin.borrador.elements;
  return {obra:Number(obra.value),inicio:inicio.value,fin:fin.value,observaciones:observaciones.value};
}

async function consultarMetradosFin() {
  const formulario=formularioFin.borrador;
  if (!formulario.reportValidity()) return;
  const {obra,inicio,fin}=datosBorradorFin();
  const params=new URLSearchParams({inicio,fin});
  if (expedienteFin) params.set('excepto',expedienteFin);
  const detalle=await datosApi(rutaObraFin(obra)+'/prevision?'+params);
  const actual=datosBorradorFin();
  if (actual.obra!==obra || actual.inicio!==inicio || actual.fin!==fin || formulario.hidden) return;
  finTabla('fin-prevision',columnasPartidasFin,filasPartidasFin(detalle));
  fn('fin-prevision-total').textContent=totalesDetalleFin(detalle);
}

function textoDetalleFin(texto) {
  const p=document.createElement('p');
  p.textContent=texto;
  fn('fin-detalle').append(p);
}

function tablaDetalleFin(titulo,cabecera,filas) {
  const h=document.createElement('h4');
  h.textContent=titulo;
  const contenedor=document.createElement('div');
  contenedor.className='tabla';
  fn('fin-detalle').append(h,contenedor);
  finTabla(contenedor,cabecera,filas);
}

async function verExpedienteFin(id) {
  const {cuenta,historial,pagos}=await datosApi(rutaExpedienteFin(id));
  const r=cuenta.registro;
  abrirFin(numeroFin(id)+' · '+estadosFin[r.estado]);
  textoDetalleFin(r.proyecto+' · '+r.inicio+' al '+r.fin+' · Responsable '+r.responsable+' · Presupuesto v'+r.detalle.version);
  if(r.observaciones) textoDetalleFin(r.observaciones);
  tablaDetalleFin('Partidas ejecutadas',columnasPartidasFin,filasPartidasFin(r.detalle));
  textoDetalleFin(totalesDetalleFin(r.detalle));
  tablaDetalleFin('Historial',['Fecha','Acción','Estado','Responsable','Motivo'],historial.map(a=>[
    fechaFin.format(new Date(a.fecha)),a.accion,estadosFin[a.estado],a.usuario,a.motivo]));
  if(pagos.length) tablaDetalleFin('Pagos',['Fecha','Importe','Medio','Referencia','Responsable'],
    pagos.map(p=>[p.fecha,dineroFin(p.importe),p.medio,p.referencia,p.usuario]));
  const acciones=document.createElement('div');
  acciones.className='barra';
  const pdf=document.createElement('a');
  pdf.href=rutaExpedienteFin(id)+'/pdf';
  pdf.textContent='Descargar PDF';
  acciones.append(pdf);
  if(usuarioFin.rol==='FINANZAS') {
    if(['BORRADOR','OBSERVADA'].includes(r.estado)) acciones.append(finBoton(r.estado==='OBSERVADA'?'Subsanar':'Editar borrador',()=>abrirBorradorFin(r)));
    if(r.estado==='BORRADOR') acciones.append(finBoton('Enviar a revisión',()=>abrirDecisionFin(id,'ENVIAR')));
    if(cuenta.saldo>0) acciones.append(finBoton('Registrar pago',()=>abrirPagoFin(cuenta)));
  }
  if(usuarioFin.rol==='REVISION' && r.estado==='PENDIENTE') acciones.append(finBoton('Observar',()=>abrirDecisionFin(id,'OBSERVAR')));
  if(usuarioFin.rol==='GERENCIA') {
    if(r.estado==='PENDIENTE') acciones.append(finBoton('Aprobar',()=>abrirDecisionFin(id,'APROBAR')));
    if(r.estado!=='ANULADA' && cuenta.pagado===0) acciones.append(finBoton('Anular',()=>abrirDecisionFin(id,'ANULAR')));
  }
  fn('fin-detalle').append(acciones);
}

function abrirDecisionFin(id,accion) {
  const nombres={ENVIAR:'Enviar a revisión',OBSERVAR:'Registrar observación',APROBAR:'Aprobar valorización',ANULAR:'Anular valorización'};
  expedienteFin=id;
  decisionFin=accion;
  abrirFin(nombres[accion]+' · '+numeroFin(id));
  formularioFin.decision.hidden=false;
  formularioFin.decision.elements.motivo.required=['OBSERVAR','ANULAR'].includes(accion);
  formularioFin.decision.elements.motivo.closest('label').hidden=accion==='ENVIAR';
  fn('fin-confirmar-decision').textContent=nombres[accion];
}

function abrirPagoFin(cuenta) {
  expedienteFin=cuenta.registro.id;
  abrirFin('Registrar pago · '+numeroFin(expedienteFin));
  textoDetalleFin('Saldo pendiente '+dineroFin(cuenta.saldo));
  formularioFin.pago.hidden=false;
  formularioFin.pago.elements.fecha.value=hoyFin();
  formularioFin.pago.elements.importe.max=cuenta.saldo;
}

function agregarPartidaFin(p) {
  const plantilla=fn('fin-plantilla-contrato').content.cloneNode(true);
  const fila=plantilla.querySelector('fieldset');
  const campo=plantilla.querySelector('select');
  opcionesCatalogo(campo,actividadesContratoFin,a=>a.codigo+' · '+a.nombre+' ('+a.unidad+')',String(p?.actividadId || ''));
  const descripcion=plantilla.querySelector('[name=descripcion]');
  campo.addEventListener('change',()=>{
    const actividad=actividadesContratoFin.find(a=>String(a.id)===campo.value);
    descripcion.value=actividad?.nombre || '';
  });
  if(p) {
    descripcion.value=p.descripcion;
    plantilla.querySelector('[name=contractual]').value=p.contractual;
    plantilla.querySelector('[name=precio]').value=p.precio;
  }
  plantilla.querySelector('button').addEventListener('click',()=>fila.remove());
  fn('fin-lineas-contrato').append(plantilla);
}

function abrirPresupuestoFin() {
  if(!obraFin()) throw new Error('Selecciona una obra.');
  if(!actividadesContratoFin.length) throw new Error('La obra necesita actividades con partida y unidad configuradas.');
  abrirFin('Nueva versión contractual');
  formularioFin.contrato.hidden=false;
  fn('fin-lineas-contrato').replaceChildren();
  const partidas=versionesFin[0]?.partidas || [];
  if(partidas.length) partidas.forEach(agregarPartidaFin);
  else agregarPartidaFin();
}

function abrirGastoFin() {
  if(!obraFin()) throw new Error('Selecciona una obra.');
  abrirFin('Registrar gasto de obra');
  formularioFin.gasto.hidden=false;
  formularioFin.gasto.elements.fecha.value=hoyFin();
}

function datosFormularioFin(form) { return Object.fromEntries(new FormData(form)); }

function enviarFormularioFin(form,operacion) {
  form.addEventListener('submit',e=>guardarRecurso(e,fn('fin-dialogo-error'),async()=>{
    await operacion(datosFormularioFin(form));
    dialogoFin.close();
    fn('fin-mensaje').textContent='Cambios guardados.';
    try { await recargarFinanzas(); }
    catch(error) { fn('fin-mensaje').textContent=error.message; }
  },''));
}

enviarFormularioFin(formularioFin.borrador,async()=>datosApi(expedienteFin ? rutaExpedienteFin(expedienteFin) : rutaFin+'/valorizaciones',
  expedienteFin ? 'PUT' : 'POST',datosBorradorFin()));
enviarFormularioFin(formularioFin.contrato,async ({motivo})=>{
  const partidas=[...fn('fin-lineas-contrato').querySelectorAll('fieldset')].map(f=>{
    const a=actividadesContratoFin.find(a=>String(a.id)===f.querySelector('select').value);
    return {actividadId:a.id,codigo:a.codigo,unidad:a.unidad,descripcion:f.querySelector('[name=descripcion]').value,
      contractual:f.querySelector('[name=contractual]').value,precio:f.querySelector('[name=precio]').value};
  });
  return datosApi(rutaObraFin(obraFin())+'/presupuestos','POST',{motivo,partidas});
});
enviarFormularioFin(formularioFin.gasto,d=>datosApi(rutaObraFin(obraFin())+'/gastos','POST',{...d,independiente:d.independiente==='on'}));
enviarFormularioFin(formularioFin.pago,d=>datosApi(rutaExpedienteFin(expedienteFin)+'/pagos','POST',d));
enviarFormularioFin(formularioFin.decision,d=>{
  const ruta={ENVIAR:'enviar',OBSERVAR:'observar',APROBAR:'resolver',ANULAR:'resolver'}[decisionFin];
  return datosApi(rutaExpedienteFin(expedienteFin)+'/'+ruta,'POST',{...d,accion:decisionFin});
});

function descargarExcelFin() {
  const vistas={resumen:['fin-indicadores','fin-recientes','fin-tabla-recursos'],valorizaciones:['fin-listado'],presupuestos:['fin-partidas-contrato'],
    costos:['fin-tabla-recursos','fin-tabla-gastos'],pagos:['fin-tabla-pagos','fin-historial-pagos']};
  const xml = dato => String(dato ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const celda = dato => {
    const importe = typeof dato === 'string' && dato.match(/^S\/\s*([\d,.]+)$/);
    const valor = importe ? Number(importe[1].replaceAll(',','')) : dato;
    return '<Cell><Data ss:Type="'+(typeof valor==='number'?'Number':'String')+'">'+xml(valor)+'</Data></Cell>';
  };
  const hojas=vistas[vistaFin].map((id,i)=>{
    const filas=reporteFin.get(id)||[];
    return '<Worksheet ss:Name="Reporte '+(i+1)+'"><Table>'+filas.map(fila=>'<Row>'+fila.filter(d=>!(d instanceof Node))
      .map(celda).join('')+'</Row>').join('')+'</Table></Worksheet>';
  }).join('');
  const blob=new Blob(['<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'+
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+hojas+'</Workbook>'],
    {type:'application/vnd.ms-excel;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const enlace=document.createElement('a');
  enlace.href=url;
  enlace.download='finanzas-'+vistaFin+'.xml';
  enlace.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

for(const b of document.querySelectorAll('[data-fin-vista]')) b.addEventListener('click',()=>activarVistaFin(b.dataset.finVista));
for(const id of ['fin-buscar','fin-filtro-obra','fin-filtro-desde','fin-filtro-hasta','fin-filtro-estado'])
  fn(id).addEventListener(id==='fin-buscar'?'input':'change',()=>{paginaFin=1;mostrarValorizacionesFin();});
for(const [id,delta] of [['fin-anterior',-1],['fin-siguiente',1]])
  fn(id).addEventListener('click',()=>{paginaFin+=delta;mostrarValorizacionesFin();});
fn('fin-nueva').addEventListener('click',()=>abrirBorradorFin());
fn('fin-nuevo-presupuesto').addEventListener('click',()=>{try {abrirPresupuestoFin();} catch(e){fn('fin-mensaje').textContent=e.message;}});
fn('fin-nuevo-gasto').addEventListener('click',()=>{try {abrirGastoFin();} catch(e){fn('fin-mensaje').textContent=e.message;}});
fn('fin-agregar-contrato').addEventListener('click',()=>agregarPartidaFin());
fn('fin-version').addEventListener('change',mostrarVersionFin);
fn('obra-gestion-fin').addEventListener('change',()=>cargarObraFin().catch(e=>{fn('fin-mensaje').textContent=e.message;}));
fn('fin-cargar-metrados').addEventListener('click',async()=>{
  fn('fin-dialogo-error').textContent='';
  try {await consultarMetradosFin();} catch(e){fn('fin-dialogo-error').textContent=e.message;}
});
formularioFin.borrador.addEventListener('input',()=>{fn('fin-prevision').replaceChildren();fn('fin-prevision-total').textContent='';});
fn('fin-exportar').addEventListener('click',descargarExcelFin);
fn('fin-imprimir').addEventListener('click',()=>window.print());
