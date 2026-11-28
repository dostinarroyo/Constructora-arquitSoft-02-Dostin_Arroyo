package com.constructora.modulos.materialesyalmacen.aplicacion;

import com.constructora.modulos.materialesyalmacen.dominio.Material;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface RepositorioAlmacen {
    Material crear(String nombre, String unidad);
    List<Material> listar();
    Optional<List<Material.Movimiento>> movimientos(long material);
    Optional<Material.Movimiento> registrar(long material, Material.Tipo tipo, BigDecimal cantidad,
                                            Long obra, String usuario);
}
