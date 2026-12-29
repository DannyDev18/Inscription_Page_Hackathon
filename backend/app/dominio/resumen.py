"""Lo que ve cada persona al entrar al panel y el registro de cambios."""

from app.dominio.acceso import Sesion, exigir, exigir_organizador
from app.dominio.entrega import parece_ejemplo, se_entrega_fuera
from app.dominio.equipo import juntar_espacios
from app.dominio.puertos import Fila, Recursos

POR_PAGINA = 50


def ver_resumen(r: Recursos, quien: Sesion | None) -> Fila:
    """Cada parte sale solo si la persona tiene el permiso de esa sección."""
    exigir_organizador(quien)
    puede = quien.permisos
    with r.bd as bd:
        textos = bd.contenido() if "contenido" in puede else []
        publicos = [t for t in textos if t["publico"]]
        return {
            "totales": bd.totales() if "ver_equipos" in puede else None,
            "entregas": len(bd.ultimas_entregas())
            if "entregas" in puede and not se_entrega_fuera(bd)
            else None,
            "textos_pendientes": sum(not t["confirmado"] for t in publicos),
            "textos_de_ejemplo": [
                t["etiqueta"] for t in publicos if t["confirmado"] and parece_ejemplo(t["valor"])
            ],
            "roles_sin_codigo": [
                rol["nombre"]
                for rol in (bd.roles() if "cuentas" in puede else [])
                if not rol["segundo_factor"] and {"cuentas", "revisar_pagos"} & set(rol["permisos"])
            ],
            "correos_probados": bd.salio_algun_correo(),
            "movimientos": bd.auditoria("", 8, 0) if "auditoria" in puede else [],
        }


def ver_auditoria(r: Recursos, quien: Sesion | None, buscar: str = "", pagina: int = 1) -> Fila:
    exigir(quien, "auditoria")
    with r.bd as bd:
        filas = bd.auditoria(juntar_espacios(buscar), POR_PAGINA, (pagina - 1) * POR_PAGINA)
    encontrados = filas[0]["encontrados"] if filas else 0
    return {"movimientos": filas, "encontrados": encontrados, "por_pagina": POR_PAGINA}
