package com.constructora.modulos.finanzas.aplicacion.puerto.salida;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion.Resultado;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import static com.constructora.modulos.finanzas.dominio.ExpedienteFinanciero.*;

public interface RepositorioExpedientes {
    record Historico(long id, Resultado valorizacion) {}
    void contrato(long obra, long version, List<Partida> partidas);
    List<Partida> partidas(long obra, long version);
    Optional<BigDecimal> importeContractual(long obra);
    List<Registro> registros(Long obra);
    Optional<Registro> buscar(long id);
    long crear(Registro registro);
    void actualizar(Registro registro);
    void liberar(long expediente);
    void reservar(long expediente, List<Long> eventos);
    Set<Long> reservados(long obra, Long excepto);
    void auditar(long id, Auditoria auditoria);
    List<Auditoria> auditoria(long id);
    List<Pago> pagos(Long expediente);
    void pagar(Pago pago);
    void clasificar(long obra, Egreso gasto);
    List<Egreso> gastos(long obra);
    List<Historico> historicos();
}
