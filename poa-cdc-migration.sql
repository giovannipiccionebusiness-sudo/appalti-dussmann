begin;
insert into n157_private.poa_revision(cdc) values('N153'),('N148') on conflict do nothing;
create or replace function public.n157_poa(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_cdc text:=coalesce(p_payload->>'cdc','N157'); auth jsonb; uid text; rev bigint; f jsonb; r jsonb; prior jsonb; n integer:=0;
begin
 auth:=public.n157_access('me',jsonb_build_object('token',p_payload->>'token'));
 if auth ? 'error' then return auth;end if;
 if (auth->'user'->>'mustChange')::boolean then return jsonb_build_object('error','Cambia prima il PIN temporaneo.','status',403);end if;
 if v_cdc not in ('N157','N153','N148') or not (auth->'user'->'cdcs' ? v_cdc) then return jsonb_build_object('error','CDC non autorizzato.','status',403);end if;
 uid:=auth->'user'->>'id';
 if p_action='state' then
  select revision into rev from n157_private.poa_revision where cdc=v_cdc;
  return jsonb_build_object('revision',rev,'canImport',true,
   'files',coalesce((select jsonb_agg(jsonb_build_object('id',id,'filename',filename,'months',months,'rows',row_count,'createdAt',created_at,'sha256',sha256) order by created_at desc) from n157_private.poa_imports where cdc=v_cdc),'[]'::jsonb),
   'rows',coalesce((select jsonb_agg(data||jsonb_build_object('fileId',file_id,'filename',i.filename)) from n157_private.poa_rows r join n157_private.poa_imports i on i.id=r.file_id where r.cdc=v_cdc and (p_payload->>'month'='all' or r.month=p_payload->>'month')),'[]'::jsonb));
 end if;
 if p_action='file' then
  return jsonb_build_object('path',(select path from n157_private.poa_imports where id=(p_payload->>'id')::uuid and cdc=v_cdc));
 end if;
 if p_action='authorize' then return jsonb_build_object('ok',true);end if;
 if p_action<>'commit' then return jsonb_build_object('error','Operazione non consentita.','status',403);end if;
 select revision into rev from n157_private.poa_revision where cdc=v_cdc for update;
 if rev<>(p_payload->>'revision')::bigint then return jsonb_build_object('error','Archivio aggiornato da un altro dispositivo. Ripeti l’anteprima.','status',409);end if;
 if jsonb_array_length(p_payload->'files') not between 1 and 12 then raise exception 'Invalid batch';end if;
 for f in select value from jsonb_array_elements(p_payload->'files') loop
  if f->>'path' not like v_cdc||'/poa/%' then raise exception 'Percorso POA non autorizzato';end if;
  if exists(select 1 from n157_private.poa_imports where cdc=v_cdc and sha256=f->>'sha256') then return jsonb_build_object('error','File già importato: '||(f->>'filename'),'status',409);end if;
 end loop;
 -- All validation precedes writes. Transaction failures roll back the entire batch.
 for f in select value from jsonb_array_elements(p_payload->'files') loop
  insert into n157_private.poa_imports(id,cdc,filename,sha256,path,months,row_count,created_by)
   values((f->>'id')::uuid,v_cdc,f->>'filename',f->>'sha256',f->>'path',array(select jsonb_array_elements_text(f->'months')),coalesce((f->>'sourceCount')::integer,jsonb_array_length(f->'rows')),uid);
  for r in select value from jsonb_array_elements(f->'rows') loop
   select data into prior from n157_private.poa_rows where cdc=v_cdc and month=r->>'month' and key=r->>'key';
   if prior is not null and (prior->'freq'<>r->'freq' or prior->'days'<>r->'days' or prior->'weekDays' is distinct from r->'weekDays' or prior->'variants' is distinct from r->'variants') and not coalesce((p_payload->>'replace')::boolean,false) then raise exception 'Conflitto: ripetere anteprima e autorizzare sostituzione';end if;
   insert into n157_private.poa_rows(cdc,month,key,data,file_id) values(v_cdc,r->>'month',r->>'key',r,(f->>'id')::uuid)
    on conflict(cdc,month,key) do update set data=excluded.data,file_id=excluded.file_id;
   n:=n+coalesce(jsonb_array_length(r->'variants'),1);
  end loop;
 end loop;
 update n157_private.poa_revision set revision=revision+1 where cdc=v_cdc;
 return jsonb_build_object('ok',true,'rows',n,'revision',rev+1);
end $$;
revoke all on function public.n157_poa(text,jsonb) from public,anon,authenticated;
grant execute on function public.n157_poa(text,jsonb) to service_role;


commit;
