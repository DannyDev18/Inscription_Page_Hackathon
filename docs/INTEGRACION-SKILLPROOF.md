# Integración de Hatary con SkillProof

Guía paso a paso para que las entregas de la hackatón se analicen en [SkillProof](https://github.com/SebasTix02/SkillProof) y el resultado se vea en `/admin/entregas`.

**Para quién es:** quien programe la integración en cualquiera de los dos proyectos, persona o agente. La parte A se hace en SkillProof; las demás, en Hatary.

**Cómo usarla:** haz los pasos en orden y marca cada casilla. Lee antes [ESPECIFICACION.md](ESPECIFICACION.md). Si un agente la ejecuta, puede usar las skills `superpowers:executing-plans` o `superpowers:subagent-driven-development`.

**Base revisada:** Hatary en `4295c0a` y SkillProof en `9c76fc7`, el 23 de diciembre de 2026. Si alguno cambió, comprueba los nombres antes de editar.

### Estado al 28 de diciembre de 2026

**La parte B está hecha y apagada.** Hatary funciona igual que antes hasta que se cumpla todo esto:

1. SebasTix02 da permiso y acepta el *pull request* con la parte A.
2. Un admin escribe la dirección en **Seguridad y límites → Conexión con SkillProof**.
3. `SKILLPROOF_CLAVE` está en Dokploy.
4. `repositorio_github` está en 1, en la misma pantalla.
5. La UTA aprueba el texto `datos_evaluacion` y se publica desde **Contenido**.

**Nada de lo acordado está fijo en el código.** Vive en la base y se cambia en `/admin/seguridad`, sin desplegar:

| Tabla | Qué guarda |
|---|---|
| `integracion` | Dirección, las cuatro rutas, equivalencia de estados, estados finales, errores que no se reintentan y textos de las alertas |
| `parametros`, grupo «Evaluación del código» | Exigir GitHub, intentos, espera entre intentos y tiempo de respuesta de SkillProof y GitHub |

Si el *pull request* cambia una ruta, un estado o un código de error, basta con editarlo ahí. Solo harían falta cambios de código si cambian los nombres de los campos del JSON de la sección 3 (`infraestructura/skillproof.py` y `dominio/evaluacion.py`).

La clave es la excepción: es un secreto, así que no va en la base ni en el panel. Solo la recibe `hatary-tareas`.

**Diferencias con los pasos de la parte B.** Manda el código, no los fragmentos de abajo:
- `SKILLPROOF_URL` ya no es una variable de entorno. La reemplaza `skillproof_url`, en `integracion`.
- `SkillProof(clave)` recibe la conexión en cada llamada, y las tareas de evaluación corren siempre. Con la dirección vacía no hacen nada.
- Si SkillProof no responde, el envío se corta hasta el minuto siguiente, para no retrasar los correos.
- Los parámetros se editan en `/admin/seguridad`, no en `/admin/ajustes`.
- Después de **Continuar sin ellas** ya no se puede reintentar: SkillProof puede estar cerrando el envío.
- Una entrega calificada con `total` nulo se guarda sin nota, y no se da por terminado mientras alguna siga en análisis.
- La migración `0007` es la de la segunda edición y no tiene relación con SkillProof.

---

## 1. Qué se construye

```
Líder ──entrega──> Hatary ──al cierre: código HS, repositorio y commit──> SkillProof
                     ^                                                       │
Jurado ──decide──────┘<────────notas sugeridas y avisos de código parecido───┘
```

1. El líder entrega solo en Hatary. Hatary comprueba que el repositorio de GitHub sea público.
2. Al pasar la hora límite, `hatary-tareas` guarda el último commit de cada equipo.
3. Un organizador pulsa **Enviar a SkillProof** en `/admin/entregas`.
4. SkillProof califica cada criterio con IA y compara el código entre equipos.
5. Hatary consulta los resultados cada minuto y los muestra junto a cada entrega.
6. **El jurado decide.** La IA solo sugiere y ningún líder ve esas notas.

### Decisiones de diseño

| Decisión | Motivo |
|---|---|
| Los servidores se hablan directamente, con una clave | Los líderes no necesitan cuenta en SkillProof y el navegador nunca ve la clave |
| La clave vale para **un solo evento** | Si se filtra, no da acceso a nada más de la organización |
| Congelar es automático; enviar es manual | El código queda fijo aunque SkillProof falle, y nadie gasta IA por accidente |
| Se envía el código `HS-0000`, no el nombre del equipo | La IA no necesita saber quién es, y se comparten menos datos |
| Cuentas separadas en los dos sistemas | Un ingreso compartido añade riesgo y no hace falta para febrero |
| Sin la dirección de SkillProof, Hatary funciona igual que hoy | Es el plan B |

### Fuera de esta versión
Ingreso compartido, entrevistas por voz, video de demostración, publicar notas a los equipos y borrar en SkillProof desde Hatary.

---

## 2. Antes de programar

Las cinco primeras bloquean el trabajo.

- [ ] **Permiso de SebasTix02.** El repositorio es público pero no tiene licencia. Pide que agregue una (por ejemplo, MIT) o un permiso escrito para modificarlo.
- [ ] **Quién despliega.** Recomendado: el fork solo sirve para proponer un *pull request* y SebasTix02 mantiene el despliegue. Un despliegue propio exige Supabase, que [AGENTS.md](../AGENTS.md) prohíbe para Hatary, además de Gemini y alojamiento.
- [ ] **La organización acepta notas sugeridas por IA**, siempre con decisión final del jurado.
- [ ] **Regla publicada:** el repositorio debe ser público en GitHub y cuenta el código que haya a la hora límite.
- [ ] **Texto de datos aprobado por la UTA** (paso B7). Debe estar publicado **antes del 18 de enero**, porque los líderes aceptan esos textos al inscribirse.
- [ ] **Criterios y pesos definidos.** Hoy están pendientes en la especificación. Los que dependen de un video o de una exposición los califica el jurado, no SkillProof.

### Calendario propuesto

| Fechas | Trabajo |
|---|---|
| Hasta el 3 de enero | Permiso, decisiones y contrato de la sección 3 aceptado por ambos |
| 4 al 15 de enero | Parte A en SkillProof. En Hatary, **solo** el paso B1 y la sección de `/uso-de-datos` del paso B7, para publicar textos y reglas antes del 18 |
| 18 al 24 de enero | Resto de la parte B en Hatary, después de cerrar la Fase 4 |
| 25 al 29 de enero | Ensayo completo (parte D). **El 29 se decide si se usa o se aplica el plan B** |
| Desde el 1 de febrero | Solo errores graves |
| 4 y 5 de febrero | Evento |

---

## 3. Contrato entre los dos sistemas

Es lo único que ambos lados deben respetar. Si cambia, se cambia primero aquí.

- **Base:** `https://<skillproof>/api/integrations/v1`
- **Autenticación:** `Authorization: Bearer sp_int_…`. La clave determina el evento, así que ninguna ruta lo recibe.
- **Errores:** `{"error": {"code": "…", "message": "…"}}`, el formato que SkillProof ya usa.

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `PUT /submissions/{ref}` | `{"repo_url", "commit_sha"}` y `team_name` opcional | `{"external_ref", "commit_sha"}` |
| `POST /close` | `{"expected": 24}` | `{"status": "judging"}` |
| `GET /results` | — | Ver abajo |

- `PUT` se puede repetir: con los mismos datos no cambia nada, y con otro commit crea una versión nueva.
- `POST /close` también se puede repetir. Si el evento ya cerró, solo devuelve su estado.

```json
{
  "event": { "id": "uuid", "name": "Hatary 2027", "status": "review" },
  "similarity_ready": true,
  "submissions": [{
    "external_ref": "HS-0001",
    "commit_sha": "40 caracteres hexadecimales",
    "status": "scored",
    "error": null,
    "total": 82.5,
    "criteria": [{ "key": "tecnica", "name": "Técnica", "weight": 40, "score": 8, "justification": "…" }]
  }],
  "similarity": [{ "a": "HS-0001", "b": "HS-0004", "signal": "shared_code", "score": 0.72 }]
}
```

- `event.status`: `draft`, `open`, `judging`, `review` o `published`.
- `submissions[].status`: `submitted`, `queued`, `analyzing`, `scored`, `error`, `paused` o `canceled`.
- `total` va de 0 a 100 y `score` de 1 a 10. Ambos pueden ser `null`.
- `signal`: `same_repo`, `same_fork_parent`, `identical_files` o `shared_code`.

| Código | HTTP | Qué hace Hatary |
|---|---|---|
| `invalid_input`, `invalid_repo`, `repo_not_found`, `repo_not_public`, `commit_not_found` | 400 | Marca esa entrega como fallida. No reintenta sola |
| `event_closed` | 409 | Igual: el evento de SkillProof ya cerró |
| `count_mismatch`, `not_open` | 409 | Muestra el aviso y vuelve a intentar el cierre |
| `unauthorized` | 401 | Reintenta y avisa: la clave está mal o fue revocada |
| Cualquier 429 o 5xx, o sin conexión | — | Reintenta con espera creciente |

---

## 4. Restricciones para todos los pasos

**En Hatary** (de `AGENTS.md`)
- Tres capas planas. El dominio no importa librerías externas y cada caso de uso comprueba el permiso.
- La prueba de cada regla se escribe antes que la regla.
- Límites y textos en la base, nunca en el código. Un solo `.env`, en la raíz.
- No agregar `ports:` ni desplegar sin que lo pidan. Toda la interfaz en español.

**En SkillProof**
- Código, mensajes y comentarios en inglés, como el resto del repositorio.
- Las migraciones solo agregan. Cada ruta comprueba el acceso, porque el cliente de servicio se salta RLS.

**En ambos**
- La clave nunca aparece en registros, errores, URL ni Git.
- Nunca se envían nombres, correos ni celulares a SkillProof.

### Situaciones que deben tener prueba

| Situación | Resultado esperado | Paso |
|---|---|---|
| El equipo dejó su repositorio privado | Se le avisa al entregar, no después del cierre | B3 |
| GitHub no responde al entregar | La entrega se acepta igual | B3 |
| Un Admin amplía la hora límite ya congelado el código | Se vuelve a congelar con la hora nueva | B4 |
| SkillProof se cae a mitad del envío | Las enviadas no se repiten y las demás se reintentan | B5 |
| Falla una entrega de muchas | No se cierra el evento sin que un organizador lo decida | B5 |

---

## 5. Parte A: SkillProof

### Paso A1. Fork y rama

- [ ] Crea el fork desde GitHub y clónalo **fuera** de la carpeta de Hatary:

```bash
git clone https://github.com/<tu-usuario>/SkillProof.git
cd SkillProof
git remote add upstream https://github.com/SebasTix02/SkillProof.git
git switch -c feat/integrations
npm ci
npm run build -w @skillproof/shared
npm run lint && npm run typecheck && npm test
```

- [ ] Comprueba que todo pasa antes de cambiar nada.
- [ ] Crea un proyecto de Supabase y una clave de Gemini **de prueba** para `apps/api/.env`. No uses los de SebasTix02.

### Paso A2. Base de datos

**Crear:** `supabase/migrations/20261224000001_integrations.sql` y `supabase/tests/07_integrations.sql`

- [ ] Escribe primero la prueba. Copia las funciones `check_eq` y `check_raises` del inicio de `06_similarity.sql` y añade:

```sql
insert into public.events (id, organization_id, name, slug, starts_at, submission_deadline, visibility, rubric_json, status)
select '20000000-0000-0000-0000-000000000070', o.id, 'Imported', 'imported', now() - interval '1 hour', now() + interval '1 day', 'invite', '[]', 'open'
from public.organizations o where o.name = 'Echo Engineers';

select public.import_submission('20000000-0000-0000-0000-000000000070', 'HS-0001', 'HS-0001', '10000000-0000-0000-0000-000000000001', repeat('a', 40));
select public.import_submission('20000000-0000-0000-0000-000000000070', 'HS-0001', 'HS-0001', '10000000-0000-0000-0000-000000000001', repeat('a', 40));
select pg_temp.check_eq('the same data twice is one version', (select versions_used from public.submissions where external_ref = 'HS-0001'), 1);
select public.import_submission('20000000-0000-0000-0000-000000000070', 'HS-0001', 'HS-0001', '10000000-0000-0000-0000-000000000001', repeat('b', 40));
select pg_temp.check_eq('another commit is a new version', (select versions_used from public.submissions where external_ref = 'HS-0001'), 2);
select public.import_submission('20000000-0000-0000-0000-000000000070', 'HS-0002', 'HS-0002', '10000000-0000-0000-0000-000000000001', repeat('a', 40));
select pg_temp.check_eq('several teams without an account', (select count(*) from public.submissions where event_id = '20000000-0000-0000-0000-000000000070' and submitted_by is null), 2);
select pg_temp.check_raises('a submission needs an author or an external id',
  $$insert into public.submissions (event_id, organization_id, team_name) select id, organization_id, 'X' from public.events where slug = 'imported'$$, 'submissions_author_check');

update public.events set status = 'judging' where slug = 'imported';
select pg_temp.check_raises('nothing is imported once closed',
  $$select public.import_submission('20000000-0000-0000-0000-000000000070', 'HS-0003', 'HS-0003', '10000000-0000-0000-0000-000000000001', repeat('a', 40))$$, 'event_closed');

set role authenticated;
select pg_temp.check_raises('the browser cannot read the keys', 'select count(*) from public.integration_keys', 'permission denied');
select pg_temp.check_raises('nor import', $$select public.import_submission('20000000-0000-0000-0000-000000000070', 'X', 'X', '10000000-0000-0000-0000-000000000001', repeat('a', 40))$$, 'permission denied');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select pg_temp.check_eq('a student does not see imported submissions', (select count(*) from public.submissions where external_ref is not null), 0);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select pg_temp.check_eq('the organizer does', (select count(*) from public.submissions where external_ref is not null), 2);
reset role;
\echo ALL INTEGRATION CHECKS PASSED
```

- [ ] Ejecuta `bash scripts/test-db.sh` (necesita PostgreSQL 15 o superior; en Windows, desde WSL). Debe fallar porque `import_submission` no existe.
- [ ] Crea la migración:

```sql
-- Server-to-server integrations: another platform sends its teams to one event and reads the results.
create table public.integration_keys (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index integration_keys_event_idx on public.integration_keys (event_id);
alter table public.integration_keys enable row level security;
revoke all on public.integration_keys from anon, authenticated;

alter table public.events add column similarity_checked_at timestamptz;

alter table public.submissions alter column submitted_by drop not null;
alter table public.submissions add column external_ref text check (char_length(external_ref) between 1 and 80);
alter table public.submissions add constraint submissions_author_check check (num_nonnulls(submitted_by, external_ref) = 1);
create unique index submissions_external_ref_idx on public.submissions (event_id, external_ref);

-- Creates or replaces the submission of one external team, pinned to an exact commit. Same data twice = no change.
create function public.import_submission(p_event uuid, p_external_ref text, p_team_name text, p_repo uuid, p_commit text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  ev public.events%rowtype;
  sub public.submissions%rowtype;
  v_version uuid;
begin
  select * into ev from public.events e where e.id = p_event for share;
  if not found then raise exception 'event_not_found' using errcode = 'P0002'; end if;
  if ev.status <> 'open' or now() >= ev.submission_deadline then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;

  insert into public.submissions (event_id, organization_id, external_ref, team_name)
  values (p_event, ev.organization_id, p_external_ref, p_team_name)
  on conflict (event_id, external_ref) do nothing;

  select * into sub from public.submissions s
  where s.event_id = p_event and s.external_ref = p_external_ref for update;

  if sub.locked_commit_sha = p_commit and exists (
    select 1 from public.submission_versions v where v.id = sub.current_version_id and v.repo_id = p_repo
  ) then
    return sub.id;
  end if;

  insert into public.submission_versions (submission_id, organization_id, version_no, repo_id)
  values (sub.id, ev.organization_id, sub.versions_used + 1, p_repo)
  returning id into v_version;

  update public.submissions s
  set team_name = p_team_name, current_version_id = v_version, versions_used = sub.versions_used + 1,
      locked_commit_sha = p_commit, locked_at = now(), status = 'submitted', error = null, updated_at = now()
  where s.id = sub.id;
  return sub.id;
end;
$$;

revoke execute on function public.import_submission(uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.import_submission(uuid, text, text, uuid, text) to service_role;
```

- [ ] Repite `bash scripts/test-db.sh`. Las siete suites deben terminar en `PASSED`.

### Paso A3. Respetar el commit recibido

Hoy, al cerrar, SkillProof reemplaza el commit por el último de la rama. En las entregas importadas debe conservar el que envió Hatary.

- [ ] `apps/api/src/services/judge.ts`: agrega `external_ref?: string | null` a `SubmissionRow` y `external_ref` al `select` de eventos en `submissionSelect`. En `lockCommit`, justo después de `const repo = …`:

```ts
  // Imported submissions come pinned: the other platform froze the commit at its own deadline.
  if (sub.external_ref && sub.locked_commit_sha) {
    must(
      await db()
        .from(store.submissions)
        .update({ status: 'queued', error: null, judge_attempts: 0, next_attempt_at: null, activity_json: [], models_used: [] })
        .eq('id', sub.id),
    );
    return true;
  }
```

- [ ] `apps/api/src/services/similarity.ts`: guarda cuándo terminó la comparación.

```ts
export const computeEventSimilarity = async (id: string): Promise<void> => {
  await computeSimilarity(EVENT_STORE, id);
  must(await db().from('events').update({ similarity_checked_at: new Date().toISOString() }).eq('id', id));
};
```

- [ ] `apps/api/src/routes/events.ts`, cinco cambios:
  1. `EventRow`: agrega `similarity_checked_at: string | null`.
  2. `leaderboard`: agrega `external_ref` al `select` y al tipo (`external_ref: string | null`). `submitted_by` pasa a `string | null`.
  3. Consola: filtra los autores vacíos. Sin esto la consulta falla con entregas importadas:
     ```ts
     const submitters = [...new Set(board.rows.flatMap((r) => (r.submitted_by ? [r.submitted_by] : [])))];
     ```
  4. `rejudge`: cambia la actualización del evento a `{ status: 'judging', similarity_checked_at: null }`.
  5. Comprueba que `getEvent` y `leaderboard` siguen exportadas.
- [ ] `apps/api/src/lib/github.ts`: agrega esta función.

```ts
/** Fails with a readable 400 when the commit is not in the repository. */
export async function assertCommit(owner: string, name: string, sha: string): Promise<void> {
  assertSafeRepoRef(owner, name, sha);
  const res = await fetch(`${API}/repos/${enc(owner)}/${enc(name)}/commits/${sha}`, {
    headers: headers('application/vnd.github.sha'),
    signal: AbortSignal.timeout(30_000),
  });
  // GitHub answers 422 for an unknown commit and 404 for a repository it cannot show.
  if (res.status === 404 || res.status === 422) throw badRequest('commit_not_found', 'That commit is not in the repository.');
  if (!res.ok) throw new Error(`GitHub answered ${res.status} while checking a commit`);
}
```

### Paso A4. Clave y rutas

**Crear:** `apps/api/src/lib/integration.ts`, `apps/api/src/routes/integrations.ts`, `scripts/integration-key.mjs` y `apps/api/src/integrations.test.ts`

- [ ] Escribe las pruebas. Simula `./lib/supabase.js` y `./lib/github.js` con `vi.mock`, como hace `generate.test.ts`, y usa `app.inject`:

| Prueba | Debe comprobar |
|---|---|
| `rejects requests without a key` | Las tres rutas dan 401 `unauthorized` |
| `does not accept a Supabase token` | `Bearer eyJ…` da 401 sin consultar `integration_keys` |
| `rejects a revoked key` | Si la consulta no devuelve fila, da 401 |
| `validates the commit` | `commit_sha: "main"` da 400 `invalid_input` |
| `maps event_closed` | El error del RPC da 409 `event_closed` |
| `does not close with missing teams` | `expected: 3` con 2 filas da 409 `count_mismatch` y no llama a `closeEvent` |
| `close is repeatable` | Con el evento en `judging` da 200 y no llama a `closeEvent` |
| `results hide other submissions` | Una entrega sin `external_ref` no aparece, y tampoco sus coincidencias |
| `keeps the pinned commit` | `closeContest` no llama a `getHeadSha` para una entrega importada |

- [ ] `apps/api/src/lib/integration.ts`:

```ts
import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { unauthorized } from './errors.js';
import { db, must } from './supabase.js';

const PREFIX = 'sp_int_';

export interface IntegrationKey {
  id: string;
  event_id: string;
  organization_id: string;
}

/** The key holds 256 random bits, so a plain SHA-256 is enough to store it. */
export const hashIntegrationKey = (key: string): string => createHash('sha256').update(key).digest('hex');

/** Another platform's server. The key decides the event, so no request can name a different one. */
export async function requireIntegration(req: FastifyRequest): Promise<IntegrationKey> {
  const header = req.headers.authorization;
  if (!header?.startsWith(`Bearer ${PREFIX}`)) throw unauthorized();
  const key = must(
    await db()
      .from('integration_keys')
      .select('id, event_id, organization_id')
      .eq('key_hash', hashIntegrationKey(header.slice('Bearer '.length)))
      .is('revoked_at', null)
      .maybeSingle(),
  ) as IntegrationKey | null;
  if (!key) throw unauthorized();
  await db().from('integration_keys').update({ last_used_at: new Date().toISOString() }).eq('id', key.id);
  return key;
}
```

- [ ] `apps/api/src/routes/integrations.ts`:

```ts
import { GITHUB_REPO_URL, parseGithubUrl } from '@skillproof/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { resolveRepo } from '../engine/analyze.js';
import { audit } from '../lib/audit.js';
import { badRequest, conflict } from '../lib/errors.js';
import { assertCommit } from '../lib/github.js';
import { parse } from '../lib/http.js';
import { requireIntegration } from '../lib/integration.js';
import { db, must } from '../lib/supabase.js';
import { closeEvent } from '../services/judge.js';
import { getEvent, leaderboard } from './events.js';

const RefParams = z.object({ ref: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/) });
const ImportSchema = z.object({
  repo_url: z.string().regex(GITHUB_REPO_URL, 'Use a public GitHub repository URL'),
  commit_sha: z.string().regex(/^[0-9a-f]{40}$/, 'Use the full commit id'),
  team_name: z.string().min(1).max(80).optional(),
});
const CloseSchema = z.object({ expected: z.number().int().min(1).max(1000) });

export async function integrationRoutes(app: FastifyInstance): Promise<void> {
  app.put('/api/integrations/v1/submissions/:ref', async (req) => {
    const key = await requireIntegration(req);
    const { ref } = parse(RefParams, req.params);
    const input = parse(ImportSchema, req.body);
    const gh = parseGithubUrl(input.repo_url);
    if (!gh) throw badRequest('invalid_repo', 'Use a public GitHub repository URL.');
    const { repo } = await resolveRepo(gh.owner, gh.name);
    await assertCommit(repo.owner, repo.name, input.commit_sha);
    const res = await db().rpc('import_submission', {
      p_event: key.event_id,
      p_external_ref: ref,
      p_team_name: input.team_name ?? ref,
      p_repo: repo.id,
      p_commit: input.commit_sha,
    });
    if (res.error?.message.includes('event_closed')) throw conflict('event_closed', 'This event no longer accepts submissions.');
    must(res);
    return { external_ref: ref, commit_sha: input.commit_sha };
  });

  /** Starts judging. Safe to repeat: once closed it only answers the current status. */
  app.post('/api/integrations/v1/close', async (req) => {
    const key = await requireIntegration(req);
    const { expected } = parse(CloseSchema, req.body);
    const event = await getEvent(key.event_id);
    if (event.status === 'draft') throw conflict('not_open', 'Open the event before closing it.');
    if (event.status !== 'open') return { status: event.status };
    const { count, error } = await db().from('submissions').select('id', { count: 'exact', head: true }).eq('event_id', event.id).not('external_ref', 'is', null);
    if (error) throw new Error(`Database error: ${error.message}`);
    if ((count ?? 0) < expected) throw conflict('count_mismatch', `Expected ${expected} submissions and found ${count ?? 0}.`);
    const result = await closeEvent(event.id);
    if (result.closed)
      await audit({ organizationId: key.organization_id, actorId: null, action: 'event.closed', subjectType: 'event', subjectId: event.id, detail: { frozen: result.queued, integration_key: key.id } });
    return { status: 'judging' };
  });

  app.get('/api/integrations/v1/results', async (req) => {
    const key = await requireIntegration(req);
    const event = await getEvent(key.event_id);
    const { rubric, rows } = await leaderboard(event);
    const refs = new Map(rows.map((r) => [r.id, r.external_ref]));
    const flags = must(await db().from('similarity_flags').select('submission_a, submission_b, signal, score').eq('event_id', event.id)) as {
      submission_a: string; submission_b: string; signal: string; score: number;
    }[];
    return {
      event: { id: event.id, name: event.name, status: event.status },
      similarity_ready: event.similarity_checked_at != null,
      submissions: rows
        .filter((r) => r.external_ref)
        .map((r) => ({
          external_ref: r.external_ref,
          commit_sha: r.locked_commit_sha,
          status: r.status,
          error: r.error,
          total: r.total,
          criteria: rubric.map((c) => {
            const s = r.scores.find((x) => x.criterion_key === c.key);
            return { key: c.key, name: c.name, weight: c.weight, score: s?.override_score ?? s?.ai_score ?? null, justification: s?.justification ?? '' };
          }),
        })),
      similarity: flags.flatMap((f) => {
        const [a, b] = [refs.get(f.submission_a), refs.get(f.submission_b)];
        return a && b ? [{ a, b, signal: f.signal, score: f.score }] : [];
      }),
    };
  });
}
```

- [ ] `apps/api/src/app.ts`: importa `integrationRoutes` y regístralo junto a los demás con `await app.register(integrationRoutes)`.
- [ ] `scripts/integration-key.mjs`, para crear y revocar claves. Solo lo ejecuta quien administra SkillProof:

```js
// node --env-file=apps/api/.env scripts/integration-key.mjs create <event-id> <name>
// node --env-file=apps/api/.env scripts/integration-key.mjs revoke <key-id>
import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const [action, id, name] = process.argv.slice(2);
if (!id || !(action === 'revoke' || (action === 'create' && name))) {
  console.error('Usage: integration-key.mjs create <event-id> <name> | revoke <key-id>');
  process.exit(1);
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const check = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
if (action === 'create') {
  const event = check(await db.from('events').select('organization_id, name').eq('id', id).single());
  const key = `sp_int_${randomBytes(32).toString('base64url')}`;
  const row = check(
    await db
      .from('integration_keys')
      .insert({ event_id: id, organization_id: event.organization_id, name, key_hash: createHash('sha256').update(key).digest('hex') })
      .select('id')
      .single(),
  );
  console.log(`Event: ${event.name}\nKey id: ${row.id}\nKey (shown once): ${key}`);
} else {
  check(await db.from('integration_keys').update({ revoked_at: new Date().toISOString() }).eq('id', id).select('id').single());
  console.log('Revoked.');
}
```

### Paso A5. Verificar y proponer

- [ ] Ejecuta `npm run lint && npm run typecheck && npm test && npm run build` y `bash scripts/test-db.sh`.
- [ ] Con la API local y un evento de prueba abierto, recorre el contrato:

```bash
B=http://localhost:8080/api/integrations/v1
A="Authorization: Bearer $CLAVE"
curl -X PUT  "$B/submissions/HS-0001" -H "$A" -H 'content-type: application/json' \
  -d '{"repo_url":"https://github.com/<usuario>/<repo>","commit_sha":"<40 caracteres>"}'
curl -X POST "$B/close"   -H "$A" -H 'content-type: application/json' -d '{"expected":1}'
curl         "$B/results" -H "$A"
```

- [ ] Abre la consola del evento en la web y confirma que carga con entregas importadas.
- [ ] Documenta las tres rutas y el script en el `README.md` de SkillProof.
- [ ] Sube la rama y abre el *pull request* hacia `SebasTix02/SkillProof`:

```bash
git add supabase scripts apps README.md
git commit -m "feat: import teams and read results from another platform"
git push -u origin feat/integrations
```

**La parte A termina** cuando el *pull request* está aceptado, la migración aplicada y la versión nueva desplegada.

---

## 6. Parte B: Hatary

```bash
git switch main && git switch -c feat/skillproof
```

### Archivos

| Archivo | Cambio |
|---|---|
| `backend/migraciones/versions/0006_evaluacion.py` | Nuevo: columnas, dos tablas, dos parámetros y un texto |
| `backend/app/dominio/evaluacion.py` | Nuevo: congelar, enviar, cerrar y consultar |
| `backend/app/infraestructura/github.py` | Nuevo: lee el último commit público |
| `backend/app/infraestructura/skillproof.py` | Nuevo: cliente del contrato |
| `backend/app/dominio/{puertos,errores,entrega}.py` | Dos puertos, tres errores y la comprobación al entregar |
| `backend/app/infraestructura/base.py` | Consultas nuevas |
| `backend/app/{ajustes,main,tareas}.py` | Variables, conexión de las piezas y tareas |
| `backend/app/api/{admin,esquemas}.py` | Una ruta con `GET` y `POST`, y más datos en cada entrega |
| `frontend/src/app/admin/(panel)/entregas/` | `Evaluacion.tsx` nuevo y resultados por entrega |
| `docker-compose.dokploy.yml`, `docker-compose.pruebas.yml`, `.env.example` | Tres variables |

### Paso B1. Migración

- [ ] Crea `0006_evaluacion.py` con `revision = "0006"` y `down_revision = "0005"`. Ejecuta el SQL sentencia por sentencia con `exec_driver_sql`, como hace la `0002`:

```sql
alter table entregas
  add column commit_sha text check (commit_sha ~ '^[0-9a-f]{40}$'),
  add column commit_en timestamptz,
  add column commit_error text;

create table evaluacion (
  id smallint primary key default 1 check (id = 1),
  iniciada_en timestamptz not null,
  iniciada_por uuid not null references organizadores,
  omitir_fallidas boolean not null default false,
  cerrada_en timestamptz,
  terminada_en timestamptz,
  enlace text check (enlace like 'https://%'),
  ultimo_error text
);

create table evaluaciones (
  entrega_id uuid primary key references entregas on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente','enviada','calificada','error')),
  intentos smallint not null default 0,
  proximo_intento timestamptz not null default now(),
  ultimo_error text,
  total numeric(4,1) check (total between 0 and 100),
  criterios jsonb not null default '[]',
  alertas jsonb not null default '[]',
  actualizado_en timestamptz
);

insert into parametros (clave, valor, minimo, maximo, descripcion) values
  ('repositorio_github', 0, 0, 1, 'Entregas: 1 exige un repositorio público de GitHub y congela su código al cierre; 0 acepta cualquier enlace'),
  ('evaluacion_intentos', 8, 1, 20, 'Intentos por cada entrega que se envía a SkillProof');

insert into contenido (orden, clave, etiqueta, formato, valor, confirmado) values
  (30, 'datos_evaluacion', 'Uso de datos: evaluación del código con SkillProof', 'texto', '', false);
```

- [ ] `downgrade`: borra las tres columnas, las dos tablas, los dos parámetros y el texto.
- [ ] Agrega `evaluacion` y `evaluaciones` a `TABLAS_ESPERADAS` en `test_migracion.py`.
- [ ] En `conftest.py`, agrega `evaluacion` al `truncate` y, después, `update parametros set valor = 0 where clave = 'repositorio_github'`. La tabla `parametros` no se vacía entre pruebas y el valor se filtraría a las demás.

### Paso B2. Puertos, errores y ajustes

- [ ] `puertos.py`:

```python
class Repositorios(Protocol):
    def ultimo_commit(self, url: str) -> str:
        """RepositorioNoVisible si no es público, no existe o está vacío. Otro error es pasajero."""


class Evaluador(Protocol):
    """EntregaRechazada si reintentar no sirve; EvaluadorNoDisponible si conviene reintentar."""

    def enviar(self, referencia: str, repositorio: str, commit: str) -> None: ...
    def cerrar(self, cantidad: int) -> None: ...
    def resultados(self) -> Fila: ...
```

  Agrega a `Recursos` los campos `repositorios: Repositorios` y `skillproof_url: str = ""`.

- [ ] `errores.py`:

| Clase | Hereda de | Código | Mensaje |
|---|---|---|---|
| `RepositorioNoVisible` | `DatoInvalido` | `repositorio_no_visible` | No podemos ver ese repositorio. Revisa la dirección, que sea público y que tenga código. |
| `EntregaRechazada` | `ErrorDeDominio` | `entrega_rechazada` | SkillProof no aceptó la entrega. |
| `EvaluadorNoDisponible` | `ErrorDeDominio` | `evaluador_no_disponible` | SkillProof no responde. |

- [ ] `ajustes.py`:

```python
    skillproof_url: str = Field(default="", pattern=r"^(https://[^/]+)?$")
    skillproof_clave: SecretStr = SecretStr("")
    github_token: SecretStr = SecretStr("")
```

- [ ] `httpx` pasa de desarrollo a producción: `uv remove --dev httpx` y `uv add httpx`. En `pyproject.toml`, agrega `"httpx"` a los `forbidden_modules` del dominio **y** de la API.

- [ ] `infraestructura/github.py`: `class RepositoriosGithub(token: str = "", transporte: httpx.BaseTransport | None = None)`. Pide `GET https://api.github.com/repos/{dueño}/{nombre}/commits/HEAD` con `Accept: application/vnd.github.sha`, `User-Agent: hatary`, 5 segundos de espera y siguiendo redirecciones.

| Respuesta de GitHub | Resultado |
|---|---|
| 200 con 40 caracteres hexadecimales | Devuelve el commit |
| 404, 409 o 422 | `RepositorioNoVisible` |
| Cualquier otra, o sin conexión | Error común, para reintentar |

- [ ] `infraestructura/skillproof.py`: `class SkillProof(url: str, clave: str, transporte: httpx.BaseTransport | None = None)`, con 30 segundos de espera. Convierte los códigos según la tabla de la sección 3. Los mensajes llevan el código o el estado HTTP, nunca la clave.
- [ ] Prueba ambos en `test_infraestructura.py` con `httpx.MockTransport`: una prueba por fila de cada tabla, y otra que compruebe que la clave no aparece en `str(error)`.
- [ ] `main.py`: `fabrica_recursos` y `crear_app` reciben `repositorios: Repositorios | None = None`. Si es `None`, crean `RepositoriosGithub(ajustes.github_token.get_secret_value())`.
- [ ] `conftest.py`: pasa `skillproof_url="https://skillproof.ejemplo.com"` a `Ajustes`, `repositorios=self.repositorios` a `crear_app` y agrega estos dobles:

```python
class RepositoriosFalsos:
    def __init__(self) -> None:
        self.commits: dict[str, str] = {}
        self.consultas: list[str] = []
        self.caido = False

    def ultimo_commit(self, url: str) -> str:
        self.consultas.append(url)
        if self.caido:
            raise OSError("sin conexión")
        if url not in self.commits:
            raise RepositorioNoVisible()
        return self.commits[url]


class EvaluadorFalso:
    def __init__(self) -> None:
        self.enviadas: dict[str, tuple[str, str]] = {}
        self.fallas: dict[str, Exception] = {}
        self.cerrado_con: int | None = None
        self.respuesta: dict = {}

    def enviar(self, referencia: str, repositorio: str, commit: str) -> None:
        if referencia in self.fallas:
            raise self.fallas[referencia]
        self.enviadas[referencia] = (repositorio, commit)

    def cerrar(self, cantidad: int) -> None:
        self.cerrado_con = cantidad

    def resultados(self) -> dict:
        return self.respuesta
```

### Paso B3. Comprobar el repositorio al entregar

- [ ] Crea `pruebas/test_evaluacion.py`:

```python
REPO = "https://github.com/killa/lab"
CIERRE = datetime(2027, 2, 5, 20, 0, tzinfo=UTC)
DATOS = {"repositorio_url": REPO, "presentacion_url": "https://slides.ejemplo.com/1"}


def exigir_github(sistema) -> None:
    sistema.sql("update parametros set valor = 1 where clave = 'repositorio_github'")


@pytest.mark.parametrize("url", [REPO, f"{REPO}/", f"{REPO}.git"])
def test_repositorio_se_guarda_igual(url):
    assert validar_repositorio(url) == REPO


@pytest.mark.parametrize(
    "url",
    ["https://gitlab.com/a/b", "https://github.com/killa", f"{REPO}/tree/main", "https://github.com.malo.ec/a/b"],
)
def test_repositorio_que_no_es_de_github(url):
    with pytest.raises(DatoInvalido):
        validar_repositorio(url)


def test_repositorio_privado_se_avisa_al_entregar(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    exigir_github(sistema)
    respuesta = lider.post("/api/equipo/entregas", data=DATOS)
    assert (respuesta.status_code, respuesta.json()["codigo"]) == (422, "repositorio_no_visible")
    assert respuesta.json()["campo"] == "repositorio_url"
    sistema.repositorios.commits[REPO] = "a" * 40
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "a" * 40}]


def test_github_caido_no_impide_entregar(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    exigir_github(sistema)
    sistema.repositorios.caido = True
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.sql("select commit_sha, commit_en from entregas") == [{"commit_sha": None, "commit_en": None}]


def test_sin_el_parametro_no_se_consulta_github(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.repositorios.consultas == []
```

- [ ] Ejecuta las pruebas y confirma que fallan.
- [ ] `dominio/evaluacion.py`: `validar_repositorio(url: str) -> str`, con campo `repositorio_url` y mensaje "Pega la dirección del repositorio, como https://github.com/usuario/proyecto". Usa las mismas reglas que SkillProof:

```python
REPOSITORIO = re.compile(
    r"https://github\.com/([A-Za-z0-9][A-Za-z0-9-]{0,38})/([A-Za-z0-9._-]{1,100}?)(?:\.git)?/?"
)  # con fullmatch; se guarda como https://github.com/<dueño>/<nombre>
```

- [ ] `entregar_proyecto`: si `repositorio_github` vale 1, valida y consulta GitHub **antes** de abrir la transacción que guarda y antes del archivo temporal. `RepositorioNoVisible` sale con `campo="repositorio_url"`; cualquier otro error deja el commit en `None`. La hora de llegada se sigue tomando al principio.
- [ ] `crear_entrega` recibe `commit: str | None`. Si hay commit, `commit_en` es la hora de llegada.
- [ ] Repite las pruebas, también `test_flujo.py`. Todas deben pasar.

### Paso B4. Congelar al cierre

- [ ] Pruebas nuevas. `entregado(sistema)` agrupa: equipo confirmado, evento empezado, `exigir_github`, commit `"a" * 40` y entrega.

```python
def test_congela_el_ultimo_commit_solo_despues_del_cierre(sistema):
    entregado(sistema)
    sistema.repositorios.commits[REPO] = "b" * 40
    sistema.ahora = CIERRE
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "a" * 40}]
    sistema.ahora = CIERRE + timedelta(seconds=1)
    congelar_commits(sistema.recursos())
    sistema.repositorios.commits[REPO] = "c" * 40  # lo que se suba después no cuenta
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "b" * 40}]


def test_si_se_amplia_el_plazo_se_vuelve_a_congelar(sistema):
    entregado(sistema)
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    sistema.sql("update evento set entrega_cierra = entrega_cierra + interval '1 hour'")
    sistema.repositorios.commits[REPO] = "d" * 40
    sistema.ahora = CIERRE + timedelta(minutes=61)
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "d" * 40}]


def test_si_el_repositorio_desaparece_queda_el_commit_de_la_entrega(sistema):
    entregado(sistema)
    sistema.repositorios.commits.clear()
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    fila = sistema.sql("select commit_sha, commit_error, commit_en from entregas")[0]
    assert (fila["commit_sha"], fila["commit_en"]) == ("a" * 40, sistema.ahora)
    assert fila["commit_error"]


def test_github_caido_se_reintenta_en_la_siguiente_ronda(sistema):
    entregado(sistema)
    sistema.ahora = CIERRE + timedelta(minutes=1)
    sistema.repositorios.caido = True
    congelar_commits(sistema.recursos())
    sistema.repositorios.caido = False
    sistema.repositorios.commits[REPO] = "b" * 40
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "b" * 40}]
```

- [ ] `congelar_commits(r: Recursos) -> None`. No hace nada si el parámetro vale 0, si no pasó la hora límite o si la evaluación ya empezó. Consulta GitHub **fuera** de la transacción y guarda cada equipo por separado. Si GitHub falla de forma pasajera, termina la ronda.
- [ ] Consulta para `Almacen.por_congelar(cierre)`. Al guardar se repite la condición sobre `commit_en`:

```sql
select id, repositorio_url from (
  select distinct on (equipo_id) id::text, repositorio_url, commit_en
  from entregas order by equipo_id, version desc
) ultimas
where commit_en is null or commit_en < :cierre
```

> El commit se lee hasta un minuto después del cierre, o más si GitHub no responde. No uses la fecha de un commit como prueba de la hora: la pone el autor.

### Paso B5. Enviar, cerrar y consultar

**Funciones de `dominio/evaluacion.py`**

```python
def ver(r: Recursos, quien: Sesion | None) -> Fila: ...
def ordenar(r: Recursos, quien: Sesion | None, accion: str) -> None: ...
def enviar_siguiente_entrega(r: Recursos, evaluador: Evaluador) -> bool: ...
def cerrar_envio(r: Recursos, evaluador: Evaluador) -> None: ...
def actualizar_resultados(r: Recursos, evaluador: Evaluador) -> None: ...
```

`ver` y `ordenar` exigen el permiso `entregas`. Cada orden queda en la bitácora como `evaluacion_<accion>`:

| `accion` | Condición | Efecto |
|---|---|---|
| `iniciar` | Integración activa, plazo cerrado, todo congelado, al menos un commit y sin empezar | Crea `evaluacion` y una fila `pendiente` por cada última entrega con commit |
| `reintentar` | Empezada y sin cerrar | Las fallidas vuelven a `pendiente` con 0 intentos |
| `continuar` | Empezada, sin cerrar y con alguna enviada | `omitir_fallidas = true` |
| `consultar` | Cerrada | `terminada_en = null`, para volver a leer resultados |

Si no se cumple la condición, responde 409 con `ConflictoDeEstado` y un mensaje que diga qué falta.

- [ ] Escribe las pruebas. `lista(sistema, n)` deja `n` equipos con entrega congelada y la evaluación iniciada:

| Prueba | Debe comprobar |
|---|---|
| `test_no_se_envia_antes_del_cierre` | `iniciar` da 409 hasta que pasa la hora y todo está congelado |
| `test_iniciar_dos_veces` | La segunda da 409 y no duplica filas |
| `test_sin_skillproof_no_se_inicia` | Con `skillproof_url=""`, `activa` es falso e `iniciar` da 409 |
| `test_envia_codigo_y_no_datos_personales` | `evaluador.enviadas` es exactamente `{codigo: (REPO, "a" * 40)}` |
| `test_falla_pasajera_espera_y_no_repite_las_enviadas` | Con `EvaluadorNoDisponible`, sigue `pendiente`, `intentos` es 1 y `proximo_intento` es posterior. La otra ya está `enviada` |
| `test_agotar_intentos_marca_error` | Con `evaluacion_intentos` fallas, queda en `error` |
| `test_rechazo_definitivo_no_se_reintenta` | Con `EntregaRechazada`, queda en `error` al primer intento |
| `test_no_cierra_con_fallidas_sin_permiso` | `cerrado_con` es `None`. Tras `continuar`, es la cantidad de enviadas |
| `test_guarda_resultados_y_alertas` | Con el JSON de la sección 3: total 82.5, un criterio y una alerta en **ambos** equipos |
| `test_no_termina_hasta_comparar_el_codigo` | Con `similarity_ready: false`, `terminada_en` sigue nulo |
| `test_respuesta_con_equipo_desconocido` | Un código que no existe se ignora sin error |
| `test_no_se_mueve_el_cierre_con_la_evaluacion_iniciada` | `PATCH /api/admin/evento` con otra hora da 409; con otro costo, funciona |
| `test_el_lider_no_ve_la_evaluacion` | `GET /api/equipo/entregas` no contiene `total`, `criterios` ni `commit_error` |

- [ ] Implementa con estas reglas:
  - **Enviar:** toma una fila con `for update skip locked`, igual que `tomar_correo`. La espera es `min(2 ** (intentos - 1), 30)` minutos.
  - **Cerrar:** cuando no quedan pendientes, hay al menos una enviada y no hay fallidas o se eligió omitirlas. Un error queda en `evaluacion.ultimo_error` y se reintenta en la siguiente ronda.
  - **Consultar:** solo entre `cerrada_en` y `terminada_en`. `scored` pasa a `calificada`; `error` y `canceled`, a `error`; el resto sigue `enviada`.
  - **Terminar:** con el evento en `review` o `published` y `similarity_ready` verdadero.
  - `criterios` guarda `[{"nombre", "peso", "nota", "motivo"}]`. `alertas` guarda `[{"codigo", "senal", "puntaje"}]`, donde `codigo` es el **otro** equipo.
  - `enlace` es `{skillproof_url}/org/integrity/{event.id}`, solo si `event.id` es un UUID válido.
  - `guardar_evento` rechaza cambiar `entrega_cierra` si ya existe `evaluacion`.
- [ ] `tareas.py`: agrega `cada_minuto(congelar_commits)`. Si hay URL y clave, agrega también enviar (en bucle, hasta que devuelva `False` o pidan detener), cerrar y consultar, todas cada minuto. Si falta una de las dos, registra una advertencia y no agrega esas tres.

### Paso B6. API y pantalla

- [ ] `esquemas.py`:

```python
class CriterioEvaluado(BaseModel):
    nombre: str
    peso: float
    nota: int | None
    motivo: str


class AlertaCodigo(BaseModel):
    codigo: str
    senal: str
    puntaje: float


class EvaluacionAdmin(BaseModel):
    activa: bool
    plazo_cerrado: bool
    por_congelar: int
    sin_codigo: list[str]
    pendientes: int
    enviadas: int
    calificadas: int
    fallidas: int
    iniciada_en: datetime | None
    cerrada_en: datetime | None
    terminada_en: datetime | None
    enlace: str | None
    ultimo_error: str | None


class OrdenEvaluacion(BaseModel):
    accion: Literal["iniciar", "reintentar", "continuar", "consultar"]
```

  `EntregaAdmin` gana `commit_sha`, `commit_error`, `evaluacion_estado`, `evaluacion_error` y `evaluacion_total` (todos opcionales), más `criterios: list[CriterioEvaluado]` y `alertas: list[AlertaCodigo]`. **No los agregues a `Entrega`**, que es la que ve el líder.

- [ ] `ultimas_entregas` añade `left join evaluaciones v on v.entrega_id = n.id` y `coalesce(v.criterios, '[]')`, igual con `alertas`.
- [ ] `admin.py`: `GET /api/admin/evaluacion` devuelve `EvaluacionAdmin` y `POST /api/admin/evaluacion` recibe `OrdenEvaluacion` y responde 204.
- [ ] Agrega ambas a `MATRIZ` en `test_permisos.py`, para `OPERACION`.
- [ ] Regenera los tipos: `uv run python exportar_openapi.py` en `backend/` y `npm run api:tipos` en `frontend/`.
- [ ] `Evaluacion.tsx`, encima de la lista. Si `activa` es falso, no muestra nada:

| Momento | Texto | Botón |
|---|---|---|
| Plazo abierto | Podrás enviar las entregas a SkillProof cuando pase la hora límite. | — |
| Faltan commits | Guardando el código de los equipos. Faltan {n}. | — |
| Todo listo | {n} entregas listas. Al enviarlas ya no podrás cambiar la hora límite. | Enviar a SkillProof (pide confirmación) |
| Enviando | Enviadas {n} de {total}. | — |
| Hay fallidas | {n} entregas no se pudieron enviar. | Reintentar · Continuar sin ellas |
| Calificando | SkillProof está analizando el código. Calificadas {n} de {total}. | — |
| Terminado | Análisis terminado. | Volver a consultar · Ver comparación de código |

  Si hay equipos en `sin_codigo`, lista sus códigos con "El jurado debe revisarlos a mano". Mientras haya trabajo en curso, llama a `router.refresh()` cada 30 segundos.

- [ ] En cada entrega muestra:
  - Los 7 primeros caracteres del commit, enlazados a `{repositorio_url}/commit/{commit_sha}`.
  - "Nota sugerida por IA: {total} de 100. La decisión es del jurado."
  - Un `<details>` con cada criterio, su nota y su motivo.
  - Las alertas como "Código parecido al de HS-0004 (72 %). Revísalo antes de decidir." Nunca las presentes como copia confirmada.

| `senal` | Texto |
|---|---|
| `same_repo` | Mismo repositorio |
| `same_fork_parent` | Copias del mismo proyecto |
| `identical_files` | Archivos idénticos |
| `shared_code` y cualquier otra | Código parecido |

- [ ] En `Entregar.tsx`, muestra el error `repositorio_no_visible` junto al campo. El componente ya lo hace si llega `campo`; solo compruébalo.

### Paso B7. Variables, textos y especificación

- [ ] `.env.example`:

```bash
# SkillProof, opcional. Sin estas dos, las entregas se revisan solo en Hatary
SKILLPROOF_URL=
SKILLPROOF_CLAVE=
# Token de GitHub sin ningún permiso. Sin él, GitHub permite 60 consultas por hora
GITHUB_TOKEN=
```

- [ ] `docker-compose.dokploy.yml`: `SKILLPROOF_URL: ${SKILLPROOF_URL:-}` y `GITHUB_TOKEN: ${GITHUB_TOKEN:-}` van en `x-backend`. La clave va **solo** en `hatary-tareas`:

```yaml
  hatary-tareas:
    <<: *backend
    environment:
      <<: *entorno-backend
      SKILLPROOF_CLAVE: ${SKILLPROOF_CLAVE:-}
```

- [ ] `docker-compose.pruebas.yml`: agrega `SKILLPROOF_URL: ""`, `SKILLPROOF_CLAVE: ""` y `GITHUB_TOKEN: ""` a `x-entorno`. Si no, las pruebas de extremo a extremo tomarían los valores reales del `.env`.
- [ ] **Adelantar, antes del 18 de enero** (necesita la migración del paso B1). `/uso-de-datos`: muestra la sección "Evaluación del código" solo si `datos_evaluacion` está confirmado. Propuesta para que la UTA la apruebe:

> El código que entregas se analiza con SkillProof, un servicio externo que usa inteligencia artificial de Google (Gemini). Le enviamos el código HS del equipo, la dirección del repositorio público y la versión entregada. No le enviamos nombres, correos ni celulares, pero el repositorio puede mostrar los usuarios de GitHub de quienes lo escribieron. La herramienta sugiere notas y avisa si hay código parecido; las decisiones las toma el jurado.

- [ ] Si se publica, cambia también `version_textos` y añade la regla del repositorio público en `reglas`.
- [ ] Actualiza `ESPECIFICACION.md`: sección 2 (la calificación con IA deja de estar fuera), 3 (SkillProof y GitHub como servicios externos opcionales), 6 (repositorio público y commit congelado), 7 (migración `0006`), 8 (ruta y tareas), 10 (servicios que intervienen), 11 (variables) y 14 (este trabajo como fase propia).

### Verificación de la parte B

```powershell
# backend/, con DATABASE_URL_PRUEBAS definida
uv run ruff check . ; uv run ruff format --check . ; uv run lint-imports ; uv run pytest
# frontend/
npm run lint ; npm run tipos ; npm test ; npm run build
```

- [ ] Pasa todo, también las pruebas de extremo a extremo del `README.md`.
- [ ] Con las variables vacías, `/admin/entregas` se ve y funciona como antes.

```bash
git add backend frontend docs docker-compose.dokploy.yml docker-compose.pruebas.yml .env.example
git commit -m "feat: evaluar las entregas con SkillProof"
```

---

## 7. Parte C: configurar y desplegar

El *push* a `main` redespliega Hatary, así que hazlo cuando la organización lo apruebe.

### En SkillProof
- [ ] Aplica la migración y despliega la versión con las rutas nuevas.
- [ ] Configura `GITHUB_TOKEN`. Es opcional en SkillProof, pero sin él un evento con varios equipos agota las 60 consultas por hora.
- [ ] Mantén el contenedor siempre encendido (`--min-instances 1 --no-cpu-throttling`), porque califica en segundo plano.
- [ ] Pon una alerta de gasto en Google Cloud.
- [ ] Crea **dos eventos**, uno para el ensayo y otro para el día real:

| Campo | Valor |
|---|---|
| Acceso | Por invitación, con la lista vacía: nadie entra por SkillProof |
| Inicio | El mismo de Hatary. Sirve para señalar commits anteriores al evento |
| Hora límite | **Al menos dos días después** de la de Hatary. SkillProof no permite cambiarla y cierra solo al llegar |
| Idioma | Español |
| Entrevistas | Desactivadas |
| Código inicial | El repositorio base, si la organización entrega uno. Así no cuenta como copia |
| Criterios | Los del evento que se puedan ver en el código, con sus pesos |

- [ ] Crea una clave por evento con `scripts/integration-key.mjs create`. Envíala por un gestor de contraseñas, nunca por chat ni correo.
- [ ] Invita a los organizadores que revisarán la comparación, con rol `organizer` o `auditor`.

### En Hatary
- [ ] Crea un token de GitHub de grano fino, **sin permisos** y con acceso solo a repositorios públicos. Que venza después del evento.
- [ ] Carga `SKILLPROOF_CLAVE` y `GITHUB_TOKEN` en Dokploy, con la clave del evento **de ensayo**, y despliega.
- [ ] En `/admin/seguridad`, escribe la dirección de SkillProof y compara las rutas, los estados y los errores con los del *pull request* aceptado.
- [ ] En la misma pantalla, pon `repositorio_github` en 1. Si falta la clave, `/admin/entregas` lo avisa al enviar.

---

## 8. Parte D: ensayo (25 al 29 de enero)

Con al menos cuatro equipos ficticios y repositorios reales:

| Equipo | Repositorio | Resultado esperado |
|---|---|---|
| 1 | Proyecto normal | Nota y motivos en español |
| 2 | Copia parcial del equipo 1 | Alerta en ambos equipos |
| 3 | Privado | No deja entregar hasta que sea público |
| 4 | Público al entregar y borrado después del cierre | Aparece como fallido y se puede continuar sin él |

- [ ] Sube un commit **después** del cierre y comprueba que no cuenta.
- [ ] Amplía la hora límite antes de enviar y comprueba que el código se vuelve a guardar.
- [ ] Pon una clave incorrecta a mitad del envío, corrígela y comprueba que continúa sin repetir equipos.
- [ ] Entra con el rol Finanzas y confirma que no ve la evaluación.
- [ ] **Mide el tiempo:** minutos por proyecto × equipos esperados ÷ `JUDGE_CONCURRENCY` (1 por defecto). Si no alcanza antes de la premiación, sube ese valor en SkillProof y repite el ensayo.
- [ ] El jurado compara las notas sugeridas con las suyas y decide si le sirven.

**Se usa el día del evento solo si** todo lo anterior funcionó, el tiempo alcanza y los textos están aprobados. Si no, se aplica el plan B.

### Preparar el evento real
- [ ] Borra los equipos de ensayo y limpia la evaluación:

```sql
begin;
delete from evaluaciones;
delete from evaluacion;
commit;
```

- [ ] Cambia `SKILLPROOF_CLAVE` por la del evento real, vuelve a desplegar y revoca la del ensayo.

---

## 9. El día del evento

| Momento | Qué hacer |
|---|---|
| Antes de empezar | Confirmar que SkillProof responde (`/api/healthz`) y que el evento real está abierto |
| Una hora antes del cierre | Publicar un aviso: repositorio público y último commit subido |
| Al cierre | Esperar a que `/admin/entregas` diga que todo está listo |
| Después | Confirmar que nadie pedirá más plazo y pulsar **Enviar a SkillProof** |
| Mientras analiza | El jurado empieza su revisión. No espera a la IA |
| Al terminar | Revisar cada alerta en SkillProof antes de hablar con un equipo |

### Si algo falla

| Problema | Qué hacer |
|---|---|
| SkillProof no responde | Hatary reintenta solo. Si no vuelve a tiempo, plan B |
| "Clave no válida" | Corregir `SKILLPROOF_CLAVE` en Dokploy, volver a desplegar y pulsar **Reintentar** |
| "El evento ya cerró" | Pasó la hora límite de SkillProof. Hace falta un evento y una clave nuevos |
| GitHub no responde al cierre | Hatary lo intenta cada minuto. El código sigue en GitHub |
| Una entrega falla en SkillProof | Usar "Judge again" allí y **Volver a consultar** en Hatary |

**Plan B:** el jurado revisa los repositorios y presentaciones en `/admin/entregas`, como estaba previsto sin integración. Las entregas y los commits ya están guardados en Hatary. Para ocultar el panel, vacía la dirección en `/admin/seguridad`. No hace falta desplegar.

---

## 10. Después del evento

- [ ] Exporta los resultados que la organización deba conservar.
- [ ] Revoca la clave (`integration-key.mjs revoke`), borra el token de GitHub y vacía las dos variables y la dirección en `/admin/seguridad`.
- [ ] En el plazo prometido, borra el evento en SkillProof. No tiene botón para eso: lo hace SebasTix02 en la base. Al borrarlo se eliminan entregas, notas y alertas, pero **no** los análisis de `repo_analyses` y `repos`, que son compartidos: hay que borrarlos aparte.
- [ ] Si un equipo se retira después del envío, pide borrar su entrega en SkillProof. Hatary solo borra lo suyo.
- [ ] Deja constancia de lo que se borró y cuándo.

---

## 11. Qué está comprobado y qué falta

**Comprobado el 23 de diciembre de 2026**
- Las dos migraciones se aplicaron en PostgreSQL 17 sobre las anteriores de cada proyecto. En SkillProof pasaron sus seis suites de base y la nueva.
- Las consultas de congelar, crear evaluaciones y listar entregas dieron el resultado esperado, y revertir la migración de Hatary funcionó.
- GitHub respondió 200 a `commits/HEAD`, 422 a un commit inexistente y 404 a un repositorio inexistente. Sin token, el límite es de 60 consultas por hora.

**Sin comprobar**
- El TypeScript nuevo de las rutas, la clave y el script solo pasó una revisión de sintaxis. Falta la de tipos y las pruebas (paso A5).
- La parte B contra un SkillProof real: sus pruebas pasan, pero con un SkillProof simulado.
- El 409 de GitHub para un repositorio vacío y el tiempo real de calificación.
- Que la versión desplegada de SkillProof sea la misma que la del repositorio.
