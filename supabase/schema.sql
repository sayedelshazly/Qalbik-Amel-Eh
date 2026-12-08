-- Qalbik — هدايا اللينك القصير + مزامنة الدفتر (Supabase / Postgres)
-- بيتشغّل مرة واحدة في SQL Editor بتاع المشروع.
-- المشروع مستضيف كمان موقع تاني (مصر رايح جاي)، عشان كده كل حاجة هنا ببادئة qalbik_
-- وجداول جديدة تمامًا: مفيش ALTER ولا DROP على أي جدول قديم.
-- من المتصفح مفيش أي وصول مباشر للجداول: RLS شغال والصلاحيات مسحوبة،
-- والوصول كله عن طريق أربع دوال بس (create/get للهدايا، push/pull للمزامنة).

-- Qalbik: جداول الهدايا والمزامنة — كلها ببادئة qalbik_ وجداول جديدة تمامًا،
-- مفيش أي ALTER أو DROP على أي جدول تاني في المشروع.
create table if not exists public.qalbik_gifts (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '180 days')
);
comment on table public.qalbik_gifts is 'Qalbik gift links: short id -> gift payload (jsonb).';

create table if not exists public.qalbik_sync (
  space_id text primary key,
  payload text not null,
  updated_at timestamptz not null default now()
);
comment on table public.qalbik_sync is 'Qalbik notebook sync: space id -> AES-GCM encrypted state (client-side key).';

alter table public.qalbik_gifts enable row level security;
alter table public.qalbik_sync enable row level security;
revoke all on public.qalbik_gifts from anon, authenticated;
revoke all on public.qalbik_sync from anon, authenticated;

create or replace function public.qalbik_gift_create(p jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  alphabet constant text := '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  new_id text; i int;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'bad payload'; end if;
  if length(p::text) > 2000 then raise exception 'payload too large'; end if;
  for attempt in 1..8 loop
    new_id := '';
    for i in 1..6 loop
      new_id := new_id || substr(alphabet, (floor(random() * 62) + 1)::int, 1);
    end loop;
    begin
      insert into public.qalbik_gifts (id, payload) values (new_id, p);
      return new_id;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'could not allocate id';
end; $$;

create or replace function public.qalbik_gift_get(p_id text)
returns jsonb language sql security definer set search_path = public as $$
  select payload from public.qalbik_gifts
  where id = p_id and (expires_at is null or expires_at > now());
$$;

create or replace function public.qalbik_sync_push(p_space text, p_payload text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_space is null or p_space !~ '^[0-9a-f]{32}$' then raise exception 'bad space'; end if;
  if p_payload is null or length(p_payload) > 200000 then raise exception 'payload too large'; end if;
  insert into public.qalbik_sync (space_id, payload, updated_at)
  values (p_space, p_payload, now())
  on conflict (space_id) do update set payload = excluded.payload, updated_at = now();
end; $$;

create or replace function public.qalbik_sync_pull(p_space text)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('payload', payload, 'updated_at', updated_at)
  from public.qalbik_sync where space_id = p_space;
$$;

revoke all on function public.qalbik_gift_create(jsonb) from public;
revoke all on function public.qalbik_gift_get(text) from public;
revoke all on function public.qalbik_sync_push(text, text) from public;
revoke all on function public.qalbik_sync_pull(text) from public;
grant execute on function public.qalbik_gift_create(jsonb) to anon, authenticated;
grant execute on function public.qalbik_gift_get(text) to anon, authenticated;
grant execute on function public.qalbik_sync_push(text, text) to anon, authenticated;
grant execute on function public.qalbik_sync_pull(text) to anon, authenticated;