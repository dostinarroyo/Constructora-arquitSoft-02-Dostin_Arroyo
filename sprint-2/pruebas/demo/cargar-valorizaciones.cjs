const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const { baseUrl, iniciar, encabezados } = require('../jest/sesion');

const prefijo = '/api/finanzas/gestion';
const proyectosRuta = '/api/proyectos';
const roles = ['ALMACEN', 'PERSONAL', 'GERENCIA'];
const casos = [
  { nombre: 'DEMO S3 - Biblioteca Vecinal', partida: 'Excavación de cimientos', unidad: 'm3', contractual: 40, metrado: 12, precio: 60, total: 720, estado: 'PENDIENTE' },
  { nombre: 'DEMO S3 - Centro Comunitario', partida: 'Colocación de piso cerámico', unidad: 'm2', contractual: 80, metrado: 28, precio: 45, total: 1260, estado: 'APROBADA' },
];

async function api(sesion, ruta, estado = 200, method = 'GET', datos) {
  const r = await fetch(baseUrl + ruta, {
    method, headers: { ...encabezados(sesion), 'Content-Type': 'application/json' },
    body: JSON.stringify(datos), signal: AbortSignal.timeout(30000),
  });
  assert.equal(r.status, estado, method + ' ' + ruta + ' devolvió HTTP ' + r.status);
  return r.status === 204 ? undefined : r.json();
}

async function entrar(usuario, clave) {
  const sesion = await iniciar(usuario, clave);
  assert.match(sesion.acceso.headers.get('Location') || '', /\/$/, 'Falló el acceso de ' + usuario);
  return sesion;
}

function credenciales() {
  const carpeta = join(__dirname, '../../datos');
  mkdirSync(carpeta, { recursive: true });
  const archivo = join(carpeta, 'accesos-demo-' + new URL(baseUrl).hostname + '.json');
  try {
    const cuentas = roles.map(rol => ({
      usuario: 'demo-' + rol.toLowerCase(), rol, clave: randomBytes(18).toString('base64url'),
    }));
    writeFileSync(archivo, JSON.stringify(cuentas, null, 2), { flag: 'wx', mode: 0o600 });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  console.log('Claves de las cuentas de demo guardadas en ' + archivo);
  return JSON.parse(readFileSync(archivo, 'utf8'));
}

async function prepararCuentas(admin) {
  const cuentas = await api(admin, '/api/usuarios');
  const sesiones = {};
  for (const cuenta of credenciales()) {
    const existente = cuentas.find(item => item.usuario === cuenta.usuario);
    if (existente) {
      assert.equal(existente.rol, cuenta.rol, cuenta.usuario + ' tiene otro rol');
    } else {
      await api(admin, '/api/usuarios', 201, 'POST', cuenta);
    }
    sesiones[cuenta.rol] = await entrar(cuenta.usuario, cuenta.clave);
    console.log(cuenta.usuario + ' · ' + cuenta.rol + ' · sesión verificada');
  }
  return sesiones;
}

async function prepararObra(proyectos, finanzas, gerencia, caso) {
  const obras = await api(proyectos, proyectosRuta);
  const obra = obras.find(item => item.nombre === caso.nombre)
    || await api(proyectos, proyectosRuta, 201, 'POST', { nombre: caso.nombre });
  const ruta = prefijo + '/obras/' + obra.id;
  const lista = prefijo + '/valorizaciones';
  const inicio = '2026-11-01';
  const fin = '2026-11-30';
  const registros = await api(finanzas, lista + '?obra=' + obra.id);
  let registro = registros.map(item => item.registro).find(item => item.inicio === inicio && item.fin === fin);
  if (!registro) {
    const actividades = proyectosRuta + '/' + obra.id + '/actividades';
    const anteriores = await api(proyectos, actividades);
    const actividad = anteriores.find(item => item.nombre === caso.partida)
      || await api(proyectos, actividades, 201, 'POST', {
        nombre: caso.partida,
        ficha: { descripcion: caso.partida, responsable: 'Residente de demostración',
          inicio, fin, partida: '01.01', unidad: caso.unidad, metradoProgramado: caso.contractual },
      });
    const partida = { actividadId: actividad.id, codigo: '01.01', descripcion: caso.partida,
      unidad: caso.unidad, contractual: caso.contractual, precio: caso.precio };
    const presupuestos = await api(finanzas, ruta + '/presupuestos');
    if (!presupuestos.versiones.length) {
      await api(finanzas, ruta + '/presupuestos', 200, 'POST', { motivo: 'Presupuesto de demostración', partidas: [partida] });
    }
    if (actividad.avance === 0) {
      await api(proyectos, actividades + '/' + actividad.id + '/avance', 200, 'PUT', {
        avance: Math.round(100 * caso.metrado / caso.contractual), fecha: '2026-11-20',
        descripcion: 'Avance del período de demostración', metrado: caso.metrado,
      });
    }
    const ficha = await api(finanzas, lista, 201, 'POST', { obra: obra.id, inicio, fin });
    registro = ficha.cuenta.registro;
  }
  assert.equal(registro.detalle.total, caso.total, 'Importe incorrecto en ' + caso.nombre);
  const expediente = lista + '/' + registro.id;
  if (registro.estado === 'BORRADOR') {
    await api(finanzas, expediente + '/enviar', 200, 'POST');
  }
  let ficha = await api(gerencia, expediente);
  if (caso.estado === 'APROBADA' && ficha.cuenta.registro.estado === 'PENDIENTE') {
    await api(gerencia, expediente + '/resolver', 200, 'POST', { accion: 'APROBAR' });
    ficha = await api(gerencia, expediente);
  }
  assert.equal(ficha.cuenta.registro.estado, caso.estado);
  console.log(caso.nombre + ' · obra #' + obra.id + ' · expediente #' + registro.id
    + ' · ' + caso.estado + ' · S/ ' + caso.total);
}

async function principal() {
  assert.equal(process.argv[2], baseUrl, 'Indica expresamente la URL de la demo');
  const claves = await new Promise((resolve, reject) => {
    process.stdin.setEncoding('utf8');
    process.stdin.once('data', resolve);
    process.stdin.once('error', reject);
  });
  process.stdin.pause();
  const [adminClave, proyectosClave, finanzasClave] = claves.trim().split(/\s+/);
  assert.ok(adminClave && proyectosClave && finanzasClave, 'Faltan las tres claves de acceso');
  const admin = await entrar('admin', adminClave);
  const proyectos = await entrar('proyectos', proyectosClave);
  const finanzas = await entrar('finanzas', finanzasClave);
  const sesiones = await prepararCuentas(admin);
  for (const caso of casos) await prepararObra(proyectos, finanzas, sesiones.GERENCIA, caso);
}

principal().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
