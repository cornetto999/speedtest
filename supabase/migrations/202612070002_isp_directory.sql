-- Public discovery metadata is separate from authorized measurement endpoints.
create table public.isp_providers (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null check (length(provider_name) between 1 and 200),
  provider_slug text not null unique check (length(provider_slug) between 1 and 240),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  provider_category text not null check (provider_category in ('major_network','regional_or_independent')),
  website_url text check (website_url is null or website_url ~ '^https://'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.directory_sync_runs (
  id uuid primary key default gen_random_uuid(), source_url text not null,
  source_kind text not null check (source_kind in ('third_party_directory','licensed_feed')),
  snapshot_date date not null, discovered_at timestamptz not null,
  source_manifest jsonb not null, counts jsonb not null,
  completed_at timestamptz not null default now()
);
create table public.ookla_servers (
  id uuid primary key default gen_random_uuid(), ookla_server_id bigint not null unique check (ookla_server_id between 1 and 2147483647),
  provider_id uuid not null references public.isp_providers(id),
  server_name text not null check(length(server_name) between 1 and 400),
  host text not null check (host ~ '^[a-zA-Z0-9][a-zA-Z0-9.-]{1,251}[a-zA-Z0-9]$' and host !~ '\.\.'),
  port integer not null check (port between 1 and 65535), city text not null check (length(city) between 1 and 150),
  province text, region text, country text not null default 'Philippines' check (country='Philippines'),
  latitude numeric check (latitude between -90 and 90), longitude numeric check (longitude between -180 and 180),
  protocol text not null default 'ookla' check (protocol='ookla'),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','retired')),
  administrative_status text not null default 'active' check (administrative_status in ('active','maintenance','retired')),
  test_enabled boolean not null default false,
  verification_expires_at timestamptz, authorization_ref text,
  last_checked_at timestamptz, source_url text not null check(source_url ~ '^https://'), source_date date not null,
  location_source text, last_seen_at timestamptz not null, sync_run_id uuid references public.directory_sync_runs(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not test_enabled or (verification_status='verified' and administrative_status='active' and verification_expires_at is not null and authorization_ref is not null))
);
create index ookla_servers_provider on public.ookla_servers(provider_id);
create index ookla_servers_location on public.ookla_servers(region,province,city);
create index ookla_servers_status on public.ookla_servers(administrative_status,verification_status,verification_expires_at);
create index ookla_servers_host on public.ookla_servers(host);
create table public.server_metadata_history (
  id uuid primary key default gen_random_uuid(), server_id uuid not null references public.ookla_servers(id),
  previous_metadata jsonb not null, changed_at timestamptz not null default now(), sync_run_id uuid references public.directory_sync_runs(id)
);
create index server_metadata_history_server on public.server_metadata_history(server_id,changed_at desc);
create table public.server_availability (
  id uuid primary key default gen_random_uuid(), server_id uuid not null references public.ookla_servers(id),
  is_available boolean not null, latency_ms numeric check(latency_ms between 0 and 60000),
  check_method text not null check(check_method in ('authorized_ookla_cli')),
  error_message text check(length(error_message)<=500), measurement_source text not null check(length(measurement_source) between 1 and 150),
  checked_at timestamptz not null default now(),
  check (not is_available or latency_ms is not null)
);
create index server_availability_latest on public.server_availability(server_id,checked_at desc);
create table public.server_test_comparisons (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  source_network text check(length(source_network)<=150), selected_server_id uuid not null references public.ookla_servers(id),
  download_mbps numeric check(download_mbps between 0 and 100000), upload_mbps numeric check(upload_mbps between 0 and 100000),
  ping_ms numeric check(ping_ms between 0 and 60000), jitter_ms numeric check(jitter_ms between 0 and 60000),
  consistency_score integer check(consistency_score between 0 and 100),
  measurement_source text not null, engine text not null check(engine='ookla-cli'), tested_at timestamptz not null default now()
);
create index server_test_comparisons_user on public.server_test_comparisons(user_id,tested_at desc);
create index server_test_comparisons_server on public.server_test_comparisons(selected_server_id,tested_at desc);
create table public.isp_test_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index isp_test_requests_user_time on public.isp_test_requests(user_id,created_at desc);

alter table public.isp_providers enable row level security;
alter table public.ookla_servers enable row level security;
alter table public.server_availability enable row level security;
alter table public.server_test_comparisons enable row level security;
alter table public.directory_sync_runs enable row level security;
alter table public.server_metadata_history enable row level security;
alter table public.isp_test_requests enable row level security;
revoke all on public.isp_providers,public.ookla_servers,public.server_availability,public.server_test_comparisons,public.directory_sync_runs,public.server_metadata_history,public.isp_test_requests from anon,authenticated;
grant select on public.isp_providers,public.server_availability,public.directory_sync_runs to anon,authenticated;
grant select(id,ookla_server_id,provider_id,server_name,host,port,city,province,region,country,latitude,longitude,protocol,verification_status,administrative_status,test_enabled,verification_expires_at,last_checked_at,source_url,source_date,location_source,last_seen_at,sync_run_id,created_at,updated_at) on public.ookla_servers to anon,authenticated;
grant select,delete on public.server_test_comparisons to authenticated;
grant all on public.isp_providers,public.ookla_servers,public.server_availability,public.server_test_comparisons,public.directory_sync_runs,public.server_metadata_history,public.isp_test_requests to service_role;
create policy directory_providers_read on public.isp_providers for select to anon,authenticated using (true);
create policy directory_servers_read on public.ookla_servers for select to anon,authenticated using (true);
create policy directory_availability_read on public.server_availability for select to anon,authenticated using (true);
create policy directory_sync_read on public.directory_sync_runs for select to anon,authenticated using (true);
create policy comparisons_owner_read on public.server_test_comparisons for select to authenticated using (user_id=auth.uid());
create policy comparisons_owner_delete on public.server_test_comparisons for delete to authenticated using (user_id=auth.uid());

create function public.sync_isp_directory(payload jsonb, allow_large_retirement boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare run_id uuid; current_count integer; incoming_count integer; missing_count integer; item jsonb; old public.ookla_servers; changed boolean; source jsonb:=payload->'source';
begin
 perform pg_advisory_xact_lock(hashtextextended('signalpulse-directory-sync',0));
 if (payload->>'schema_version')::int is distinct from 1 or (source->>'complete')::boolean is distinct from true or jsonb_typeof(payload->'servers') is distinct from 'array' or jsonb_typeof(payload->'providers') is distinct from 'array' then raise exception 'incomplete_snapshot'; end if;
 incoming_count:=jsonb_array_length(payload->'servers');
 if incoming_count<1 or incoming_count>10000 or incoming_count is distinct from (payload->'counts'->>'servers')::int or jsonb_array_length(payload->'providers')<1 then raise exception 'invalid_snapshot_count'; end if;
 if (select count(distinct (x->>'ookla_server_id')::bigint) from jsonb_array_elements(payload->'servers') x)<>incoming_count then raise exception 'duplicate_server_ids'; end if;
 if (source->>'snapshot_date')::date > current_date+1 then raise exception 'future_snapshot'; end if;
 if exists(select 1 from public.directory_sync_runs where snapshot_date>(source->>'snapshot_date')::date) then raise exception 'older_snapshot'; end if;
 select count(*) into current_count from public.ookla_servers where administrative_status<>'retired';
 select count(*) into missing_count from public.ookla_servers s where administrative_status<>'retired' and not exists(select 1 from jsonb_array_elements(payload->'servers') x where (x->>'ookla_server_id')::bigint=s.ookla_server_id);
 if current_count>0 and missing_count>current_count*0.2 and not allow_large_retirement then raise exception 'large_retirement_requires_review'; end if;
 insert into public.directory_sync_runs(source_url,source_kind,snapshot_date,discovered_at,source_manifest,counts) values(source->>'url',source->>'kind',(source->>'snapshot_date')::date,(source->>'retrieved_at')::timestamptz,source,payload->'counts') returning id into run_id;
 for item in select value from jsonb_array_elements(payload->'providers') loop
  insert into public.isp_providers(id,provider_name,provider_slug,provider_category) values((item->>'id')::uuid,item->>'provider_name',item->>'provider_slug',item->>'provider_category') on conflict(provider_slug) do update set provider_name=excluded.provider_name,provider_category=excluded.provider_category,is_active=true,updated_at=now();
 end loop;
 for item in select value from jsonb_array_elements(payload->'servers') loop
  select * into old from public.ookla_servers where ookla_server_id=(item->>'ookla_server_id')::bigint;
  changed:=found and (old.host is distinct from item->>'host' or old.port is distinct from (item->>'port')::int or old.provider_id is distinct from (item->>'provider_id')::uuid or old.city is distinct from item->>'city' or old.administrative_status='retired');
  if found and (changed or old.province is distinct from item->>'province' or old.region is distinct from item->>'region') then
   insert into public.server_metadata_history(server_id,previous_metadata,sync_run_id) values(old.id,to_jsonb(old),run_id);
  end if;
  insert into public.ookla_servers(id,ookla_server_id,provider_id,server_name,host,port,city,province,region,country,latitude,longitude,source_url,source_date,last_seen_at,location_source,sync_run_id)
  values((item->>'id')::uuid,(item->>'ookla_server_id')::bigint,(item->>'provider_id')::uuid,item->>'server_name',item->>'host',(item->>'port')::int,item->>'city',item->>'province',item->>'region',item->>'country',(item->>'latitude')::numeric,(item->>'longitude')::numeric,item->>'source_url',(source->>'snapshot_date')::date,now(),item->>'location_source',run_id)
  on conflict(ookla_server_id) do update set provider_id=excluded.provider_id,server_name=excluded.server_name,host=excluded.host,port=excluded.port,city=excluded.city,province=excluded.province,region=excluded.region,latitude=excluded.latitude,longitude=excluded.longitude,source_url=excluded.source_url,source_date=excluded.source_date,last_seen_at=now(),location_source=excluded.location_source,sync_run_id=run_id,updated_at=now(),
   verification_status=case when changed then 'unverified' else public.ookla_servers.verification_status end,
   administrative_status=case when public.ookla_servers.administrative_status='retired' then 'active' else public.ookla_servers.administrative_status end,
   test_enabled=case when changed then false else public.ookla_servers.test_enabled end,
   verification_expires_at=case when changed then null else public.ookla_servers.verification_expires_at end,
   last_checked_at=case when changed then null else public.ookla_servers.last_checked_at end;
 end loop;
 insert into public.server_metadata_history(server_id,previous_metadata,sync_run_id) select s.id,to_jsonb(s),run_id from public.ookla_servers s where administrative_status<>'retired' and not exists(select 1 from jsonb_array_elements(payload->'servers') x where (x->>'ookla_server_id')::bigint=s.ookla_server_id);
 update public.ookla_servers s set administrative_status='retired',verification_status='retired',test_enabled=false,verification_expires_at=null,updated_at=now() where not exists(select 1 from jsonb_array_elements(payload->'servers') x where (x->>'ookla_server_id')::bigint=s.ookla_server_id);
 update public.isp_providers p set is_active=exists(select 1 from public.ookla_servers s where s.provider_id=p.id and s.administrative_status<>'retired'),updated_at=now();
 return jsonb_build_object('run_id',run_id,'imported',incoming_count,'retired',missing_count);
end $$;
revoke all on function public.sync_isp_directory(jsonb,boolean) from public,anon,authenticated;
grant execute on function public.sync_isp_directory(jsonb,boolean) to service_role;

create function public.reserve_isp_test(target_user uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare request_id uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(target_user::text,11));
 if exists(select 1 from public.isp_test_requests where user_id=target_user and created_at>now()-interval '30 seconds') or (select count(*) from public.isp_test_requests where user_id=target_user and created_at>now()-interval '1 day')>=50 then raise exception 'rate_limit'; end if;
 insert into public.isp_test_requests(user_id) values(target_user) returning id into request_id;
 return request_id;
end $$;
revoke all on function public.reserve_isp_test(uuid) from public,anon,authenticated;
grant execute on function public.reserve_isp_test(uuid) to service_role;

-- All verification, availability and optional comparison writes commit together.
create function public.record_isp_measurement(target_server uuid, expected_host text, expected_port integer, result jsonb, measurement_source text, authorization_ref text, target_user uuid default null, source_network text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare s public.ookla_servers; result_id uuid:=gen_random_uuid(); d numeric; u numeric; p numeric; j numeric; consistency integer;
begin
 select * into s from public.ookla_servers where id=target_server for update;
 if not found or s.host<>expected_host or s.port<>expected_port or s.administrative_status<>'active' or s.ookla_server_id<>(result->>'ookla_server_id')::bigint then raise exception 'server_changed_or_unavailable'; end if;
 if authorization_ref is null or length(authorization_ref)<3 or length(measurement_source) not between 1 and 150 then raise exception 'authorization_required'; end if;
 d:=(result->>'download_mbps')::numeric;u:=(result->>'upload_mbps')::numeric;p:=(result->>'ping_ms')::numeric;j:=(result->>'jitter_ms')::numeric;
 if d is null or u is null or p is null or j is null or not(d between 0 and 100000 and u between 0 and 100000 and p between 0 and 60000 and j between 0 and 60000) then raise exception 'invalid_measurement'; end if;
 consistency:=round(100*greatest(0,1-j/greatest(p,1)));
 update public.ookla_servers set verification_status='verified',test_enabled=true,verification_expires_at=now()+interval '24 hours',last_checked_at=now(),authorization_ref=record_isp_measurement.authorization_ref,updated_at=now() where id=target_server;
 insert into public.server_availability(server_id,is_available,latency_ms,check_method,measurement_source) values(target_server,true,p,'authorized_ookla_cli',measurement_source);
 if target_user is not null and exists(select 1 from public.user_settings where user_id=target_user and save_history) then
  insert into public.server_test_comparisons(id,user_id,source_network,selected_server_id,download_mbps,upload_mbps,ping_ms,jitter_ms,consistency_score,measurement_source,engine) values(result_id,target_user,source_network,target_server,d,u,p,j,consistency,measurement_source,'ookla-cli');
 end if;
 return result_id;
end $$;
revoke all on function public.record_isp_measurement(uuid,text,integer,jsonb,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.record_isp_measurement(uuid,text,integer,jsonb,text,text,uuid,text) to service_role;

create view public.latest_server_availability with(security_invoker=true) as
 select distinct on(server_id) * from public.server_availability order by server_id,checked_at desc;
grant select on public.latest_server_availability to anon,authenticated,service_role;

create function public.record_isp_failure(target_server uuid, expected_host text, expected_port integer, measurement_source text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.ookla_servers where id=target_server and host=expected_host and port=expected_port and administrative_status='active' for update;
 if not found then raise exception 'server_changed'; end if;
 insert into public.server_availability(server_id,is_available,check_method,error_message,measurement_source) values(target_server,false,'authorized_ookla_cli','The authorized CLI could not connect from this measurement source.',measurement_source);
 update public.ookla_servers set test_enabled=false,verification_status='unverified',verification_expires_at=null,last_checked_at=now(),updated_at=now() where id=target_server;
end $$;
revoke all on function public.record_isp_failure(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.record_isp_failure(uuid,text,integer,text) to service_role;
