-- SignalPulse: private browser measurements, consent-based weekly aggregates.
begin;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  avatar_url text check (char_length(avatar_url) <= 2048),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.test_servers (
  id uuid primary key default gen_random_uuid(), name text not null,
  city text, country text, endpoint text not null unique check (endpoint ~ '^https://[a-zA-Z0-9.-]+(:[0-9]+)?$'),
  is_active boolean not null default true, created_at timestamptz not null default now()
);
insert into public.test_servers(id,name,endpoint) values ('00000000-0000-4000-8000-000000000001','Cloudflare Edge','https://speed.cloudflare.com');
create table public.user_settings (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.profiles(id) on delete cascade,
  preferred_theme text not null default 'dark' check (preferred_theme in ('dark','light','system')),
  default_test_server uuid references public.test_servers(id) on delete set null,
  save_history boolean not null default true, share_anonymous_results boolean not null default false,
  isp_label text check (char_length(isp_label) <= 60), region_label text check (char_length(region_label) <= 60), city_label text check (char_length(city_label) <= 60),
  connection_label text check (connection_label in ('Wi-Fi','Ethernet','Cellular','Other')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not share_anonymous_results or (length(trim(isp_label)) > 0 and isp_label is not null and length(trim(region_label)) > 0 and region_label is not null and length(trim(city_label)) > 0 and city_label is not null and connection_label is not null))
);
create table public.speed_test_results (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  download_mbps numeric not null check(download_mbps between 0 and 100000), upload_mbps numeric not null check(upload_mbps between 0 and 100000),
  ping_ms numeric not null check(ping_ms between 0 and 60000), jitter_ms numeric not null check(jitter_ms between 0 and 60000),
  loaded_latency_ms numeric check(loaded_latency_ms between 0 and 60000), packet_loss_percent numeric check(packet_loss_percent between 0 and 100),
  network_health_score integer not null check(network_health_score between 0 and 100), gaming_score integer not null check(gaming_score between 0 and 100),
  video_call_score integer not null check(video_call_score between 0 and 100), streaming_score integer not null check(streaming_score between 0 and 100), browsing_score integer not null check(browsing_score between 0 and 100),
  connection_type text check(char_length(connection_type)<=30), browser_name text check(char_length(browser_name)<=50), server_id uuid references public.test_servers(id) on delete set null,
  test_duration_ms integer not null check(test_duration_ms between 500 and 125000), sample_count integer not null check(sample_count between 2 and 1000),
  reliability text not null check(reliability in ('limited','standard')),
  community_consent boolean not null default false, isp_label text, region_label text, city_label text, connection_label text,
  created_at timestamptz not null default now()
);
create index speed_results_user_date on public.speed_test_results(user_id,created_at desc);
create index speed_results_user_quality on public.speed_test_results(user_id,network_health_score,created_at desc);
create index speed_results_community on public.speed_test_results(created_at,isp_label,region_label,city_label,connection_label) where community_consent;
create table public.network_stability_results (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  duration_seconds integer not null check(duration_seconds in (60,180,300)),
  average_latency_ms numeric check(average_latency_ms between 0 and 10000), min_latency_ms numeric check(min_latency_ms between 0 and 10000), max_latency_ms numeric check(max_latency_ms between 0 and 10000),
  jitter_ms numeric check(jitter_ms between 0 and 10000), failed_requests integer not null check(failed_requests between 0 and 310),
  interruptions integer not null check(interruptions between 0 and 310), stability_score integer not null check(stability_score between 0 and 100),
  measurements jsonb not null check(jsonb_typeof(measurements)='array' and jsonb_array_length(measurements) between 2 and 310), created_at timestamptz not null default now()
);
create index stability_user_date on public.network_stability_results(user_id,created_at desc);
create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at=now(); return new; end; $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.touch_updated_at();
create trigger settings_updated before update on public.user_settings for each row execute function public.touch_updated_at();
create function public.bootstrap_user() returns trigger language plpgsql security definer set search_path = '' as $$ begin
  insert into public.profiles(id) values(new.id); insert into public.user_settings(user_id) values(new.id); return new;
