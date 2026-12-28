"""PostgreSQL: conexión, sonda y todas las consultas."""

import json
from collections.abc import Sequence
from typing import Any, Literal

from sqlalchemy import Connection, Engine, create_engine, text
from sqlalchemy.exc import DataError, IntegrityError

from app.dominio.errores import ConflictoDeEstado, NoEncontrado
from app.dominio.fases import Evento

Fila = dict[str, Any]

REPETIDOS = {
    "equipos_nombre_norm_key": ("nombre_repetido", "Ya hay un equipo con ese nombre. Prueba otro.", "nombre"),
    "equipos_lider_correo_key": ("correo_repetido", "Ese correo ya tiene un equipo.", "lider_correo"),
    "equipos_codigo_key": ("intenta_de_nuevo", "No pudimos guardar. Intenta de nuevo.", None),
    "organizadores_correo_key": ("correo_repetido", "Ya hay una cuenta con ese correo.", "correo"),
    "roles_nombre_key": ("nombre_repetido", "Ya hay un rol con ese nombre.", "nombre"),
    "comprobante_activo": ("ya_enviado", "Tu equipo ya tiene un comprobante enviado.", None),
}

EQUIPO = """
    e.id::text as id, e.codigo, e.nombre, e.universidad, e.semestre, e.lider_nombre, e.lider_correo,
    e.lider_celular, e.estado::text as estado, e.creado_en, e.actualizado_en
"""
COMPROBANTE = """
    c.id::text as id, c.equipo_id::text as equipo_id, c.ruta, c.tipo_mime, c.tamano_bytes, c.sha256,
    c.numero, c.numero_norm, c.fecha_pago,
    c.estado::text as estado, c.motivo_rechazo, c.subido_en, c.revisado_en,
    (select nombre from organizadores o where o.id = c.revisado_por) as revisado_por
"""
ENTREGA = """
    n.id::text as id, n.version, n.repositorio_url, n.proyecto_url, n.presentacion_url,
    n.presentacion_ruta is not null as tiene_pdf, n.entregado_en, n.revisado_en, n.notas
"""

ORDENES = {
    "prioridad": """array_position(array['en_revision','pendiente','rechazada','confirmada'], e.estado::text),
                    coalesce(u.subido_en, e.creado_en)""",
    "nombre": "e.nombre_norm",
    "recientes": "e.creado_en desc",
    "antiguos": "e.creado_en",
    "codigo": "e.codigo",
    "universidad": "e.universidad, e.nombre_norm",
}


def _patron(buscar: str) -> str:
    return "%" + "".join(f"\\{c}" if c in "%_\\" else c for c in buscar) + "%"


def crear_motor(url: str) -> Engine:
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        hide_parameters=True,  # los errores de SQL no deben llevar datos personales a los registros
        connect_args={"connect_timeout": 3},
    )


class SondaBase:
    nombre = "base"

    def __init__(self, motor: Engine) -> None:
        self._motor = motor

    def comprobar(self) -> None:
        with self._motor.connect() as conexion:
            conexion.execute(text("SELECT 1"))


