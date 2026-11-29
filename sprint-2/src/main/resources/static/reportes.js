const estadoReporte = document.querySelector('#estado-reporte');
const filtroReporte = document.querySelector('#filtros-reporte');
const nodoReporte = id => document.getElementById(id);
const apiCentroReporte = '/api/reportes/centro';
const etiquetasEstadoReporte = {
  PLANIFICADO:'Planificado',EN_EJECUCION:'En ejecución',FINALIZADO:'Finalizado',ARCHIVADO:'Archivado',
  COMPLETADA:'Completada',PENDIENTE:'Pendiente',ATRASADA:'Atrasada',ASIGNADO:'Asignado',ASIGNADA:'En operación',
  DISPONIBLE:'Disponible',INACTIVO:'Inactivo',STOCK_BAJO:'Stock bajo',AGOTADO:'Agotado',SIN_MINIMO:'Sin stock mínimo registrado',
  DESACTIVADO:'Desactivado',EN_MANTENIMIENTO:'En mantenimiento',FUERA_DE_SERVICIO:'Fuera de servicio',
  BORRADOR:'Borrador',OBSERVADA:'Observada',APROBADA:'Aprobada',ANULADA:'Anulada',PAGADO:'Pagado',PARCIAL:'Pago parcial'
};
const estadosCentroReporte = {
  PROYECTOS:['PLANIFICADO','EN_EJECUCION','FINALIZADO','ARCHIVADO'],
  ACTIVIDADES:['PENDIENTE','EN_EJECUCION','ATRASADA','COMPLETADA'],
  MATERIALES:['DISPONIBLE','STOCK_BAJO','AGOTADO','SIN_MINIMO','DESACTIVADO'],
  PERSONAL:['ASIGNADO','DISPONIBLE','INACTIVO'],
  MAQUINARIA:['DISPONIBLE','ASIGNADA','EN_MANTENIMIENTO','FUERA_DE_SERVICIO','DESACTIVADO'],
  VALORIZACIONES:['BORRADOR','PENDIENTE','OBSERVADA','APROBADA','ANULADA']
};
const iconosCentroReporte = {PROYECTOS:'chart-no-axes-combined',ACTIVIDADES:'clipboard-list',MATERIALES:'boxes',
  PERSONAL:'users',MAQUINARIA:'truck',FINANZAS:'database',VALORIZACIONES:'file-text'};
let tipoCentroReporte;
let filtrosAplicadosReporte;
let datosCentroReporte;
let solicitudCentroReporte=0;
let graficosCentroReporte=[];

function estadoLegibleReporte(estado,tipo=tipoCentroReporte?.tipo) {
  return tipo==='VALORIZACIONES' && estado==='PENDIENTE' ? 'Pendiente de revisión' : etiquetasEstadoReporte[estado] || estado;
}

async function prepararReportes() {
  const catalogo=await datosApi(apiCentroReporte);
  const nav=nodoReporte('categorias-reportes');
  nav.replaceChildren();
  for(const categoria of catalogo.categorias) {
    const boton=document.createElement('button');
    boton.type='button';
    boton.dataset.tipo=categoria.tipo;
    boton.setAttribute('aria-pressed','false');
    if(categoria.tipo==='VALORIZACIONES') boton.classList.add('reporte-principal');
    const icono=document.createElement('i');
    icono.dataset.lucide=iconosCentroReporte[categoria.tipo];
    icono.setAttribute('aria-hidden','true');
    boton.append(icono,categoria.titulo);
    boton.addEventListener('click',()=>seleccionarCentroReporte(categoria));
    nav.append(boton);
  }
  opcionesCatalogo(filtroReporte.elements.obra,catalogo.obras,o=>o.nombre,'');
  filtroReporte.hidden=!catalogo.categorias.length;
  if(catalogo.categorias.length) await seleccionarCentroReporte(catalogo.categorias[0]);
  else estadoReporte.textContent='No hay categorías de reporte autorizadas para tu cuenta.';
}

async function seleccionarCentroReporte(categoria) {
  tipoCentroReporte=categoria;
  filtroReporte.reset();
  for(const boton of nodoReporte('categorias-reportes').children) {
    boton.setAttribute('aria-pressed',String(boton.dataset.tipo===categoria.tipo));
  }
  for(const contenedor of filtroReporte.querySelectorAll('[data-filtro-reporte]')) {
    contenedor.hidden=!categoria.filtros.includes(contenedor.dataset.filtroReporte);
    contenedor.querySelector('select,input').disabled=contenedor.hidden;
  }
  const estado=filtroReporte.elements.estado;
  estado.replaceChildren(new Option('Todos',''),...(estadosCentroReporte[categoria.tipo] || []).map(e=>new Option(estadoLegibleReporte(e),e)));
  filtrosAplicadosReporte=new URLSearchParams();
  nodoReporte('titulo-tabla-reportes').querySelector('span').textContent=categoria.titulo;
  await cargarPaginaReporte(1);
}

