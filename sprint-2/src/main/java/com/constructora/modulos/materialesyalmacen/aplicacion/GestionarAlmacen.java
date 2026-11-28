package com.constructora.modulos.materialesyalmacen.aplicacion;

import com.constructora.modulos.materialesyalmacen.dominio.Material;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.function.LongPredicate;
import java.util.function.BiPredicate;
import static com.constructora.modulos.materialesyalmacen.dominio.Material.*;

public class GestionarAlmacen {
    private final RepositorioAlmacen almacen;
    private final LongPredicate obraOperable;
    private final BiPredicate<Long, Long> actividadVigente;

    public GestionarAlmacen(RepositorioAlmacen almacen, LongPredicate obraOperable, BiPredicate<Long, Long> actividadVigente) {
        this.almacen = almacen;
        this.obraOperable = obraOperable;
        this.actividadVigente = actividadVigente;
    }

    public Material crear(String nombre, String unidad, Ficha ficha) {
        return almacen.crear(texto(nombre, 150, true), validarUnidad(unidad, ficha), ficha);
    }

    public Optional<Material> editar(long id, String nombre, String unidad, Ficha ficha) {
        if (ficha == null) throw new IllegalArgumentException("Completa la ficha del material.");
        return almacen.editar(id, texto(nombre, 150, true), validarUnidad(unidad, ficha), ficha);
    }

    public boolean archivar(long id, String actor, String motivo) {
        return almacen.archivar(id, actor, texto(motivo, 1000, true));
    }

    public List<Material> listar() { return almacen.listar(); }
    public Optional<List<Movimiento>> movimientos(long id) { return almacen.movimientos(id); }
    public List<Movimiento> kardex(Long obra) { return almacen.kardex(obra); }

    public Optional<Movimiento> registrar(long material, Tipo tipo, BigDecimal cantidad,
                                           Long obra, String usuario, Operacion dato) {
        if (tipo == null || cantidad == null || cantidad.signum() <= 0)
            throw new IllegalArgumentException("Selecciona el tipo e ingresa una cantidad positiva.");
        if ((obra == null && tipo == Tipo.SALIDA) || (obra != null && !obraOperable.test(obra)))
            throw new IllegalArgumentException("Selecciona una obra vigente.");
        LocalDate hoy = LocalDate.now(ZoneId.of("America/Lima"));
        if (dato == null) dato = new Operacion(hoy, tipo == Tipo.SALIDA ? Motivo.ENTREGA : Motivo.OTRO,
                null, null, null, null, null);
        else dato = validarOperacion(tipo, obra, dato, hoy);
        return almacen.registrar(material, tipo, numero(cantidad, 15, 3, true), obra, usuario, dato);
    }

    private Operacion validarOperacion(Tipo tipo, Long obra, Operacion dato, LocalDate hoy) {
        var motivo = dato.motivo();
        if (motivo == null || dato.fechaOperacion() == null || dato.fechaOperacion().isAfter(hoy))
            throw new IllegalArgumentException("Indica un motivo y una fecha de operación válida.");
        if (tipo == Tipo.ENTRADA && motivo == Motivo.ENTREGA || tipo == Tipo.SALIDA
                && motivo != Motivo.ENTREGA && motivo != Motivo.AJUSTE)
            throw new IllegalArgumentException("El motivo no corresponde al tipo de movimiento.");
        if (motivo == Motivo.DEVOLUCION && obra == null)
            throw new IllegalArgumentException("Selecciona la obra que devuelve el material.");
        if (dato.actividadId() != null && (obra == null || !actividadVigente.test(obra, dato.actividadId())))
            throw new IllegalArgumentException("Selecciona una actividad vigente de la obra.");
        boolean ajuste = motivo == Motivo.AJUSTE;
        return new Operacion(dato.fechaOperacion(), motivo, dato.actividadId(),
                texto(dato.contraparte(), 150, tipo == Tipo.SALIDA && !ajuste),
                numero(dato.costoUnitario(), 14, 4, false), texto(dato.documento(), 120, ajuste),
                texto(dato.observaciones(), 1000, ajuste || motivo == Motivo.OTRO));
    }

    private String validarUnidad(String unidad, Ficha ficha) {
        String medida = texto(unidad, 30, true);
        if (ficha != null && discreta(medida) && ficha.minimo().stripTrailingZeros().scale() > 0)
            throw new IllegalArgumentException("El stock mínimo debe ser entero para esta unidad.");
        return medida;
    }
}