class Almacen:
    """`with almacen as bd:` es una transacción: se guarda todo o no se guarda nada."""

    def __init__(self, motor: Engine) -> None:
        self._motor = motor
        self._cx: Connection

    def __enter__(self) -> "Almacen":
        self._abierta = self._motor.begin()
        self._cx = self._abierta.__enter__()
        return self

    def __exit__(self, *error: Any) -> None:
        self._abierta.__exit__(*error)

    def _ejecutar(self, sql: str, **datos: Any):
        try:
            return self._cx.execute(text(sql), datos)
        except IntegrityError as error:
            restriccion = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
            if restriccion not in REPETIDOS:
                raise
            codigo, mensaje, campo = REPETIDOS[restriccion]
            raise ConflictoDeEstado(mensaje, campo=campo, codigo=codigo) from None
        except DataError:  # por ejemplo, un identificador que no es un UUID
            raise NoEncontrado() from None

    def _todos(self, sql: str, **datos: Any) -> list[Fila]:
        return [dict(fila) for fila in self._ejecutar(sql, **datos).mappings()]

    def _uno(self, sql: str, **datos: Any) -> Fila | None:
        fila = self._ejecutar(sql, **datos).mappings().first()
        return dict(fila) if fila else None

    def _valor(self, sql: str, **datos: Any) -> Any:
        return self._ejecutar(sql, **datos).scalar()

    def _hecho(self, sql: str, **datos: Any) -> bool:
        return self._ejecutar(sql, **datos).rowcount == 1

    # --- Evento ---

    def evento(self) -> Evento | None:
        fila = self._uno(
            """select inscripcion_abre, inscripcion_cierra, inicia, entrega_cierra, termina,
                      costo_centavos, max_integrantes, min_integrantes from evento"""
        )
        return Evento(**fila) if fila else None

    def guardar_evento(self, evento: Evento) -> None:
        datos = evento.como_dict()
        columnas = ", ".join(datos)
        self._ejecutar(
            f"""insert into evento ({columnas}) values ({", ".join(f":{c}" for c in datos)})
                on conflict (id) do update set {", ".join(f"{c} = excluded.{c}" for c in datos)}""",  # noqa: S608
            **datos,
        )

    # --- Parámetros y textos ---

    def lista_parametros(self) -> list[Fila]:
        return self._todos(
            """select clave, valor, minimo, maximo, descripcion, unidad, grupo
               from parametros order by orden, clave"""
        )

    def parametros(self) -> dict[str, int]:
        return {fila["clave"]: fila["valor"] for fila in self._todos("select clave, valor from parametros")}

    def guardar_parametro(self, clave: str, valor: int) -> None:
        self._ejecutar("update parametros set valor = :valor where clave = :clave", clave=clave, valor=valor)

    def lista_integracion(self) -> list[Fila]:
        return self._todos(
            """select clave, valor, formato, marcador, grupo, etiqueta, ayuda, maximo
               from integracion order by orden, clave"""
        )

    def integracion(self) -> dict[str, str]:
        return {fila["clave"]: fila["valor"] for fila in self._todos("select clave, valor from integracion")}

    def guardar_integracion(self, clave: str, valor: str) -> None:
        self._ejecutar("update integracion set valor = :valor where clave = :clave", clave=clave, valor=valor)

    def contenido(self) -> list[Fila]:
        return self._todos(
            """select clave, etiqueta, formato, valor, confirmado, grupo, publico, maximo, ayuda, columnas
               from contenido order by orden"""
        )

    def textos(self) -> dict[str, str]:
        return {fila["clave"]: fila["valor"] for fila in self.contenido()}

    def textos_confirmados(self) -> dict[str, str]:
        return {
            fila["clave"]: fila["valor"]
            for fila in self.contenido()
            if fila["confirmado"] and fila["clave"] != "motivos_rechazo"  # solo para quien revisa pagos
        }

    def guardar_contenido(self, clave: str, valor: str, confirmado: bool) -> None:
        self._ejecutar(
            "update contenido set valor = :valor, confirmado = :confirmado where clave = :clave",
            clave=clave,
            valor=valor,
            confirmado=confirmado,
        )

    def guardar_version(self, anterior: Fila, quien: str, ahora: Any) -> None:
        """Lo que decía antes, quién lo cambió y cuándo."""
        self._ejecutar(
            """insert into contenido_historial (clave, valor, confirmado, organizador_id, creado_en)
               values (:clave, :valor, :confirmado, :quien, :ahora)""",
            clave=anterior["clave"],
            valor=anterior["valor"],
            confirmado=anterior["confirmado"],
            quien=quien,
            ahora=ahora,
        )

    def versiones(self, clave: str) -> list[Fila]:
        return self._todos(
            """select h.id, h.valor, h.confirmado, h.creado_en, o.nombre as quien
               from contenido_historial h left join organizadores o on o.id = h.organizador_id
               where h.clave = :clave order by h.id desc limit 30""",
            clave=clave,
        )

    def crear_imagen(self, imagen_id: str, ruta: str, tipo: str, tamano: int, quien: str) -> None:
        self._ejecutar(
            """insert into imagenes (id, ruta, tipo_mime, tamano_bytes, subida_por)
               values (:id, :ruta, :tipo, :tamano, :quien)""",
            id=imagen_id,
            ruta=ruta,
            tipo=tipo,
            tamano=tamano,
            quien=quien,
        )

    def imagen(self, imagen_id: str) -> Fila | None:
        return self._uno("select ruta, tipo_mime from imagenes where id = :id", id=imagen_id)

    # --- Acceso ---

    def bloquear_accesos(self) -> None:
        """Un cambio de cuentas o roles a la vez, para no quedarse sin nadie que las gestione."""
        self._ejecutar("select pg_advisory_xact_lock(7201)")

    def roles(self) -> list[Fila]:
        return self._todos(
            """select r.id, r.nombre, r.segundo_factor, r.protegido,
                      (select count(*) from organizadores o where o.rol = r.id) as cuentas,
                      array(select permiso_id from roles_permisos p
                            where p.rol_id = r.id order by 1) as permisos
               from roles r order by r.nombre"""
        )

    def permisos(self) -> list[Fila]:
        return self._todos("select id, descripcion, grupo, requiere from permisos order by orden, id")

    def rol_con_permiso(self, permiso: str) -> str:
        return self._valor(
            "select rol_id from roles_permisos where permiso_id = :permiso order by rol_id limit 1",
            permiso=permiso,
        )

    def hay_quien_pueda(self, permiso: str) -> bool:
        return bool(
            self._valor(
                """select 1 from organizadores o join roles_permisos p on p.rol_id = o.rol
                   where o.activo and not o.pendiente and p.permiso_id = :permiso limit 1""",
                permiso=permiso,
            )
        )

    def salio_algun_correo(self) -> bool:
        return bool(self._valor("select 1 from correos where enviado_en is not null limit 1"))

    def guardar_rol(self, rol_id: str, nombre: str, permisos: list[str], segundo_factor: bool) -> None:
        self._ejecutar(
            """insert into roles (id, nombre, segundo_factor) values (:id, :nombre, :factor)
               on conflict (id) do update
               set nombre = excluded.nombre, segundo_factor = excluded.segundo_factor""",
            id=rol_id,
            nombre=nombre,
            factor=segundo_factor,
        )
        self._ejecutar("delete from roles_permisos where rol_id = :id", id=rol_id)
        self._ejecutar(
            """insert into roles_permisos (rol_id, permiso_id)
               select :id, unnest(cast(:permisos as text[]))""",
            id=rol_id,
            permisos=permisos,
        )

    def mover_cuentas(self, rol_id: str, nuevo: str) -> None:
        self._ejecutar("update organizadores set rol = :nuevo where rol = :id", id=rol_id, nuevo=nuevo)

    def borrar_rol(self, rol_id: str) -> None:
        self._ejecutar("delete from roles where id = :id", id=rol_id)

    def organizador_por_correo(self, correo: str) -> Fila | None:
        return self._uno(
            """select o.*, r.segundo_factor from organizadores o join roles r on r.id = o.rol
               where o.correo = :correo""",
            correo=correo,
        )

    def organizador(self, organizador_id: str) -> Fila | None:
        return self._uno("select * from organizadores where id = :id", id=organizador_id)

    def organizadores(self) -> list[Fila]:
        return self._todos(
            """select o.id::text as id, o.correo, o.nombre, o.rol, o.activo, o.pendiente, o.creado_en,
                      (select max(b.creado_en) from bitacora b
                       where b.organizador_id = o.id and b.accion = 'ingresar') as ultimo_acceso
               from organizadores o order by o.nombre, o.creado_en"""
        )

    def crear_organizador(
        self, correo: str, nombre: str, clave_hash: str, rol: str, pendiente: bool = False
    ) -> str:
        return self._valor(
            """insert into organizadores (correo, nombre, clave_hash, rol, pendiente, debe_cambiar_clave)
               values (:correo, :nombre, :clave_hash, :rol, :pendiente, not :pendiente) returning id::text""",
            correo=correo,
            nombre=nombre,
            clave_hash=clave_hash,
            rol=rol,
            pendiente=pendiente,
        )

    def actualizar_organizador(self, organizador_id: str, **cambios: Any) -> None:
        permitidas = {"nombre", "rol", "activo", "clave_hash", "debe_cambiar_clave", "pendiente"}
        columnas = ", ".join(f"{c} = :{c}" for c in cambios if c in permitidas)
        self._ejecutar(f"update organizadores set {columnas} where id = :id", id=organizador_id, **cambios)  # noqa: S608

    def crear_codigo(self, codigo_id: str, correo: str, huella: str, vence: Any, ahora: Any) -> None:
        self._ejecutar(
            """insert into codigos_acceso (id, correo, codigo_hash, vence_en, creado_en)
               values (:id, :correo, :huella, :vence, :ahora)""",
            id=codigo_id,
            correo=correo,
            huella=huella,
            vence=vence,
            ahora=ahora,
        )

    def ultimo_codigo(self, correo: str) -> Fila | None:
        return self._uno(
            "select * from codigos_acceso where correo = :correo order by creado_en desc limit 1 for update",
            correo=correo,
        )

    def codigo_vigente(self, codigo_id: str, ahora: Any) -> bool:
        return bool(
            self._valor(
                "select 1 from codigos_acceso where id = :id and vence_en > :ahora and usado_en is null",
                id=codigo_id,
                ahora=ahora,
            )
        )

    def sumar_intento(self, codigo_id: Any) -> None:
        self._ejecutar("update codigos_acceso set intentos = intentos + 1 where id = :id", id=codigo_id)

    def usar_codigo(self, codigo_id: Any, ahora: Any) -> None:
        self._ejecutar(
            "update codigos_acceso set usado_en = :ahora where id = :id", id=codigo_id, ahora=ahora
        )

    def crear_enlace(self, enlace_id: str, organizador_id: str, vence: Any, ahora: Any) -> None:
        self._ejecutar(
            """insert into enlaces_clave (id, organizador_id, vence_en, creado_en)
               values (:id, :organizador_id, :vence, :ahora)""",
            id=enlace_id,
            organizador_id=organizador_id,
            vence=vence,
            ahora=ahora,
        )

    def enlace(self, enlace_id: str, ahora: Any) -> Fila | None:
        """Bloqueado hasta terminar, para que dos envíos a la vez no usen el mismo enlace."""
        return self._uno(
            """select l.organizador_id::text as organizador_id, o.nombre, o.correo
               from enlaces_clave l join organizadores o on o.id = l.organizador_id
               where l.id = :id and l.vence_en > :ahora and o.activo for update of l""",
            id=enlace_id,
            ahora=ahora,
        )

    def borrar_enlaces(self, organizador_id: str) -> None:
        self._ejecutar("delete from enlaces_clave where organizador_id = :id", id=organizador_id)

    def crear_sesion(
        self,
        huella: str,
        vence: Any,
        ahora: Any,
        *,
        organizador_id: str | None = None,
        lider_correo: str | None = None,
    ) -> None:
        self._ejecutar(
            """insert into sesiones (token_hash, organizador_id, lider_correo, vence_en, usada_en)
               values (:huella, :organizador_id, :lider_correo, :vence, :ahora)""",
            huella=huella,
            organizador_id=organizador_id,
            lider_correo=lider_correo,
            vence=vence,
            ahora=ahora,
        )

    def sesion(self, huella: str, ahora: Any) -> Fila | None:
        return self._uno(
            """select s.lider_correo, s.organizador_id::text as organizador_id, s.usada_en, o.correo,
                      o.nombre, o.rol, o.debe_cambiar_clave,
                      (select nombre from roles r where r.id = o.rol) as rol_nombre,
                      array(select permiso_id from roles_permisos p where p.rol_id = o.rol) as permisos
               from sesiones s left join organizadores o on o.id = s.organizador_id
               where s.token_hash = :huella and s.vence_en > :ahora
                 and (s.organizador_id is null or (o.activo and s.usada_en > cast(:ahora as timestamptz)
                      - make_interval(mins => (select valor from parametros
                                               where clave = 'sesion_inactividad_minutos'))))""",
            huella=huella,
            ahora=ahora,
        )

    def usar_sesion(self, huella: str, ahora: Any) -> None:
        self._ejecutar(
            "update sesiones set usada_en = :ahora where token_hash = :huella", huella=huella, ahora=ahora
        )

    def borrar_sesion(self, huella: str) -> None:
        self._ejecutar("delete from sesiones where token_hash = :huella", huella=huella)

    def borrar_sesiones(
        self, *, organizador_id: str | None = None, lider_correo: str | None = None, excepto: str = ""
    ) -> None:
        self._ejecutar(
            """delete from sesiones where token_hash <> :excepto
               and (organizador_id = cast(:organizador_id as uuid)
                    or lider_correo = cast(:correo as text))""",
            organizador_id=organizador_id,
            correo=lider_correo,
            excepto=excepto,
        )

    # --- Equipos ---

    def nombre_ocupado(self, norma: str, excepto: str | None = None) -> bool:
        return bool(
            self._valor(
                """select 1 from equipos where nombre_norm = :norma
                   and id is distinct from cast(:excepto as uuid)""",
                norma=norma,
                excepto=excepto,
            )
        )

    def codigo_ocupado(self, codigo: str) -> bool:
        return bool(self._valor("select 1 from equipos where codigo = :codigo", codigo=codigo))

    def equipo(self, equipo_id: str) -> Fila | None:
        return self._uno(f"select {EQUIPO} from equipos e where e.id = :id", id=equipo_id)  # noqa: S608

    def equipo_de(self, correo: str, bloquear: bool = False) -> Fila | None:
        candado = "for update" if bloquear else ""
        return self._uno(
            f"select {EQUIPO} from equipos e where e.lider_correo = :correo {candado}",  # noqa: S608
            correo=correo,
        )

    def crear_equipo(self, codigo: str, norma: str, correo: str, datos: Any, ahora: Any) -> str:
        return self._valor(
            """insert into equipos (codigo, nombre, nombre_norm, universidad, semestre, lider_nombre,
                                    lider_correo, lider_celular, creado_en, actualizado_en)
               values (:codigo, :nombre, :norma, :universidad, :semestre, :lider, :correo, :celular,
                       :ahora, :ahora) returning id::text""",
            codigo=codigo,
            nombre=datos.nombre,
            norma=norma,
            universidad=datos.universidad,
            semestre=datos.semestre,
            lider=datos.lider_nombre,
            correo=correo,
            celular=datos.lider_celular,
            ahora=ahora,
        )

    def actualizar_equipo(self, equipo_id: str, norma: str, datos: Any, ahora: Any) -> None:
        self._ejecutar(
            """update equipos set nombre = :nombre, nombre_norm = :norma, universidad = :universidad,
                   semestre = :semestre, lider_nombre = :lider, lider_celular = :celular,
                   actualizado_en = :ahora where id = :id""",
            id=equipo_id,
            nombre=datos.nombre,
            norma=norma,
            universidad=datos.universidad,
            semestre=datos.semestre,
            lider=datos.lider_nombre,
            celular=datos.lider_celular,
            ahora=ahora,
        )

    def cambiar_correo(self, equipo_id: str, correo: str) -> None:
        self._ejecutar(
            "update equipos set lider_correo = :correo where id = :id", id=equipo_id, correo=correo
        )

    def cambiar_estado(self, equipo_id: str, desde: str, hasta: str) -> bool:
        return self._hecho(
            "update equipos set estado = :hasta, actualizado_en = now() where id = :id and estado = :desde",
            id=equipo_id,
            desde=desde,
            hasta=hasta,
        )

    def integrantes(self, equipo_id: str) -> list[str]:
        filas = self._todos(
            "select nombre from integrantes where equipo_id = :id order by orden", id=equipo_id
        )
        return [fila["nombre"] for fila in filas]

    def integrantes_por_equipo(self) -> dict[str, list[str]]:
        todos: dict[str, list[str]] = {}
        for fila in self._todos(
            "select equipo_id::text as id, nombre from integrantes order by equipo_id, orden"
        ):
            todos.setdefault(fila["id"], []).append(fila["nombre"])
        return todos

    def guardar_integrantes(self, equipo_id: str, nombres: Sequence[str]) -> None:
        self._ejecutar("delete from integrantes where equipo_id = :id", id=equipo_id)
        for orden, nombre in enumerate(nombres, start=2):
            self._ejecutar(
                "insert into integrantes (equipo_id, orden, nombre) values (:id, :orden, :nombre)",
                id=equipo_id,
                orden=orden,
                nombre=nombre,
            )

    def aceptar(self, equipo_id: str, tipo: str, version: str, ahora: Any) -> None:
        self._ejecutar(
            """insert into aceptaciones (equipo_id, tipo, version_texto, aceptado_en)
               values (:id, :tipo, :version, :ahora)""",
            id=equipo_id,
            tipo=tipo,
            version=version,
            ahora=ahora,
        )

    def aceptacion(self, equipo_id: str) -> Fila | None:
        return self._uno(
            """select version_texto as version, aceptado_en from aceptaciones
               where equipo_id = :id order by aceptado_en desc limit 1""",
            id=equipo_id,
        )

    def borrar_equipo(self, equipo_id: str, correo: str) -> None:
        self._ejecutar("delete from equipos where id = :id", id=equipo_id)
        self._ejecutar("delete from correos where para = :correo", correo=correo)
        self._ejecutar("delete from codigos_acceso where correo = :correo", correo=correo)

    def totales(self) -> dict[str, int]:
        filas = self._todos("select estado::text as estado, count(*) as total from equipos group by estado")
        return {fila["estado"]: fila["total"] for fila in filas}

    def listar_equipos(
        self,
        buscar: str,
        estado: str | None,
        orden: str = "prioridad",
        limite: int | None = None,
        desde: int = 0,
    ) -> list[Fila]:
        filtro = "and e.estado = :estado" if estado else ""
        return self._todos(
            f"""select {EQUIPO}, u.subido_en, count(*) over () as encontrados,
                       (select count(*) from integrantes i where i.equipo_id = e.id) + 1 as personas,
                       coalesce(exists (select 1 from comprobantes o where o.equipo_id <> e.id
                                        and (o.sha256 = u.sha256 or o.numero_norm = u.numero_norm)),
                                false) as repetido
                from equipos e
                left join lateral (select subido_en, sha256, numero_norm from comprobantes c
                                   where c.equipo_id = e.id order by subido_en desc limit 1) u on true
                where concat_ws(' ', e.nombre, e.nombre_norm, e.codigo, e.lider_nombre, e.lider_correo,
                                e.universidad) ilike :patron {filtro}
                order by {ORDENES[orden]}, e.id limit cast(:limite as integer) offset :desde""",  # noqa: S608
            patron=_patron(buscar),
            limite=limite,
            desde=desde,
            **({"estado": estado} if estado else {}),
        )

    # --- Comprobantes ---

    def comprobantes_de(self, equipo_id: str) -> list[Fila]:
        return self._todos(
            f"select {COMPROBANTE} from comprobantes c where c.equipo_id = :id order by c.subido_en desc",  # noqa: S608
            id=equipo_id,
        )

    def comprobante(self, comprobante_id: str) -> Fila | None:
        return self._uno(f"select {COMPROBANTE} from comprobantes c where c.id = :id", id=comprobante_id)  # noqa: S608

    def crear_comprobante(
        self,
        equipo_id: str,
        ruta: str,
        tipo: str,
        tamano: int,
        sha256: str,
        numero: str,
        numero_norm: str,
        fecha_pago: Any,
        ahora: Any,
    ) -> str:
        return self._valor(
            """insert into comprobantes (equipo_id, ruta, tipo_mime, tamano_bytes, sha256, numero,
                                         numero_norm, fecha_pago, subido_en)
               values (:equipo_id, :ruta, :tipo, :tamano, :sha256, :numero, :numero_norm, :fecha_pago, :ahora)
               returning id::text""",
            equipo_id=equipo_id,
            ruta=ruta,
            tipo=tipo,
            tamano=tamano,
            sha256=sha256,
            numero=numero,
            numero_norm=numero_norm,
            fecha_pago=fecha_pago,
            ahora=ahora,
        )

    def resolver_comprobante(
        self, comprobante_id: str, estado: str, quien: str, ahora: Any, motivo: str | None = None
    ) -> Fila | None:
        """Solo gana quien encuentra el comprobante todavía en revisión."""
        return self._uno(
            """with resuelto as (
                   update comprobantes set estado = :estado, revisado_por = :quien, revisado_en = :ahora,
                          motivo_rechazo = :motivo
                   where id = :id and estado = 'en_revision' returning equipo_id)
               select e.id::text as id, e.nombre, e.lider_correo,
                      (select count(*) from bitacora b where b.entidad = 'comprobante'
                       and b.entidad_id = :id_texto
                       and b.accion in ('aprobar_pago', 'rechazar_pago')) as veces
               from equipos e join resuelto on resuelto.equipo_id = e.id""",
            id=comprobante_id,
            id_texto=comprobante_id,
            estado=estado,
            quien=quien,
            ahora=ahora,
            motivo=motivo,
        )

    def reabrir_comprobante(self, equipo_id: str) -> None:
        self._ejecutar(
            """update comprobantes set estado = 'en_revision', revisado_por = null, revisado_en = null
               where id = (select id from comprobantes where equipo_id = :id and estado = 'aprobado'
                           order by subido_en desc limit 1)""",
            id=equipo_id,
        )

    def repetidos(
        self, columna: Literal["sha256", "numero_norm"], valor: str | None, equipo_id: str
    ) -> list[str]:
        filas = self._todos(
            f"""select distinct e.codigo from comprobantes c join equipos e on e.id = c.equipo_id
                where c.{columna} = :valor and c.equipo_id <> :id order by e.codigo""",  # noqa: S608
            valor=valor,
            id=equipo_id,
        )
        return [fila["codigo"] for fila in filas]

    # --- Avisos y reto ---

    def avisos(self) -> list[Fila]:
        return self._todos(
            """select a.id::text as id, a.titulo, a.cuerpo, a.solo_confirmados, a.publicado_en,
                      a.programado_para, a.enviar_correo, o.nombre as autor
               from avisos a join organizadores o on o.id = a.autor_id
               order by a.publicado_en desc nulls first, a.programado_para nulls first, a.id"""
        )

    def avisos_por_publicar(self, ahora: Any) -> list[Fila]:
        return self._todos(
            """select * from avisos where programado_para <= :ahora
               order by programado_para for update skip locked""",
            ahora=ahora,
        )

    def publicar_aviso(self, aviso_id: Any, ahora: Any) -> None:
        self._ejecutar(
            "update avisos set publicado_en = :ahora, programado_para = null where id = :id",
            id=aviso_id,
            ahora=ahora,
        )

    def borrar_aviso(self, aviso_id: str) -> bool:
        return self._hecho("delete from avisos where id = :id", id=aviso_id)

    def avisos_publicados(self, *, confirmado: bool) -> list[Fila]:
        return self._todos(
            """select id::text as id, titulo, cuerpo, publicado_en from avisos
               where publicado_en is not null and (:confirmado or not solo_confirmados)
               order by publicado_en desc""",
            confirmado=confirmado,
        )

    def aviso(self, aviso_id: str) -> Fila | None:
        return self._uno("select * from avisos where id = :id", id=aviso_id)

    def crear_aviso(self, autor: str, **aviso: Any) -> str:
        return self._valor(
            """insert into avisos (titulo, cuerpo, solo_confirmados, publicado_en, programado_para,
                                   enviar_correo, autor_id)
               values (:titulo, :cuerpo, :solo_confirmados, :publicado_en, :programado_para,
                       :enviar_correo, :autor) returning id::text""",
            autor=autor,
            **aviso,
        )

    def actualizar_aviso(self, aviso_id: str, **aviso: Any) -> None:
        self._ejecutar(
            """update avisos set titulo = :titulo, cuerpo = :cuerpo, solo_confirmados = :solo_confirmados,
                      publicado_en = :publicado_en, programado_para = :programado_para,
                      enviar_correo = :enviar_correo where id = :id""",
            id=aviso_id,
            **aviso,
        )

    def reto(self) -> Fila | None:
        return self._uno("select titulo, cuerpo, liberado_en, automatico, enlaces from reto")

    def guardar_reto(self, titulo: str, cuerpo: str, enlaces: list[Fila], automatico: bool) -> None:
        self._ejecutar(
            """insert into reto (titulo, cuerpo, enlaces, automatico)
               values (:titulo, :cuerpo, cast(:enlaces as jsonb), :automatico)
               on conflict (id) do update set titulo = excluded.titulo, cuerpo = excluded.cuerpo,
                      enlaces = excluded.enlaces, automatico = excluded.automatico""",
            titulo=titulo,
            cuerpo=cuerpo,
            enlaces=json.dumps(enlaces),
            automatico=automatico,
        )

    def archivos_reto(self) -> list[Fila]:
        return self._todos(
            "select id::text as id, nombre, tipo_mime, tamano_bytes from reto_archivos order by subido_en, id"
        )

    def archivo_reto(self, archivo_id: str) -> Fila | None:
        return self._uno("select nombre, ruta, tipo_mime from reto_archivos where id = :id", id=archivo_id)

    def crear_archivo_reto(self, nombre: str, ruta: str, tipo: str, tamano: int) -> str:
        return self._valor(
            """insert into reto_archivos (nombre, ruta, tipo_mime, tamano_bytes)
               values (:nombre, :ruta, :tipo, :tamano) returning id::text""",
            nombre=nombre,
            ruta=ruta,
            tipo=tipo,
            tamano=tamano,
        )

    def borrar_archivo_reto(self, archivo_id: str) -> str | None:
        return self._valor("delete from reto_archivos where id = :id returning ruta", id=archivo_id)

    def liberar_reto(self, quien: str | None, ahora: Any) -> bool:
        return self._hecho(
            "update reto set liberado_en = :ahora, liberado_por = :quien where liberado_en is null",
            ahora=ahora,
            quien=quien,
        )

    # --- Entregas ---

    def crear_entrega(
        self,
        equipo_id: str,
        repositorio: str,
        proyecto: str | None,
        enlace: str | None,
        ruta: str | None,
        ahora: Any,
        commit: str | None = None,
    ) -> str:
        return self._valor(
            """insert into entregas (equipo_id, version, repositorio_url, proyecto_url, presentacion_url,
                                     presentacion_ruta, entregado_en, commit_sha, commit_en)
               select :id, coalesce(max(version), 0) + 1, :repositorio, cast(:proyecto as text),
                      cast(:enlace as text), cast(:ruta as text), :ahora, cast(:commit as text),
                      cast(:commit_en as timestamptz)
               from entregas where equipo_id = :id returning id::text""",
            id=equipo_id,
            repositorio=repositorio,
            proyecto=proyecto,
            enlace=enlace,
            ruta=ruta,
            ahora=ahora,
            commit=commit,
            commit_en=ahora if commit else None,
        )

    def entregas_de(self, equipo_id: str) -> list[Fila]:
        return self._todos(
            f"select {ENTREGA} from entregas n where n.equipo_id = :id order by n.version desc",  # noqa: S608
            id=equipo_id,
        )

    def ultimas_entregas(self) -> list[Fila]:
        return self._todos(
            f"""select distinct on (e.nombre, e.id) {ENTREGA}, e.id::text as equipo_id, e.nombre as equipo,
                       e.codigo, n.commit_sha, n.commit_error, v.estado as evaluacion_estado,
                       v.ultimo_error as evaluacion_error, v.total as evaluacion_total,
                       coalesce(v.criterios, '[]') as criterios, coalesce(v.alertas, '[]') as alertas
                from entregas n join equipos e on e.id = n.equipo_id
                left join evaluaciones v on v.entrega_id = n.id
                order by e.nombre, e.id, n.version desc"""  # noqa: S608
        )

    def equipos_sin_entrega(self) -> list[Fila]:
        return self._todos(
            """select e.id::text as equipo_id, e.nombre as equipo, e.codigo, e.lider_correo from equipos e
               where e.estado = 'confirmada'
                 and not exists (select 1 from entregas n where n.equipo_id = e.id)
               order by e.nombre_norm"""
        )

    def revisar_entrega(self, entrega_id: str, notas: str | None, revisado: Any) -> bool:
        return self._hecho(
            "update entregas set notas = :notas, revisado_en = :revisado where id = :id",
            id=entrega_id,
            notas=notas,
            revisado=revisado,
        )

    def ruta_presentacion(self, entrega_id: str) -> str | None:
        return self._valor("select presentacion_ruta from entregas where id = :id", id=entrega_id)

    # --- Evaluación ---

    def evaluacion(self) -> Fila | None:
        return self._uno(
            """select iniciada_en, iniciada_por::text as iniciada_por, omitir_fallidas, cerrada_en,
                      terminada_en, enlace, ultimo_error
               from evaluacion where id = 1"""
        )

    def por_congelar(self, cierre: Any) -> list[Fila]:
        return self._todos(
            """select id, repositorio_url from (
                   select distinct on (equipo_id) id::text as id, repositorio_url, commit_en
                   from entregas order by equipo_id, version desc
               ) ultimas
               where commit_en is null or commit_en < :cierre
               order by id""",
            cierre=cierre,
        )

    def guardar_commit(
        self, entrega_id: str, commit: str | None, error: str | None, ahora: Any, cierre: Any
    ) -> bool:
        return self._hecho(
            """update entregas
               set commit_sha = coalesce(cast(:commit as text), commit_sha),
                   commit_en = :ahora,
                   commit_error = cast(:error as text)
               where id = :id and (commit_en is null or commit_en < :cierre)
                 and not exists (select 1 from evaluacion)""",
            id=entrega_id,
            commit=commit,
            error=error,
            ahora=ahora,
            cierre=cierre,
        )

    def bloquear_evaluacion(self) -> None:
        """Evita carreras al iniciar la evaluación o al cambiar la hora límite de entrega."""
        self._ejecutar("select pg_advisory_xact_lock(7202)")

    def equipos_sin_codigo(self, cierre: Any) -> list[str]:
        filas = self._todos(
            """select e.codigo from (
                   select distinct on (equipo_id) equipo_id, commit_sha, commit_en
                   from entregas order by equipo_id, version desc
               ) ultimas
               join equipos e on e.id = ultimas.equipo_id
               where ultimas.commit_sha is null
                 and (ultimas.commit_en >= :cierre or exists (select 1 from evaluacion))
               order by e.codigo""",
            cierre=cierre,
        )
        return [fila["codigo"] for fila in filas]

    def conteo_evaluaciones(self) -> dict[str, int]:
        filas = self._todos("select estado, count(*) as total from evaluaciones group by estado")
        return {fila["estado"]: fila["total"] for fila in filas}

    def crear_evaluacion(self, quien: str, ahora: Any) -> bool:
        return self._hecho(
            """insert into evaluacion (id, iniciada_en, iniciada_por)
               values (1, :ahora, :quien) on conflict (id) do nothing""",
            ahora=ahora,
            quien=quien,
        )

    def crear_evaluaciones_pendientes(self, ahora: Any) -> int:
        return self._ejecutar(
            """insert into evaluaciones (entrega_id, proximo_intento)
               select id, :ahora from (
                   select distinct on (equipo_id) id, commit_sha
                   from entregas order by equipo_id, version desc
               ) ultimas
               where commit_sha is not null""",
            ahora=ahora,
        ).rowcount

    def reintentar_evaluaciones(self, ahora: Any) -> None:
        self._ejecutar(
            """update evaluaciones
               set estado = 'pendiente', intentos = 0, proximo_intento = :ahora,
                   ultimo_error = null, actualizado_en = :ahora
               where estado = 'error'""",
            ahora=ahora,
        )
        self._ejecutar("update evaluacion set ultimo_error = null where id = 1")

    def omitir_fallidas_evaluacion(self) -> None:
        self._ejecutar("update evaluacion set omitir_fallidas = true where id = 1")

    def reabrir_consulta_evaluacion(self) -> None:
        self._ejecutar("update evaluacion set terminada_en = null, ultimo_error = null where id = 1")

    def tomar_evaluacion(self, ahora: Any) -> Fila | None:
        """Toma una entrega pendiente lista para enviar sin bloquear a otros procesos."""
        return self._uno(
            """select v.entrega_id::text as entrega_id, v.intentos, e.codigo,
                      n.repositorio_url, n.commit_sha
               from evaluaciones v
               join entregas n on n.id = v.entrega_id
               join equipos e on e.id = n.equipo_id
               where v.estado = 'pendiente'
                 and v.proximo_intento <= :ahora
                 and n.commit_sha is not null
               order by v.proximo_intento, v.entrega_id
               limit 1 for update of v skip locked""",
            ahora=ahora,
        )

    def reservar_evaluacion(self, entrega_id: str, intentos: int, proximo: Any, ahora: Any) -> None:
        self._ejecutar(
            """update evaluaciones
               set intentos = :intentos, proximo_intento = :proximo, actualizado_en = :ahora
               where entrega_id = :id and estado = 'pendiente'""",
            id=entrega_id,
            intentos=intentos,
            proximo=proximo,
            ahora=ahora,
        )

    def registrar_envio(self, entrega_id: str, estado: str, error: str | None, ahora: Any) -> None:
        self._ejecutar(
            """update evaluaciones
               set estado = :estado, ultimo_error = cast(:error as text), actualizado_en = :ahora
               where entrega_id = :id and estado = 'pendiente'""",
            id=entrega_id,
            estado=estado,
            error=error[:500] if error is not None else None,
            ahora=ahora,
        )

    def cerrar_evaluacion(self, ahora: Any) -> None:
        self._ejecutar(
            """update evaluacion
               set cerrada_en = :ahora, ultimo_error = null
               where id = 1 and cerrada_en is null""",
            ahora=ahora,
        )

    def error_evaluacion(self, error: str | None) -> None:
        self._ejecutar(
            "update evaluacion set ultimo_error = cast(:error as text) where id = 1",
            error=error[:500] if error is not None else None,
        )

    def entregas_evaluacion(self) -> dict[str, str]:
        filas = self._todos(
            """select e.codigo, v.entrega_id::text as entrega_id
               from evaluaciones v
               join entregas n on n.id = v.entrega_id
               join equipos e on e.id = n.equipo_id"""
        )
        return {fila["codigo"]: fila["entrega_id"] for fila in filas}

    def guardar_resultado_evaluacion(
        self,
        entrega_id: str,
        estado: str,
        error: str | None,
        total: float | None,
        criterios: list[Fila],
        alertas: list[Fila] | None,
        ahora: Any,
    ) -> None:
        self._ejecutar(
            """update evaluaciones
               set estado = :estado,
                   ultimo_error = cast(:error as text),
                   total = cast(:total as numeric(4,1)),
                   criterios = cast(:criterios as jsonb),
                   alertas = coalesce(cast(:alertas as jsonb), alertas),
                   actualizado_en = :ahora
               where entrega_id = :id""",
            id=entrega_id,
            estado=estado,
            error=error[:500] if error is not None else None,
            total=round(total, 1) if total is not None else None,
            criterios=json.dumps(criterios),
            alertas=json.dumps(alertas) if alertas is not None else None,
            ahora=ahora,
        )

    def guardar_alertas_evaluacion(self, entrega_id: str, alertas: list[Fila], ahora: Any) -> None:
        self._ejecutar(
            """update evaluaciones
               set alertas = cast(:alertas as jsonb), actualizado_en = :ahora
               where entrega_id = :id""",
            id=entrega_id,
            alertas=json.dumps(alertas),
            ahora=ahora,
        )

    def actualizar_estado_evaluacion(
        self, enlace: str | None, terminar: bool, error: str | None, ahora: Any
    ) -> None:
        self._ejecutar(
            """update evaluacion
               set enlace = coalesce(cast(:enlace as text), enlace),
                   terminada_en = case when :terminar
                                       then cast(:ahora as timestamptz)
                                       else terminada_en end,
                   ultimo_error = cast(:error as text)
               where id = 1 and cerrada_en is not null and terminada_en is null""",
            enlace=enlace,
            terminar=terminar,
            error=error,
            ahora=ahora,
        )

    # --- Correos y bitácora ---

    def encolar(self, clave: str, para: str, plantilla: str, datos: Fila) -> None:
        self._ejecutar(
            """insert into correos (clave, para, plantilla, datos)
               values (:clave, :para, :plantilla, cast(:datos as jsonb)) on conflict (clave) do nothing""",
            clave=clave,
            para=para,
            plantilla=plantilla,
            datos=json.dumps(datos),
        )

    def encolar_a_equipos(self, prefijo: str, plantilla: str, datos: Fila, solo_confirmados: bool) -> None:
        self._ejecutar(
            """insert into correos (clave, para, plantilla, datos)
               select cast(:prefijo as text) || ':' || id, lider_correo, :plantilla, cast(:datos as jsonb)
               from equipos where not :solo or estado = 'confirmada' on conflict (clave) do nothing""",
            prefijo=prefijo,
            plantilla=plantilla,
            datos=json.dumps(datos),
            solo=solo_confirmados,
        )

    def encolar_recordatorios(self, cierra: Any) -> None:
        self._ejecutar(
            """insert into correos (clave, para, plantilla, datos)
               select 'recordatorio:' || id, lider_correo, 'recordatorio',
                      jsonb_build_object('nombre', nombre, 'cierra', cast(:cierra as text))
               from equipos where estado in ('pendiente', 'rechazada') on conflict (clave) do nothing""",
            cierra=cierra.isoformat(),
        )

    def tomar_correo(self, ahora: Any, maximo: int) -> Fila | None:
        """Queda bloqueado hasta terminar la transacción, para no enviarlo dos veces."""
        return self._uno(
            """select id, clave, para, plantilla, datos, intentos from correos
               where enviado_en is null and proximo_intento <= :ahora and intentos < :maximo
               order by plantilla not in ('codigo', 'invitacion', 'restablecer'), proximo_intento
               limit 1 for update skip locked""",
            ahora=ahora,
            maximo=maximo,
        )

    def correo_enviado(self, correo_id: Any, ahora: Any) -> None:
        self._ejecutar(
            """update correos set enviado_en = :ahora, intentos = intentos + 1, ultimo_error = null
               where id = :id""",
            id=correo_id,
            ahora=ahora,
        )

    def correo_fallido(self, correo_id: Any, error: str, proximo: Any, intentos: int) -> None:
        self._ejecutar(
            """update correos set ultimo_error = :error, proximo_intento = :proximo, intentos = :intentos
               where id = :id""",
            id=correo_id,
            error=error,
            proximo=proximo,
            intentos=intentos,
        )

    def correos_de(self, correo: str) -> list[Fila]:
        return self._todos(
            """select plantilla, enviado_en, intentos, ultimo_error, proximo_intento from correos
               where para = :correo and plantilla <> 'codigo' order by proximo_intento desc limit 30""",
            correo=correo,
        )

    def borrar_vencidos(self, ahora: Any) -> None:
        for tabla in ("sesiones", "codigos_acceso", "enlaces_clave"):
            self._ejecutar(f"delete from {tabla} where vence_en < :ahora", ahora=ahora)  # noqa: S608
        self._ejecutar(
            """delete from correos where plantilla in ('codigo', 'invitacion', 'restablecer')
               and proximo_intento < cast(:ahora as timestamptz)
                   - case plantilla when 'codigo' then interval '1 day' else interval '8 days' end""",
            ahora=ahora,
        )

    def anotar(
        self,
        organizador_id: str | None,
        accion: str,
        entidad: str,
        entidad_id: str | None,
        *,
        equipo_id: str | None = None,
        detalle: Fila | None = None,
    ) -> None:
        self._ejecutar(
            """insert into bitacora (organizador_id, equipo_id, accion, entidad, entidad_id, detalle)
               values (:organizador_id, :equipo_id, :accion, :entidad, :entidad_id,
                       cast(:detalle as jsonb))""",
            organizador_id=organizador_id,
            equipo_id=equipo_id,
            accion=accion,
            entidad=entidad,
            entidad_id=entidad_id,
            detalle=json.dumps(detalle or {}),
        )

    def historial(self, equipo_id: str) -> list[Fila]:
        return self._todos(
            """select b.accion, b.detalle ->> 'motivo' as motivo, b.creado_en, o.nombre as quien
               from bitacora b left join organizadores o on o.id = b.organizador_id
               where b.equipo_id = :id order by b.id desc limit 100""",
            id=equipo_id,
        )

    def auditoria(self, buscar: str, limite: int, desde: int) -> list[Fila]:
        """`sobre` dice en palabras qué se cambió, si todavía existe."""
        return self._todos(
            """select b.id, b.accion, b.entidad, b.creado_en, b.detalle, o.nombre as quien,
                      count(*) over () as encontrados,
                      coalesce(e.codigo || ' ' || e.nombre, c.nombre, t.etiqueta, p.descripcion, i.etiqueta,
                               r.nombre, a.titulo) as sobre
               from bitacora b
               left join organizadores o on o.id = b.organizador_id
               left join equipos e on e.id = b.equipo_id
               left join organizadores c on b.entidad = 'organizador' and c.id::text = b.entidad_id
               left join contenido t on b.entidad = 'contenido' and t.clave = b.entidad_id
               left join parametros p on b.entidad = 'parametro' and p.clave = b.entidad_id
               left join integracion i on b.entidad = 'integracion' and i.clave = b.entidad_id
               left join roles r on b.entidad = 'rol' and r.id = b.entidad_id
               left join avisos a on b.entidad = 'aviso' and a.id::text = b.entidad_id
               where concat_ws(' ', o.nombre, o.correo, replace(b.accion, '_', ' '), e.codigo, e.nombre,
                               c.nombre, t.etiqueta, p.descripcion, i.etiqueta, r.nombre,
                               a.titulo) ilike :patron
               order by b.id desc limit :limite offset :desde""",
            patron=_patron(buscar),
            limite=limite,
            desde=desde,
        )
