function mostrarImporte(importe) {
  const [entero, fraccion = ''] = importe.split('.');
  return 'S/ ' + entero + '.' + fraccion.padEnd(2, '0');
}

if (typeof module !== 'undefined') {
  module.exports = { mostrarImporte };
}
