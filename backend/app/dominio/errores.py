"""Errores del dominio independientes del transporte HTTP."""


class ErrorDeDominio(Exception):
    codigo: str = "error_dominio"
    mensaje: str = "Ocurrió un error al procesar la solicitud."
    campo: str | None = None

    def __init__(
        self,
        mensaje: str | None = None,
        *,
        campo: str | None = None,
        codigo: str | None = None,
    ) -> None:
        self.mensaje = mensaje if mensaje is not None else type(self).mensaje
        self.campo = campo
        self.codigo = codigo if codigo is not None else type(self).codigo
        super().__init__(self.mensaje)


class SinSesion(ErrorDeDominio):
    codigo = "sin_sesion"
    mensaje = "Debes iniciar sesión para continuar."


class SinPermiso(ErrorDeDominio):
    codigo = "sin_permiso"
    mensaje = "No tienes permiso para realizar esta acción."


class NoEncontrado(ErrorDeDominio):
    codigo = "no_encontrado"
    mensaje = "No se encontró el recurso solicitado."


class ConflictoDeEstado(ErrorDeDominio):
    codigo = "conflicto_de_estado"
    mensaje = "La acción no es válida en el estado actual."


class DatoInvalido(ErrorDeDominio):
    codigo = "dato_invalido"
    mensaje = "Los datos enviados no son válidos."


class ArchivoMuyGrande(ErrorDeDominio):
    codigo = "archivo_muy_grande"
    mensaje = "El archivo supera el tamaño máximo permitido."


class DemasiadosIntentos(ErrorDeDominio):
    codigo = "demasiados_intentos"
    mensaje = "Demasiados intentos. Intenta nuevamente más tarde."


class RepositorioNoVisible(DatoInvalido):
    codigo = "repositorio_no_visible"
    mensaje = "No podemos ver ese repositorio. Revisa la dirección, que sea público y que tenga código."


class EntregaRechazada(ErrorDeDominio):
    codigo = "entrega_rechazada"
    mensaje = "SkillProof no aceptó la entrega."


class EvaluadorNoDisponible(ErrorDeDominio):
    codigo = "evaluador_no_disponible"
    mensaje = "SkillProof no responde."
