begin;
create schema if not exists n157_private;
revoke all on schema n157_private from public, anon, authenticated;
create table n157_private.members (
 id text primary key check(id in ('donato','sergio','giovanni','sara')),
 name text not null, pin_hash text not null,
 cdcs text[] not null, must_change boolean not null default true,
 active boolean not null default true, failed integer not null default 0,
 locked_until timestamptz
);
create table n157_private.sessions (
 token_hash text primary key,
 member_id text not null references n157_private.members(id) on delete cascade,
 expires_at timestamptz not null default now()+interval '12 hours'
);
create index n157_sessions_member_idx on n157_private.sessions(member_id);
create index n157_sessions_expiry_idx on n157_private.sessions(expires_at);
create table n157_private.login_limits (
 ip_hash text primary key, attempts integer not null,
 window_start timestamptz not null
);
create table n157_private.assets (
 path text primary key, cdc text not null check(cdc in ('N157','N153','N148')),
 filename text not null, mime text not null, unique(cdc, filename)
);
alter table n157_private.members enable row level security;
alter table n157_private.sessions enable row level security;
alter table n157_private.login_limits enable row level security;
alter table n157_private.assets enable row level security;
revoke all on all tables in schema n157_private from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit)
values ('appalti-riservati','appalti-riservati',false,10485760);

create function public.n157_access(p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 u n157_private.members%rowtype;
 s n157_private.sessions%rowtype;
 a n157_private.assets%rowtype;
 lim n157_private.login_limits%rowtype;
 raw_token text;
 v_pin text;
 v_target text;
begin
 -- This RPC is deliberately callable by service_role only, never by browser roles.
 if p_action='login' then
  if length(coalesce(p_payload->>'ip',''))<>64 then return jsonb_build_object('error','Accesso non disponibile.'); end if;
  insert into n157_private.login_limits(ip_hash,attempts,window_start)
    values(p_payload->>'ip',1,now())
    on conflict(ip_hash) do update set
     attempts=case when n157_private.login_limits.window_start<now()-interval '15 minutes' then 1 else n157_private.login_limits.attempts+1 end,
     window_start=case when n157_private.login_limits.window_start<now()-interval '15 minutes' then now() else n157_private.login_limits.window_start end
    returning * into lim;
  if lim.attempts>30 then return jsonb_build_object('error','Troppi tentativi. Riprova tra 15 minuti.','status',429); end if;
  select * into u from n157_private.members where id=p_payload->>'user' and active for update;
  if not found then
   perform extensions.crypt(coalesce(p_payload->>'pin',''),extensions.gen_salt('bf',10));
   return jsonb_build_object('error','Nome o PIN non valido.','status',401);
  end if;
  if u.locked_until>now() then return jsonb_build_object('error','Troppi tentativi. Riprova tra 15 minuti.','status',429); end if;
  v_pin:=coalesce(p_payload->>'pin','');
  if v_pin!~'^[0-9]{8,12}$' or extensions.crypt(v_pin,u.pin_hash)<>u.pin_hash then
   update n157_private.members set failed=case when u.locked_until is not null then 1 else failed+1 end,
    locked_until=case when (case when u.locked_until is not null then 1 else failed+1 end)>=5 then now()+interval '15 minutes' else null end
    where id=u.id;
   return jsonb_build_object('error','Nome o PIN non valido.','status',401);
  end if;
  update n157_private.members set failed=0,locked_until=null where id=u.id;
  delete from n157_private.sessions where expires_at<now();
  delete from n157_private.login_limits where window_start<now()-interval '1 day';
  raw_token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into n157_private.sessions(token_hash,member_id) values(encode(extensions.digest(raw_token,'sha256'),'hex'),u.id);
  return jsonb_build_object('token',raw_token,'user',jsonb_build_object('id',u.id,'name',u.name,'cdcs',u.cdcs,'mustChange',u.must_change));
 end if;
 select * into s from n157_private.sessions where token_hash=encode(extensions.digest(coalesce(p_payload->>'token',''),'sha256'),'hex') and expires_at>now() for update;
 if not found then return jsonb_build_object('error','Accesso scaduto. Inserisci nuovamente il PIN.','status',401); end if;
 select * into u from n157_private.members where id=s.member_id and active;
 if not found then return jsonb_build_object('error','Accesso non autorizzato.','status',401); end if;
 if p_action='logout' then
  delete from n157_private.sessions where token_hash=s.token_hash;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='me' then
  return jsonb_build_object('user',jsonb_build_object('id',u.id,'name',u.name,'cdcs',u.cdcs,'mustChange',u.must_change));
 end if;
 if p_action='change_pin' then
  v_pin:=coalesce(p_payload->>'pin','');
  if v_pin!~'^[0-9]{8,12}$' then return jsonb_build_object('error','Il PIN deve contenere da 8 a 12 cifre.'); end if;
  if extensions.crypt(v_pin,u.pin_hash)=u.pin_hash then return jsonb_build_object('error','Scegli un PIN diverso da quello temporaneo o attuale.'); end if;
  update n157_private.members set pin_hash=extensions.crypt(v_pin,extensions.gen_salt('bf',10)),must_change=false where id=u.id;
  delete from n157_private.sessions where member_id=u.id and token_hash<>s.token_hash;
  return jsonb_build_object('ok',true);
 end if;
 if u.must_change then return jsonb_build_object('error','Cambia il PIN temporaneo prima di proseguire.','status',403); end if;
 if p_action='asset' then
  if not coalesce(p_payload->>'cdc','')=any(u.cdcs) then return jsonb_build_object('error','Non sei abilitato a questo CDC.','status',403); end if;
  select * into a from n157_private.assets where cdc=p_payload->>'cdc' and filename=p_payload->>'filename';
  if not found then return jsonb_build_object('error','Documento non ancora disponibile.','status',404); end if;
  return jsonb_build_object('path',a.path,'mime',a.mime,'filename',a.filename);
 end if;
 if p_action='reset_pin' and u.id='giovanni' then
  v_target:=p_payload->>'user';
  if v_target not in ('donato','sergio','sara') then return jsonb_build_object('error','Utente non valido.'); end if;
  raw_token:=(10000000+(('x'||substr(encode(extensions.gen_random_bytes(4),'hex'),1,8))::bit(32)::bigint%90000000))::text;
  update n157_private.members set pin_hash=extensions.crypt(raw_token,extensions.gen_salt('bf',10)),must_change=true,failed=0,locked_until=null where id=v_target;
  delete from n157_private.sessions where member_id=v_target;
  return jsonb_build_object('pin',raw_token);
 end if;
 return jsonb_build_object('error','Operazione non consentita.','status',403);
end $$;
revoke all on function public.n157_access(text,jsonb) from public,anon,authenticated;
grant execute on function public.n157_access(text,jsonb) to service_role;
commit;