function alternarExportacionReporte(disponible) {
  for(const b of filtroReporte.querySelectorAll('[data-formato-reporte],#imprimir-reporte')) b.disabled=!disponible;
}

async function cargarPaginaReporte(pagina) {
  const turno=++solicitudCentroReporte;
  const tipo=tipoCentroReporte.tipo.toLowerCase();
  const consulta=new URLSearchParams(filtrosAplicadosReporte);
  consulta.set('pagina',pagina);
  datosCentroReporte=null;
  nodoReporte('resultados-centro-reportes').setAttribute('aria-busy','true');
  alternarExportacionReporte(false);
  nodoReporte('anterior-reporte').disabled=nodoReporte('siguiente-reporte').disabled=true;
  estadoReporte.textContent='Generando reporte…';
  try {
    const reporte=await datosApi(apiCentroReporte+'/'+tipo+'?'+consulta);
    if(turno!==solicitudCentroReporte)return;
    datosCentroReporte=reporte;
    dibujarCentroReporte(reporte,tipoCentroReporte.tipo);
    estadoReporte.textContent=reporte.total ? '' : 'Sin datos disponibles para este filtro.';
    alternarExportacionReporte(true);
  } catch(error) {
    if(turno!==solicitudCentroReporte)return;
    estadoReporte.textContent=error.message;
    nodoReporte('datos-reporte').replaceChildren();
    nodoReporte('indicadores-reportes').replaceChildren();
    nodoReporte('pagina-reporte').textContent='';
    dibujarGraficosReporte([]);
  } finally {
    if(turno===solicitudCentroReporte)nodoReporte('resultados-centro-reportes').setAttribute('aria-busy','false');
  }
}

function dibujarCentroReporte(r,tipo) {
  const iconos=['layers','circle-check','chart-column','circle-check-big'];
  const tarjetas=r.indicadores.map((i,n)=>{
    const tarjeta=document.createElement('div');
    tarjeta.className='panel';
    const icono=document.createElement('i');
    icono.dataset.lucide=iconos[n % iconos.length];
    const titulo=document.createElement('dt');
    titulo.textContent=estadoLegibleReporte(i.titulo,tipo);
    const valor=document.createElement('dd');
    valor.textContent=i.valor || 'Sin datos disponibles';
    tarjeta.append(icono,titulo,valor);
    return tarjeta;
  });
  nodoReporte('indicadores-reportes').replaceChildren(...tarjetas);
  const tabla=nodoReporte('datos-reporte');
  tabla.replaceChildren();
  if(r.filas.length) {
    const tieneDetalle=['PROYECTOS','VALORIZACIONES'].includes(tipo);
    tabla.append(tablaCentroReporte(r.columnas,r.filas,tieneDetalle ? f=>abrirDetalleReporte(tipo,r,f) : null));
  }
  const inicio=r.total ? (r.pagina-1)*r.tamano+1 : 0;
  nodoReporte('pagina-reporte').textContent=r.total ? 'Mostrando '+inicio+'–'+(inicio+r.filas.length-1)+' de '+r.total : '0 resultados';
  nodoReporte('anterior-reporte').disabled=r.pagina<=1;
  nodoReporte('siguiente-reporte').disabled=r.pagina*r.tamano>=r.total;
  dibujarGraficosReporte(r.graficos);
  window.lucide?.createIcons();
}

function tablaCentroReporte(columnas,filas,verDetalle) {
  const tabla=document.createElement('table');
  const cabecera=tabla.createTHead().insertRow();
  for(const columna of verDetalle ? [...columnas,'Acciones'] : columnas) {
    const th=document.createElement('th');
    th.scope='col';
    th.textContent=columna;
    cabecera.append(th);
  }
  const cuerpo=tabla.createTBody();
  for(const fila of filas){
    const tr=cuerpo.insertRow();
    fila.datos.forEach((dato,i)=>{
      const celda=tr.insertCell();
      const columna=columnas[i];
      if(columna.startsWith('Estado') && dato){
        const etiqueta=document.createElement('span');
        etiqueta.className='estado-proyecto reporte-estado-'+dato.toLowerCase();
        etiqueta.textContent=columna==='Estado de cobro' ? etiquetasEstadoReporte[dato] || dato : estadoLegibleReporte(dato);
        celda.append(etiqueta);
      }else if(columna==='Avance físico (%)' && dato!==''){
        const barra=document.createElement('progress');
        barra.max=100;
        barra.value=Number(dato);
        barra.setAttribute('aria-label','Avance físico '+dato+' %');
        celda.append(dato+' %',barra);
      }else celda.textContent=dato==='' ? '—' : dato;
    });
    if(verDetalle){
      const celda=tr.insertCell();
      if(fila.id)celda.append(accionProyecto('eye','Ver detalle de',{nombre:fila.datos[0]},()=>verDetalle(fila)));
    }
  }
  return tabla;
}