end; $$;
create trigger on_signalpulse_signup after insert on auth.users for each row execute function public.bootstrap_user();
-- Also support users created before this migration.
insert into public.profiles(id) select id from auth.users on conflict do nothing;
insert into public.user_settings(user_id) select id from public.profiles on conflict do nothing;
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.test_servers enable row level security;
alter table public.speed_test_results enable row level security;
alter table public.network_stability_results enable row level security;
create policy profile_read on public.profiles for select to authenticated using ((select auth.uid())=id);
create policy profile_update on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy settings_read on public.user_settings for select to authenticated using ((select auth.uid())=user_id);
create policy settings_update on public.user_settings for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy servers_read on public.test_servers for select to anon,authenticated using (is_active);
create policy speed_read on public.speed_test_results for select to authenticated using ((select auth.uid())=user_id);
create policy speed_delete on public.speed_test_results for delete to authenticated using ((select auth.uid())=user_id);
create policy stability_read on public.network_stability_results for select to authenticated using ((select auth.uid())=user_id);
create policy stability_delete on public.network_stability_results for delete to authenticated using ((select auth.uid())=user_id);
revoke all on public.profiles,public.user_settings,public.test_servers,public.speed_test_results,public.network_stability_results from anon,authenticated;
grant select on public.profiles,public.user_settings to authenticated;
grant update(display_name,avatar_url) on public.profiles to authenticated;
grant update(preferred_theme,default_test_server,save_history,share_anonymous_results,isp_label,region_label,city_label,connection_label) on public.user_settings to authenticated;
grant select on public.test_servers to anon,authenticated;
grant select,delete on public.speed_test_results,public.network_stability_results to authenticated;
-- Durable throttle accounting survives history deletion; never exposed via API.
create table public.submission_events (user_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now());
create index submission_events_user_date on public.submission_events(user_id,created_at desc);
alter table public.submission_events enable row level security;
revoke all on public.submission_events from anon,authenticated;
create function public.enforce_submission_limit(uid uuid) returns void language plpgsql set search_path='' as $$ begin
 if exists(select 1 from public.submission_events where user_id=uid and created_at>now()-interval '30 seconds') or (select count(*) from public.submission_events where user_id=uid and created_at>now()-interval '1 day')>=100 then raise exception 'rate_limit'; end if;
 insert into public.submission_events(user_id) values(uid);
end; $$;
revoke all on function public.enforce_submission_limit(uuid) from public,anon,authenticated;
-- Private results are immutable. Writes go through bounded, authenticated RPCs.
create function public.score_up(v numeric, bounds numeric[]) returns numeric language sql immutable set search_path='' as $$ select case when v<bounds[1] then 15 when v<bounds[2] then 40 when v<bounds[3] then 65 when v<bounds[4] then 85 else 100 end $$;
create function public.score_down(v numeric, bounds numeric[]) returns numeric language sql immutable set search_path='' as $$ select case when v<=bounds[1] then 100 when v<=bounds[2] then 85 when v<=bounds[3] then 65 when v<=bounds[4] then 40 else 15 end $$;
create function public.metric_scores(d numeric,u numeric,p numeric,j numeric,l numeric,n integer) returns integer[] language plpgsql immutable set search_path='' as $$
declare ds numeric:=public.score_up(d,array[5,15,25,100]::numeric[]); us numeric:=public.score_up(u,array[1,3,10,25]::numeric[]); ps numeric:=public.score_down(p,array[20,50,100,200]::numeric[]); js numeric:=public.score_down(j,array[5,15,30,60]::numeric[]); ls numeric:=case when l is null then 0 else public.score_down(greatest(0,l-p),array[10,30,75,150]::numeric[]) end; cap integer:=case when n<10 then 75 else 100 end;
begin return array[
 least(cap,round((ds*20+us*15+ps*25+js*20+ls*10)/(80+case when l is null then 0 else 10 end))::integer),
 least(cap,round((ps*40+js*30+ls*15)/(70+case when l is null then 0 else 15 end))::integer),
 least(cap,round((us*30+ds*10+ps*25+js*20+ls*10)/(85+case when l is null then 0 else 10 end))::integer),
 least(cap,round((ds*75+js*15)/90)::integer), least(cap,round((ds*30+ps*50+js*20)/100)::integer)
]; end; $$;
create function public.save_speed_result(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); new_id uuid:=(payload->>'id')::uuid; s public.user_settings; scores integer[]; server uuid:=(payload->>'server_id')::uuid;
 d numeric:=(payload->>'download_mbps')::numeric; u numeric:=(payload->>'upload_mbps')::numeric; p numeric:=(payload->>'ping_ms')::numeric; j numeric:=(payload->>'jitter_ms')::numeric; l numeric:=(payload->>'loaded_latency_ms')::numeric; n integer:=(payload->>'sample_count')::integer;
begin
 if uid is null then raise exception 'authentication_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if exists(select 1 from public.speed_test_results where id=new_id and user_id=uid) then return new_id; end if;
 select * into s from public.user_settings where user_id=uid;
 if not coalesce(s.save_history,false) then raise exception 'history_disabled'; end if;
 perform public.enforce_submission_limit(uid);
 if not exists(select 1 from public.test_servers where id=server and is_active) then raise exception 'invalid_server'; end if;
 if payload->>'packet_loss_percent' is not null then raise exception 'packet_loss_not_configured'; end if;
 scores:=public.metric_scores(d,u,p,j,l,n);
 insert into public.speed_test_results(id,user_id,download_mbps,upload_mbps,ping_ms,jitter_ms,loaded_latency_ms,packet_loss_percent,network_health_score,gaming_score,video_call_score,streaming_score,browsing_score,connection_type,browser_name,server_id,test_duration_ms,sample_count,reliability,community_consent,isp_label,region_label,city_label,connection_label)
 values(new_id,uid,d,u,p,j,l,null,scores[1],scores[2],scores[3],scores[4],scores[5],payload->>'connection_type',payload->>'browser_name',server,(payload->>'test_duration_ms')::integer,n,case when n<10 then 'limited' else 'standard' end,s.share_anonymous_results,s.isp_label,s.region_label,s.city_label,s.connection_label);
 return new_id;
