-- Calendário CEAM: executar UMA vez no SQL Editor do Supabase do Lanche Coletivo.
-- Não modifica tabelas, usuários, reservas ou permissões do Lanche Coletivo.
-- Reexecutar é seguro: preserva o estado e os códigos já configurados.
begin;

create schema if not exists ceam_private;
revoke all on schema ceam_private from public, anon, authenticated;

create table if not exists ceam_private.control_state (
  id boolean primary key default true check (id),
  year_2027 boolean not null default false,
  locked boolean not null default false,
  revision bigint not null default 0,
  graduation_revision bigint not null default 0,
  lock_revision bigint not null default 0,
  unlock_revision bigint not null default 0
);
insert into ceam_private.control_state (id) values (true) on conflict do nothing;

create table if not exists ceam_private.control_codes (
  effect text primary key check (effect in ('graduate', 'lock', 'unlock', 'owner')),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$')
);
insert into ceam_private.control_codes (effect, code_hash) values
  ('graduate', '5313e5bf17148de844ff74be3663d47c6e361ca469b30a36337701233c89a15e'),
  ('lock', '65daeb378bdec35d90224389f6e10917bcc0b94c90c489014ba156dd6cbf9350'),
  ('unlock', 'aacef67b9a4bde7282d60bb5fe28e3835cdb3dc2af17b36bf8e2241b1564e01b'),
  ('owner', '2652bf77b8318b46269e1dbcaf8a6c007527c6b8622595880cd21b2e49ba779c')
on conflict do nothing;

create table if not exists ceam_private.control_attempts (
  key text primary key, window_start bigint not null, count integer not null
);
create table if not exists ceam_private.control_tickets (
  token_hash text primary key, effect text not null,
  expires_at bigint not null, expected_revision bigint not null
);
create index if not exists ceam_control_ticket_expiry on ceam_private.control_tickets (expires_at);
create table if not exists ceam_private.owner_sessions (
  token_hash text primary key, expires_at bigint not null, lock_revision bigint not null
);
create index if not exists ceam_owner_session_expiry on ceam_private.owner_sessions (expires_at);

-- Defense in depth: no direct table access, even if the schema is accidentally exposed.
alter table ceam_private.control_state enable row level security;
alter table ceam_private.control_codes enable row level security;
alter table ceam_private.control_attempts enable row level security;
alter table ceam_private.control_tickets enable row level security;
alter table ceam_private.owner_sessions enable row level security;
revoke all on all tables in schema ceam_private from public, anon, authenticated;

create or replace function ceam_private.hash(value text)
returns text language sql immutable strict set search_path = ''
as $fn$ select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(value, 'UTF8')), 'hex') $fn$;

create or replace function ceam_private.random_token()
returns text language sql volatile set search_path = ''
as $fn$
  -- Three independent cryptographic UUIDs supply >256 random bits before SHA-256.
  select ceam_private.hash(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text)
$fn$;

