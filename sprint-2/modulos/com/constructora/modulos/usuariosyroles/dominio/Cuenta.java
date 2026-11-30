package com.constructora.modulos.usuariosyroles.dominio;

public record Cuenta(String usuario, String hash, Rol rol, boolean activa, long revision) {
    public enum Rol {
        ADMINISTRADOR, GERENCIA, PROYECTOS, ALMACEN, PERSONAL, FINANZAS, REVISION;

        public boolean vigente() {
            return this != REVISION;
        }
    }

    public boolean habilitada() {
        return activa && rol.vigente();
    }
}