async function abrirDetalleReporte(tipo,reporte,fila) {
  if(reporte!==datosCentroReporte)return;
  const dialogo=nodoReporte('detalle-reporte');
  const contenido=nodoReporte('tabla-detalle-reporte');
  try {
    if(tipo==='VALORIZACIONES'){
      const d=await datosApi(apiCentroReporte+'/valorizaciones/'+fila.id+'/partidas');
      if(reporte!==datosCentroReporte)return;
      nodoReporte('titulo-detalle-reporte').textContent=d.codigo+' · Partidas ejecutadas';
      nodoReporte('subtitulo-detalle-reporte').textContent=d.obra+' · '+d.inicio+' al '+d.fin;
      contenido.replaceChildren(tablaCentroReporte(d.columnas,d.filas.map(datos=>({datos}))));
    }else{
      nodoReporte('titulo-detalle-reporte').textContent=fila.datos[1];
      nodoReporte('subtitulo-detalle-reporte').textContent=fila.datos[0]+' · Detalle del reporte';
      contenido.replaceChildren(tablaCentroReporte(reporte.columnas,[fila]));
    }
    if(!dialogo.open)dialogo.showModal();
  }catch(error){if(reporte===datosCentroReporte)estadoReporte.textContent=error.message;}
}

function dibujarGraficosReporte(graficos) {
  for(const g of graficosCentroReporte)g.destroy();
  graficosCentroReporte=[];
  const destino=nodoReporte('graficos-reportes');
  destino.replaceChildren();
  const colores=['#26834f','#4b9de8','#8d65cc','#d09137','#a14444','#4e7979'];
  for(const grafico of graficos){
    const panel=document.createElement('section');
    panel.className='panel';
    const titulo=document.createElement('h3');
    titulo.textContent=grafico.titulo;
    panel.append(titulo);
    destino.append(panel);
    if(!grafico.puntos.length){
      const vacio=document.createElement('p');
      vacio.textContent='Sin datos disponibles.';
      panel.append(vacio);
      continue;
    }
    const lista=document.createElement('ul');
    lista.className='serie-centro-reporte';
    if(grafico.tipo==='dona' && window.Chart){
      const canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      const marco=document.createElement('div');
      marco.className='grafico-dona-reporte';
      marco.append(canvas);
      panel.append(marco);
      graficosCentroReporte.push(new Chart(canvas,{type:'doughnut',data:{
        labels:grafico.puntos.map(p=>estadoLegibleReporte(p.etiqueta)),
        datasets:[{data:grafico.puntos.map(p=>p.valor),backgroundColor:colores,borderWidth:1}]
      },options:{animation:false,maintainAspectRatio:false,plugins:{legend:{display:false}}}}));
    }
    const escala=grafico.titulo.includes('(%)') ? 100 : Math.max(...grafico.puntos.map(p=>Math.abs(p.valor)),1);
    const total=grafico.puntos.reduce((s,p)=>s+p.valor,0);
    grafico.puntos.forEach((p,i)=>{
      const li=document.createElement('li');
      const etiqueta=document.createElement('span');
      etiqueta.textContent=estadoLegibleReporte(p.etiqueta);
      const valor=document.createElement('strong');
      valor.textContent=new Intl.NumberFormat('es-PE',{maximumFractionDigits:3}).format(p.valor)
        +(grafico.tipo==='dona' && total>0 ? ' ('+(100*p.valor/total).toFixed(1)+' %)' : grafico.titulo.includes('(%)') ? ' %' : '');
      li.append(etiqueta,valor);
      if(grafico.tipo==='dona') {
        const muestra=document.createElement('i');
        muestra.className='color-serie-reporte';
        muestra.style.backgroundColor=colores[i%colores.length];
        etiqueta.prepend(muestra);
      }else{
        const barra=document.createElement('progress');
        barra.max=escala;
        barra.value=Math.abs(p.valor);
        barra.setAttribute('aria-label',etiqueta.textContent+': '+valor.textContent);
        li.append(barra);
      }
      lista.append(li);
    });
    panel.append(lista);
  }
}

