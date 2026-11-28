package com.constructora.modulos.materialesyalmacen.aplicacion;

import com.constructora.modulos.materialesyalmacen.dominio.Material;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;

public class GestionarAlmacen {
    private final RepositorioAlmacen almacen;
    private final LongPredicate obraExiste;

    public GestionarAlmacen(RepositorioAlmacen almacen, LongPredicate obraExiste) {
        this.almacen = almacen;
        this.obraExiste = obraExiste;
    }

    public Material crear(String nombre, String unidad) {
        return almacen.crear(texto(nombre, 150, "nombre"), texto(unidad, 30, "unidad"));
    }

    public List<Material> listar() {
        return almacen.listar();
    }

    public Optional<List<Material.Movimiento>> movimientos(long material) {
        return almacen.movimientos(material);
    }

    public Optional<Material.Movimiento> registrar(long material, Material.Tipo tipo, BigDecimal cantidad,
                                                  Long obra, String usuario) {
        if (tipo == null) throw new IllegalArgumentException("Selecciona el tipo de movimiento.");
        if (cantidad == null || cantidad.signum() <= 0 || (long) cantidad.precision() - cantidad.scale() > 15
                || cantidad.stripTrailingZeros().scale() > 3) {
            throw new IllegalArgumentException("Ingresa una cantidad positiva con hasta tres decimales.");
        }
        if (obra == null && tipo == Material.Tipo.SALIDA || obra != null && !obraExiste.test(obra)) {
            throw new IllegalArgumentException("Selecciona una obra registrada.");
        }
        return almacen.registrar(material, tipo, cantidad.setScale(3), obra, usuario);
    }

    private String texto(String valor, int maximo, String campo) {
        if (valor == null || valor.isBlank() || valor.strip().length() > maximo) {
            throw new IllegalArgumentException("Revisa el campo " + campo + ".");
        }
        return valor.strip();
    }
}
