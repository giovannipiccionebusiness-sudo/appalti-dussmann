-- Additive migration; existing PINs, documents and sessions are preserved.
begin;
create table n157_private.poa_revision(cdc text primary key, revision bigint not null default 0);
insert into n157_private.poa_revision(cdc) values('N157');
create table n157_private.poa_imports(
 id uuid primary key, cdc text not null, filename text not null, sha256 text not null,
 path text not null unique, months text[] not null, row_count integer not null,
 created_by text not null references n157_private.members(id), created_at timestamptz not null default now(),
 unique(cdc,sha256)
);
create table n157_private.poa_rows(
 cdc text not null, month text not null check(month ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
 key text not null, data jsonb not null,
 file_id uuid not null references n157_private.poa_imports(id), primary key(cdc,month,key)
);
alter table n157_private.poa_revision enable row level security;
alter table n157_private.poa_imports enable row level security;
alter table n157_private.poa_rows enable row level security;
revoke all on n157_private.poa_revision,n157_private.poa_imports,n157_private.poa_rows from public,anon,authenticated;
create function public.n157_poa(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare auth jsonb; uid text; rev bigint; f jsonb; r jsonb; prior jsonb; n integer:=0;
begin
 auth:=public.n157_access('me',jsonb_build_object('token',p_payload->>'token'));
 if auth ? 'error' then return auth;end if;
 if (auth->'user'->>'mustChange')::boolean then return jsonb_build_object('error','Cambia prima il PIN temporaneo.','status',403);end if;
 if not (auth->'user'->'cdcs' ? 'N157') then return jsonb_build_object('error','CDC non autorizzato.','status',403);end if;
 uid:=auth->'user'->>'id';
 if p_action='state' then
  select revision into rev from n157_private.poa_revision where cdc='N157';
  return jsonb_build_object('revision',rev,'canImport',uid='giovanni',
   'files',coalesce((select jsonb_agg(jsonb_build_object('id',id,'filename',filename,'months',months,'rows',row_count,'createdAt',created_at,'sha256',sha256) order by created_at desc) from n157_private.poa_imports where cdc='N157'),'[]'::jsonb),
   'rows',coalesce((select jsonb_agg(data||jsonb_build_object('fileId',file_id,'filename',i.filename)) from n157_private.poa_rows r join n157_private.poa_imports i on i.id=r.file_id where r.cdc='N157' and (p_payload->>'month'='all' or r.month=p_payload->>'month')),'[]'::jsonb));
 end if;
 if p_action='file' then
  return jsonb_build_object('path',(select path from n157_private.poa_imports where id=(p_payload->>'id')::uuid and cdc='N157'));
 end if;
 if uid<>'giovanni' then return jsonb_build_object('error','Solo Giovanni può caricare i POA.','status',403);end if;
 if p_action='authorize' then return jsonb_build_object('ok',true);end if;
 if p_action<>'commit' then return jsonb_build_object('error','Operazione non consentita.','status',403);end if;
 select revision into rev from n157_private.poa_revision where cdc='N157' for update;
 if rev<>(p_payload->>'revision')::bigint then return jsonb_build_object('error','Archivio aggiornato da un altro dispositivo. Ripeti l’anteprima.','status',409);end if;
 if jsonb_array_length(p_payload->'files') not between 1 and 12 then raise exception 'Invalid batch';end if;
 for f in select value from jsonb_array_elements(p_payload->'files') loop
  if exists(select 1 from n157_private.poa_imports where cdc='N157' and sha256=f->>'sha256') then return jsonb_build_object('error','File già importato: '||(f->>'filename'),'status',409);end if;
 end loop;
 -- All validation precedes writes. Transaction failures roll back the entire batch.
 for f in select value from jsonb_array_elements(p_payload->'files') loop
  insert into n157_private.poa_imports(id,cdc,filename,sha256,path,months,row_count,created_by)
   values((f->>'id')::uuid,'N157',f->>'filename',f->>'sha256',f->>'path',array(select jsonb_array_elements_text(f->'months')),jsonb_array_length(f->'rows'),uid);
  for r in select value from jsonb_array_elements(f->'rows') loop
   select data into prior from n157_private.poa_rows where cdc='N157' and month=r->>'month' and key=r->>'key';
   if prior is not null and (prior->'freq'<>r->'freq' or prior->'days'<>r->'days') and not coalesce((p_payload->>'replace')::boolean,false) then raise exception 'Conflitto: ripetere anteprima e autorizzare sostituzione';end if;
   insert into n157_private.poa_rows(cdc,month,key,data,file_id) values('N157',r->>'month',r->>'key',r,(f->>'id')::uuid)
    on conflict(cdc,month,key) do update set data=excluded.data,file_id=excluded.file_id;
   n:=n+1;
  end loop;
 end loop;
 update n157_private.poa_revision set revision=revision+1 where cdc='N157';
 return jsonb_build_object('ok',true,'rows',n,'revision',rev+1);
end $$;
revoke all on function public.n157_poa(text,jsonb) from public,anon,authenticated;
grant execute on function public.n157_poa(text,jsonb) to service_role;
commit;