async function exportarCentroReporte(formato,impresion=false) {
  if(!datosCentroReporte)return;
  const query=new URLSearchParams(filtrosAplicadosReporte);
  if(impresion)query.set('impresion','true');
  const tipo=tipoCentroReporte.tipo.toLowerCase();
  const ruta=apiCentroReporte+'/'+tipo+'/exportaciones/'+formato+'?'+query;
  const ventana=impresion ? window.open('about:blank','_blank') : null;
  if(impresion && !ventana){
    estadoReporte.textContent='Permite ventanas emergentes para abrir el PDF e imprimirlo.';
    return;
  }
  try {
    const respuesta=await api(ruta);
    if(!respuesta.ok){
      const d=await respuesta.json().catch(()=>null);
      throw new Error(d?.mensaje || 'No se pudo exportar el reporte.');
    }
    const url=URL.createObjectURL(await respuesta.blob());
    if(ventana){
      ventana.opener=null;
      ventana.location.replace(url);
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }else{
      const link=document.createElement('a');
      link.href=url;
      link.download='constructorasys-'+tipo+'.'+(formato==='excel'?'xml':formato);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  } catch(error){ventana?.close();estadoReporte.textContent=error.message;}
}

filtroReporte.addEventListener('submit',e=>{
  e.preventDefault();
  filtrosAplicadosReporte=new URLSearchParams([...new FormData(filtroReporte)].filter(([,valor])=>valor.trim()));
  cargarPaginaReporte(1);
});
nodoReporte('limpiar-reporte').addEventListener('click',()=>{
  filtroReporte.reset();
  filtrosAplicadosReporte=new URLSearchParams();
  cargarPaginaReporte(1);
});
for(const [id,delta] of [['anterior-reporte',-1],['siguiente-reporte',1]]){
  nodoReporte(id).addEventListener('click',()=>{if(datosCentroReporte)cargarPaginaReporte(datosCentroReporte.pagina+delta);});
}
for(const b of filtroReporte.querySelectorAll('[data-formato-reporte]')){
  b.addEventListener('click',()=>exportarCentroReporte(b.dataset.formatoReporte));
}
nodoReporte('imprimir-reporte').addEventListener('click',()=>exportarCentroReporte('pdf',true));
let graficoInicio;
let consultaInicio = 0;

function mostrarIndicadores(contenedor, filas) {
  const tarjetas = document.createDocumentFragment();
  for (const [titulo, valor] of filas) {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'panel indicador';
    const nombre = document.createElement('dt');
    nombre.textContent = titulo;
    const cantidad = document.createElement('dd');
    cantidad.textContent = valor;
    tarjeta.append(nombre, cantidad);
    tarjetas.append(tarjeta);
  }
  contenedor.replaceChildren(tarjetas);
}

async function cargarResumenGerencial() {
  const consulta = ++consultaInicio;
  const estado = document.querySelector('#estado-inicio');
  estado.textContent = 'Cargando resumen…';
  try {
    const [panel, proyectos] = await Promise.all([
      datosApi('/api/reportes/panel'), datosApi('/api/reportes/proyectos')
    ]);
    if (consulta !== consultaInicio) return;
    mostrarIndicadores(document.querySelector('#indicadores-gerencia'), panel.filas);
    const activas = proyectos.filas.filter(([, estadoObra]) => estadoObra === 'EN_EJECUCION');
    const tabla = document.createElement('table');
    const cabecera = tabla.createTHead().insertRow();
    for (const titulo of ['Obra', 'Actividades', 'Avance']) {
      const celda = document.createElement('th');
      celda.scope = 'col';
      celda.textContent = titulo;
      cabecera.append(celda);
    }
    const cuerpo = tabla.createTBody();
    for (const [obra, , actividades, avance] of activas) {
      const fila = cuerpo.insertRow();
      for (const valor of [obra, actividades, avance + ' %']) fila.insertCell().textContent = valor;
    }
    document.querySelector('#obras-en-ejecucion').replaceChildren(activas.length ? tabla : 'No hay obras en ejecución.');
    mostrarAvanceInicio(proyectos.filas);
    estado.textContent = '';
  } catch (error) {
    if (consulta === consultaInicio) estado.textContent = error.message;
  }
}

function mostrarAvanceInicio(obras) {
  const lista = document.querySelector('#datos-avance-inicio');
  lista.replaceChildren();
  for (const [nombre, , , avance] of obras) {
    const item = document.createElement('li');
    item.textContent = nombre + ' · ' + avance + ' %';
    lista.append(item);
  }
  const canvas = document.querySelector('#grafico-avance');
  graficoInicio?.destroy();
  canvas.parentElement.hidden = !window.Chart || !obras.length;
  lista.closest('details').open = canvas.parentElement.hidden;
  if (!canvas.parentElement.hidden) {
    const visibles = [...obras].sort((a, b) => Number(b[3]) - Number(a[3])).slice(0, 8);
    graficoInicio = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: visibles.map(([nombre]) => nombre),
        datasets: [{ data: visibles.map(obra => Number(obra[3])), backgroundColor: '#26815a', borderRadius: 4 }]
      },
      options: {
        indexAxis: 'y', maintainAspectRatio: false, animation: false,
        scales: { x: { min: 0, max: 100, ticks: { callback: valor => valor + '%' } } },
        plugins: { legend: { display: false } }
      }
    });
  }
}
