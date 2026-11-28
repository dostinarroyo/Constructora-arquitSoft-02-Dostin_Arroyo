package com.constructora.modulos.materialesyalmacen.aplicacion;

import com.constructora.modulos.materialesyalmacen.dominio.Material;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface RepositorioAlmacen {
    Material crear(String nombre, String unidad, Material.Ficha ficha);
    Optional<Material> editar(long material, String nombre, String unidad, Material.Ficha ficha);
    boolean archivar(long material, String actor, String motivo);
    List<Material> listar();
    Optional<List<Material.Movimiento>> movimientos(long material);
    List<Material.Movimiento> kardex(Long obra);
    Optional<Material.Movimiento> registrar(long material, Material.Tipo tipo, BigDecimal cantidad,
                                            Long obra, String usuario, Material.Operacion operacion);
}