create or replace function public.ceam_control_state(p_owner_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $fn$
declare
  s ceam_private.control_state%rowtype;
  owner_until bigint := 0;
  now_ms bigint := (extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
begin
  select * into strict s from ceam_private.control_state where id = true;
  if p_owner_token ~ '^[a-f0-9]{64}$' then
    select expires_at into owner_until from ceam_private.owner_sessions
      where token_hash = ceam_private.hash(p_owner_token)
        and lock_revision = s.lock_revision and expires_at > now_ms;
  end if;
  owner_until := coalesce(owner_until, 0);
  return pg_catalog.jsonb_build_object(
    'year2027', s.year_2027, 'locked', s.locked, 'revision', s.revision,
    'graduationRevision', s.graduation_revision, 'lockRevision', s.lock_revision,
    'unlockRevision', s.unlock_revision, 'ownerAllowed', owner_until > now_ms,
    'ownerUntil', owner_until);
end;
$fn$;

create or replace function public.ceam_control_authorize(p_code text, p_scope text, p_device_id text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $fn$
declare
  s ceam_private.control_state%rowtype;
  now_ms bigint := (extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
  attempt ceam_private.control_attempts%rowtype;
  attempt_key text;
  attempt_limit integer;
  chosen_effect text;
  ticket text;
begin
  if p_device_id is null or p_device_id !~ '^[a-zA-Z0-9-]{8,80}$'
    or p_scope is null or p_scope not in ('launch', 'unlock') then
    return '{"ok":false,"message":"Sessão inválida. Atualize a página."}'::jsonb;
  end if;
  -- All commands take this lock FIRST. Concurrent authorization/execution is serialized.
  select * into strict s from ceam_private.control_state where id = true for update;
  foreach attempt_key in array array['all', 'device:' || p_device_id] loop
    attempt_limit := case when attempt_key = 'all' then 80 else 8 end;
    select * into attempt from ceam_private.control_attempts where key = attempt_key;
    if found and attempt.window_start + 60000 > now_ms and attempt.count >= attempt_limit then
      -- Return a value instead of raising: rejected attempts remain committed.
      return '{"ok":false,"message":"Muitas tentativas. Aguarde um minuto."}'::jsonb;
    end if;
    insert into ceam_private.control_attempts as a (key, window_start, count)
      values (attempt_key, now_ms, 1)
      on conflict (key) do update set
        window_start = case when a.window_start + 60000 > now_ms then a.window_start else now_ms end,
        count = case when a.window_start + 60000 > now_ms then a.count + 1 else 1 end;
  end loop;
  delete from ceam_private.control_attempts where key in (
    select key from ceam_private.control_attempts where window_start < now_ms - 86400000 limit 50);
  if p_code is null or length(p_code) > 64 then return '{"ok":false}'::jsonb; end if;
  select effect into chosen_effect from ceam_private.control_codes
    where code_hash = ceam_private.hash(pg_catalog.upper(pg_catalog.btrim(p_code, E' \t\r\n')))
      and ((p_scope = 'launch' and effect in ('graduate', 'lock'))
        or (p_scope = 'unlock' and effect in ('unlock', 'owner')));
  if not found then return '{"ok":false}'::jsonb; end if;
  delete from ceam_private.control_tickets where token_hash in (
    select token_hash from ceam_private.control_tickets where expires_at <= now_ms limit 50);
  ticket := ceam_private.random_token();
  insert into ceam_private.control_tickets (token_hash, effect, expires_at, expected_revision)
    values (ceam_private.hash(ticket), chosen_effect, now_ms + 60000, s.revision);
  return pg_catalog.jsonb_build_object('ok', true, 'effect', chosen_effect, 'ticket', ticket);
end;
$fn$;

create or replace function public.ceam_control_execute(p_ticket text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $fn$
declare
  s ceam_private.control_state%rowtype;
  ticket ceam_private.control_tickets%rowtype;
  ticket_hash text;
  owner_token text;
  owner_until bigint := 0;
  now_ms bigint := (extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
begin
  if p_ticket is null or p_ticket !~ '^[a-f0-9]{64}$' then
    return '{"ok":false,"message":"Autorização inválida."}'::jsonb;
  end if;
  select * into strict s from ceam_private.control_state where id = true for update;
  ticket_hash := ceam_private.hash(p_ticket);
  select * into ticket from ceam_private.control_tickets where token_hash = ticket_hash for update;
  if not found or ticket.expires_at <= now_ms then
    return '{"ok":false,"message":"Autorização expirada. Digite o código novamente."}'::jsonb;
  end if;
  delete from ceam_private.control_tickets where token_hash = ticket_hash;
  if s.revision <> ticket.expected_revision then
    return '{"ok":false,"message":"O estado mudou. Digite o código novamente."}'::jsonb;
  end if;
  if ticket.effect = 'owner' then
    owner_token := ceam_private.random_token();
    owner_until := now_ms + 604800000;
    insert into ceam_private.owner_sessions (token_hash, expires_at, lock_revision)
      values (ceam_private.hash(owner_token), owner_until, s.lock_revision);
    delete from ceam_private.owner_sessions where token_hash in (
      select token_hash from ceam_private.owner_sessions where expires_at <= now_ms limit 50);
  elsif ticket.effect = 'graduate' and not s.year_2027 then
    s.year_2027 := true; s.revision := s.revision + 1; s.graduation_revision := s.revision;
  elsif ticket.effect = 'lock' and not s.locked then
    s.locked := true; s.revision := s.revision + 1; s.lock_revision := s.revision;
  elsif ticket.effect = 'unlock' and s.locked then
    s.locked := false; s.revision := s.revision + 1; s.unlock_revision := s.revision;
  end if;
  update ceam_private.control_state set year_2027 = s.year_2027, locked = s.locked,
    revision = s.revision, graduation_revision = s.graduation_revision,
    lock_revision = s.lock_revision, unlock_revision = s.unlock_revision where id = true;
  return pg_catalog.jsonb_build_object('ok', true, 'effect', ticket.effect,
    'ownerToken', owner_token, 'ownerUntil', owner_until, 'lockRevision', s.lock_revision,
    'state', public.ceam_control_state(owner_token));
end;
$fn$;

revoke all on all functions in schema ceam_private from public, anon, authenticated;
revoke all on function public.ceam_control_state(text) from public, anon, authenticated;
revoke all on function public.ceam_control_authorize(text, text, text) from public, anon, authenticated;
revoke all on function public.ceam_control_execute(text) from public, anon, authenticated;
grant execute on function public.ceam_control_state(text) to anon, authenticated;
grant execute on function public.ceam_control_authorize(text, text, text) to anon, authenticated;
grant execute on function public.ceam_control_execute(text) to anon, authenticated;

-- Run the real handlers in a subtransaction that is ALWAYS rolled back.
-- No visitor can see these test activations; failures roll back the entire installation.
do $test$
declare
  a jsonb; b jsonb; r jsonb; owner_token text; initial_state jsonb;
  i integer; now_ms bigint := (extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint;
begin
  initial_state := public.ceam_control_state();
  begin
    update ceam_private.control_state set year_2027 = false, locked = false, revision = 0,
      graduation_revision = 0, lock_revision = 0, unlock_revision = 0 where id = true;
    delete from ceam_private.control_attempts;
    -- Tests use temporary hashes, preserving any custom codes after rollback.
    update ceam_private.control_codes set code_hash = ceam_private.hash(case effect
      when 'graduate' then '2027' when 'lock' then 'DELETE' when 'unlock' then '2DOPE' else 'DONO' end);
    a := public.ceam_control_authorize('wrong', 'launch', 'selftest-device');
    if (a->>'ok')::boolean is distinct from false then raise exception 'Código inválido foi aceito'; end if;
    a := public.ceam_control_authorize('DONO', 'launch', 'selftest-device');
    if (a->>'ok')::boolean is distinct from false then raise exception 'Escopo inválido foi aceito'; end if;
    a := public.ceam_control_execute(repeat('0', 64));
    if (a->>'ok')::boolean is distinct from false then raise exception 'Ticket forjado foi aceito'; end if;
    a := public.ceam_control_authorize(' 2027 ', 'launch', 'selftest-device');
    if (a->>'ok')::boolean is distinct from true or (public.ceam_control_state()->>'year2027')::boolean then
      raise exception 'A autorização não pode mudar o ano'; end if;
    r := public.ceam_control_execute(a->>'ticket');
    if (r->>'ok')::boolean is distinct from true or not (r->'state'->>'year2027')::boolean then
      raise exception 'Falha na graduação'; end if;
    r := public.ceam_control_execute(a->>'ticket');
    if (r->>'ok')::boolean is distinct from false then raise exception 'Ticket repetido foi aceito'; end if;
    a := public.ceam_control_authorize('DELETE', 'launch', 'selftest-device');
    b := public.ceam_control_authorize('DELETE', 'launch', 'selftest-device');
    perform public.ceam_control_execute(a->>'ticket');
    r := public.ceam_control_execute(b->>'ticket');
    if (r->>'ok')::boolean is distinct from false then raise exception 'Revisão antiga foi aceita'; end if;
    a := public.ceam_control_authorize('DoNo', 'unlock', 'selftest-device');
    r := public.ceam_control_execute(a->>'ticket'); owner_token := r->>'ownerToken';
    if (r->>'ok')::boolean is distinct from true or not (public.ceam_control_state(owner_token)->>'ownerAllowed')::boolean
      or (public.ceam_control_state()->>'ownerAllowed')::boolean
      or not (public.ceam_control_state()->>'locked')::boolean then
      raise exception 'O acesso de dono não ficou isolado'; end if;
    if exists(select 1 from ceam_private.owner_sessions where token_hash = owner_token) then
      raise exception 'Token de dono foi armazenado sem hash'; end if;
    a := public.ceam_control_authorize('2dope', 'unlock', 'selftest-device');
    r := public.ceam_control_execute(a->>'ticket');
    if (r->'state'->>'locked')::boolean or not (r->'state'->>'year2027')::boolean then
      raise exception 'Desbloqueio perdeu o ano'; end if;
    a := public.ceam_control_authorize('DELETE', 'launch', 'selftest-new-device');
    perform public.ceam_control_execute(a->>'ticket');
    if (public.ceam_control_state(owner_token)->>'ownerAllowed')::boolean then
      raise exception 'Sessão antiga sobreviveu a outro bloqueio'; end if;
    a := public.ceam_control_authorize('DONO', 'unlock', 'selftest-new-device');
    update ceam_private.control_tickets set expires_at = now_ms - 1
      where token_hash = ceam_private.hash(a->>'ticket');
    r := public.ceam_control_execute(a->>'ticket');
    if (r->>'ok')::boolean is distinct from false then raise exception 'Ticket expirado foi aceito'; end if;
    a := public.ceam_control_authorize('DONO', 'unlock', 'selftest-new-device');
    r := public.ceam_control_execute(a->>'ticket');
    update ceam_private.owner_sessions set expires_at = now_ms - 1
      where token_hash = ceam_private.hash(r->>'ownerToken');
    if (public.ceam_control_state(r->>'ownerToken')->>'ownerAllowed')::boolean then
      raise exception 'Sessão expirada foi aceita'; end if;
    for i in 1..8 loop perform public.ceam_control_authorize('wrong', 'launch', 'limit-device'); end loop;
    a := public.ceam_control_authorize('2027', 'launch', 'limit-device');
    if coalesce(a->>'message', '') not like 'Muitas tentativas%' then raise exception 'Limite por navegador falhou'; end if;
    for i in 1..80 loop perform public.ceam_control_authorize('wrong', 'launch', 'rotating-device-' || i); end loop;
    a := public.ceam_control_authorize('2027', 'launch', 'another-device');
    if coalesce(a->>'message', '') not like 'Muitas tentativas%' then raise exception 'Limite global falhou'; end if;
    if pg_catalog.has_schema_privilege('anon', 'ceam_private', 'USAGE')
      or pg_catalog.has_table_privilege('anon', 'ceam_private.control_codes', 'SELECT')
      or pg_catalog.has_table_privilege('authenticated', 'ceam_private.owner_sessions', 'SELECT') then
      raise exception 'Tabelas privadas ficaram acessíveis'; end if;
    raise exception using errcode = 'ZC001', message = 'CEAM_TESTS_OK_ROLLBACK';
  exception when sqlstate 'ZC001' then
    null; -- Restores all previous state, codes, tickets and sessions atomically.
  end;
  if public.ceam_control_state() <> initial_state then raise exception 'Teste não restaurou o estado'; end if;
end;
$test$;

notify pgrst, 'reload schema';
commit;
select 'CEAM instalado. Testes passaram; estado anterior preservado.' as resultado,
  public.ceam_control_state() as estado;