end; $$;
create function public.save_stability_result(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); new_id uuid; samples jsonb:=payload->'measurements'; dur integer:=(payload->>'duration_seconds')::integer; a numeric; lo numeric; hi numeric; j numeric; failures integer; interruptions integer; total integer; score integer;
begin
 if uid is null then raise exception 'authentication_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if not coalesce((select save_history from public.user_settings where user_id=uid),false) then raise exception 'history_disabled'; end if;
 perform public.enforce_submission_limit(uid);
 if samples is null or jsonb_typeof(samples)<>'array' or jsonb_array_length(samples) not between 2 and 310 or dur not in (60,180,300) or dur is null then raise exception 'invalid_measurements'; end if;
 if exists (select 1 from (select (v->>'seconds')::numeric sec, lag((v->>'seconds')::numeric) over(order by ord) prev, (v->>'latency')::numeric lat, v from jsonb_array_elements(samples) with ordinality t(v,ord)) q where sec is null or sec<0 or sec>dur+1 or sec<=prev or lat<0 or lat>10000 or coalesce(jsonb_typeof(v->'offline'),'')<>'boolean' or coalesce(jsonb_typeof(v->'latency'),'') not in ('number','null')) or (samples->-1->>'seconds')::numeric<dur-6 then raise exception 'invalid_measurements'; end if;
 with points as (select (v->>'latency')::numeric lat, lag((v->>'latency')::numeric) over(order by ord) prev, ((v->>'latency') is null or (v->>'offline')::boolean) failed, lag(((v->>'latency') is null or (v->>'offline')::boolean),1,false) over(order by ord) previous_failed from jsonb_array_elements(samples) with ordinality t(v,ord))
 select avg(lat), min(lat), max(lat), avg(abs(lat-prev)), count(*) filter(where lat is null), count(*) filter(where failed and not previous_failed), count(*) into a,lo,hi,j,failures,interruptions,total from points;
 score:=case when total-failures<2 then 0 else round((1-failures::numeric/total)*public.score_down(coalesce(j,0),array[5,15,30,60]::numeric[]))::integer end;
 insert into public.network_stability_results(user_id,duration_seconds,average_latency_ms,min_latency_ms,max_latency_ms,jitter_ms,failed_requests,interruptions,stability_score,measurements) values(uid,dur,a,lo,hi,j,failures,interruptions,score,samples) returning id into new_id;
 return new_id;
end; $$;
-- Public function returns fixed weekly buckets, never private rows or user IDs.
-- Require 10 tests AND 5 distinct currently consenting participants per bucket.
-- Closed UTC weeks only; bounded to the previous 90 days, so no arbitrary time-range probing.
create function public.community_statistics() returns table(isp text,region text,city text,connection text,week text,tests bigint,participants bigint,download numeric,upload numeric,latency numeric,health numeric)
language sql stable security definer set search_path='' as $$
 select r.isp_label,r.region_label,r.city_label,r.connection_label,to_char(date_trunc('week',r.created_at at time zone 'UTC'),'YYYY-MM-DD'),count(*),count(distinct r.user_id),round(avg(r.download_mbps),1),round(avg(r.upload_mbps),1),round(avg(r.ping_ms),1),round(avg(r.network_health_score),0)
 from public.speed_test_results r join public.user_settings s on s.user_id=r.user_id
 where r.community_consent and s.share_anonymous_results and r.created_at>=now()-interval '90 days' and r.created_at<date_trunc('week',now() at time zone 'UTC') at time zone 'UTC'
 group by r.isp_label,r.region_label,r.city_label,r.connection_label,date_trunc('week',r.created_at at time zone 'UTC')
 having count(*)>=10 and count(distinct r.user_id)>=5
 order by date_trunc('week',r.created_at at time zone 'UTC') desc limit 1000
$$;
revoke all on function public.bootstrap_user(),public.touch_updated_at(),public.score_up(numeric,numeric[]),public.score_down(numeric,numeric[]),public.metric_scores(numeric,numeric,numeric,numeric,numeric,integer),public.save_speed_result(jsonb),public.save_stability_result(jsonb),public.community_statistics() from public,anon,authenticated;
grant execute on function public.save_speed_result(jsonb),public.save_stability_result(jsonb) to authenticated;
grant execute on function public.community_statistics() to anon,authenticated;
commit;
