-- =====================================================================
--  K.Clinic — схема базы данных Supabase
--  Запустите ЦЕЛИКОМ в Supabase → SQL Editor → New query → Run.
--  Скрипт можно запускать повторно: он не удаляет существующие данные.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
--  1. Таблицы
-- ---------------------------------------------------------------------

-- Администраторы (ссылаются на пользователей Supabase Auth)
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Врачи
create table if not exists public.doctors (
  id                 uuid primary key default gen_random_uuid(),
  slug               text unique not null,
  first_name_ru      text not null,
  first_name_ky      text not null,
  last_name_ru       text not null default '',
  last_name_ky       text not null default '',
  specialization_ru  text not null default '',
  specialization_ky  text not null default '',
  experience_ru      text not null default '',
  experience_ky      text not null default '',
  education_ru       text not null default '',
  education_ky       text not null default '',
  photo_url          text not null default '',
  phone              text not null default '',
  is_active          boolean not null default true,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now()
);

-- для баз, созданных раньше
alter table public.doctors add column if not exists phone text not null default '';

-- Услуги
create table if not exists public.services (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,
  icon            text not null default 'tooth',
  name_ru         text not null,
  name_ky         text not null,
  description_ru  text not null default '',
  description_ky  text not null default '',
  price_from      numeric(10,2),            -- null = «цена по консультации»
  price_note_ru   text not null default '',
  price_note_ky   text not null default '',
  image_url       text not null default '',
  is_active       boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now()
);

-- Расписание врача по дням недели (0 = воскресенье … 6 = суббота)
create table if not exists public.doctor_schedules (
  doctor_id     uuid not null references public.doctors(id) on delete cascade,
  weekday       smallint not null check (weekday between 0 and 6),
  is_working    boolean not null default true,
  start_time    time not null default '09:00',
  end_time      time not null default '18:00',
  break_start   time,
  break_end     time,
  slot_minutes  int not null default 60 check (slot_minutes between 10 and 240),
  primary key (doctor_id, weekday),
  check (end_time > start_time),
  check ((break_start is null and break_end is null) or (break_start is not null and break_end is not null and break_end > break_start))
);

-- Выходные / отпускные дни врача
create table if not exists public.doctor_days_off (
  id         uuid primary key default gen_random_uuid(),
  doctor_id  uuid not null references public.doctors(id) on delete cascade,
  day        date not null,
  note       text not null default '',
  unique (doctor_id, day)
);

-- Записи
create table if not exists public.appointments (
  id                 uuid primary key default gen_random_uuid(),
  code               text unique not null,
  manage_token_hash  text unique not null,   -- храним только хеш токена
  patient_name       text not null,
  patient_phone      text not null,
  service_id         uuid references public.services(id) on delete set null,
  doctor_id          uuid not null references public.doctors(id) on delete restrict,
  appt_date          date not null,
  appt_time          time not null,
  status             text not null default 'new'
                     check (status in ('new','confirmed','completed','cancelled_client','cancelled_admin','no_show')),
  lang               text not null default 'ru',
  admin_note         text not null default '',
  created_at         timestamptz not null default now(),
  cancelled_at       timestamptz,
  updated_at         timestamptz not null default now()
);

-- ЗАЩИТА ОТ ДВОЙНОГО БРОНИРОВАНИЯ:
-- у одного врача в одно время может быть только одна АКТИВНАЯ запись.
-- Отменённые записи в индекс не входят — время снова становится свободным.
create unique index if not exists appointments_no_double_booking
  on public.appointments (doctor_id, appt_date, appt_time)
  where status in ('new','confirmed');

create index if not exists appointments_date_idx  on public.appointments (appt_date);
create index if not exists appointments_phone_idx on public.appointments (patient_phone);

-- Отзывы (публикуются после одобрения администратором)
create table if not exists public.reviews (
  id            uuid primary key default gen_random_uuid(),
  author_name   text not null,
  rating        smallint not null check (rating between 1 and 5),
  body          text not null,
  is_published  boolean not null default false,
  created_at    timestamptz not null default now()
);

-- Прайс-лист (группы: Терапия, Ортопедия, Хирургия …)
create table if not exists public.price_items (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,
  category_ru     text not null,
  category_ky     text not null,
  category_order  int not null default 0,
  name_ru         text not null,
  name_ky         text not null,
  price_from      numeric(10,2),
  price_to        numeric(10,2),            -- для диапазона «3000–5000»
  note_ru         text not null default '',
  note_ky         text not null default '',
  is_active       boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now()
);

-- Настройки клиники (контакты, график и т. п.)
create table if not exists public.clinic_settings (
  key    text primary key,
  value  text not null default ''
);

-- ---------------------------------------------------------------------
--  2. Вспомогательные функции
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Текущее местное время клиники
create or replace function public.clinic_now()
returns timestamp
language sql stable
as $$ select (now() at time zone 'Asia/Bishkek'); $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;

drop trigger if exists appointments_touch on public.appointments;
create trigger appointments_touch before update on public.appointments
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
--  3. Публичные функции (RPC). Клиенты НЕ имеют прямого доступа
--     к таблице appointments — только через эти функции.
-- ---------------------------------------------------------------------

-- Свободные слоты врача на дату
create or replace function public.get_available_slots(p_doctor uuid, p_date date)
returns table (slot time)
language plpgsql stable security definer
set search_path = public
as $$
declare
  s   public.doctor_schedules%rowtype;
  v_now timestamp := public.clinic_now();
begin
  if p_date < v_now::date or p_date > v_now::date + 90 then
    return;
  end if;

  if not exists (select 1 from public.doctors d where d.id = p_doctor and d.is_active) then
    return;
  end if;

  if exists (select 1 from public.doctor_days_off o where o.doctor_id = p_doctor and o.day = p_date) then
    return;
  end if;

  select * into s from public.doctor_schedules
   where doctor_id = p_doctor and weekday = extract(dow from p_date)::smallint;

  if not found or not s.is_working then
    return;
  end if;

  return query
  select g::time as slot
    from generate_series(
           p_date + s.start_time,
           p_date + s.end_time - make_interval(mins => s.slot_minutes),
           make_interval(mins => s.slot_minutes)
         ) as g
   where (p_date + g::time) > v_now + interval '30 minutes'
     and not (
       s.break_start is not null
       and g::time < s.break_end
       and (g + make_interval(mins => s.slot_minutes))::time > s.break_start
     )
     and not exists (
       select 1 from public.appointments a
        where a.doctor_id = p_doctor
          and a.appt_date = p_date
          and a.appt_time = g::time
          and a.status in ('new','confirmed')
     )
   order by 1;
end;
$$;

-- Создание записи. Возвращает номер записи и секретный токен для управления.
create or replace function public.book_appointment(
  p_service uuid,
  p_doctor  uuid,
  p_date    date,
  p_time    time,
  p_name    text,
  p_phone   text,
  p_lang    text default 'ru'
)
returns table (code text, token text)
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_phone  text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_token  text;
  v_code   text;
  v_active int;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'INVALID_NAME';
  end if;
  if v_phone !~ '^\+?[0-9]{9,15}$' then
    raise exception 'INVALID_PHONE';
  end if;
  if not exists (select 1 from public.services where id = p_service and is_active) then
    raise exception 'INVALID_SERVICE';
  end if;
  if not exists (select 1 from public.doctors where id = p_doctor and is_active) then
    raise exception 'INVALID_DOCTOR';
  end if;

  -- Время должно быть свободным по расписанию (проверка на стороне базы)
  if not exists (select 1 from public.get_available_slots(p_doctor, p_date) s where s.slot = p_time) then
    raise exception 'SLOT_TAKEN';
  end if;

  -- Защита от спама: не более 3 активных будущих записей на один номер
  select count(*) into v_active
    from public.appointments a
   where a.patient_phone = v_phone
     and a.status in ('new','confirmed')
     and a.appt_date >= public.clinic_now()::date;
  if v_active >= 3 then
    raise exception 'TOO_MANY_BOOKINGS';
  end if;

  v_token := encode(gen_random_bytes(24), 'hex');
  loop
    v_code := 'KC-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 7));
    exit when not exists (select 1 from public.appointments a where a.code = v_code);
  end loop;

  begin
    insert into public.appointments
      (code, manage_token_hash, patient_name, patient_phone, service_id, doctor_id, appt_date, appt_time, lang)
    values
      (v_code, encode(digest(v_token, 'sha256'), 'hex'), v_name, v_phone, p_service, p_doctor, p_date, p_time,
       case when p_lang in ('ru','ky') then p_lang else 'ru' end);
  exception when unique_violation then
    -- кто-то успел занять это время на долю секунды раньше
    raise exception 'SLOT_TAKEN';
  end;

  return query select v_code, v_token;
end;
$$;

-- Просмотр своей записи по секретному токену
create or replace function public.get_my_appointment(p_token text)
returns table (
  code text,
  patient_name text,
  service_name_ru text,
  service_name_ky text,
  doctor_name_ru text,
  doctor_name_ky text,
  appt_date date,
  appt_time time,
  status text,
  can_cancel boolean
)
language sql stable security definer
set search_path = public, extensions
as $$
  select a.code,
         a.patient_name,
         s.name_ru,
         s.name_ky,
         btrim(d.first_name_ru || ' ' || d.last_name_ru),
         btrim(d.first_name_ky || ' ' || d.last_name_ky),
         a.appt_date,
         a.appt_time,
         a.status,
         (a.status in ('new','confirmed') and (a.appt_date + a.appt_time) > public.clinic_now())
    from public.appointments a
    join public.doctors d on d.id = a.doctor_id
    left join public.services s on s.id = a.service_id
   where coalesce(p_token, '') ~ '^[0-9a-f]{48}$'
     and a.manage_token_hash = encode(digest(p_token, 'sha256'), 'hex');
$$;

-- Отмена своей записи клиентом
create or replace function public.cancel_my_appointment(p_token text)
returns text
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  a public.appointments%rowtype;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{48}$' then
    raise exception 'NOT_FOUND';
  end if;

  select * into a from public.appointments
   where manage_token_hash = encode(digest(p_token, 'sha256'), 'hex')
   for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if a.status not in ('new','confirmed') then
    raise exception 'CANNOT_CANCEL';
  end if;
  if (a.appt_date + a.appt_time) <= public.clinic_now() then
    raise exception 'ALREADY_PAST';
  end if;

  update public.appointments
     set status = 'cancelled_client', cancelled_at = now()
   where id = a.id;

  return 'cancelled_client';
end;
$$;

-- Добавление отзыва (уходит на модерацию)
create or replace function public.submit_review(p_name text, p_rating int, p_body text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_name) < 2 or char_length(v_name) > 60 then raise exception 'INVALID_NAME'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'INVALID_RATING'; end if;
  if char_length(v_body) < 10 or char_length(v_body) > 1000 then raise exception 'INVALID_TEXT'; end if;
  -- не более 20 отзывов на модерации одновременно (защита от спама)
  if (select count(*) from public.reviews where not is_published and created_at > now() - interval '1 day') >= 20 then
    raise exception 'TOO_MANY_REVIEWS';
  end if;
  insert into public.reviews (author_name, rating, body) values (v_name, p_rating, v_body);
end;
$$;

-- Права на функции
revoke all on function public.get_available_slots(uuid, date) from public;
revoke all on function public.book_appointment(uuid, uuid, date, time, text, text, text) from public;
revoke all on function public.get_my_appointment(text) from public;
revoke all on function public.cancel_my_appointment(text) from public;
revoke all on function public.submit_review(text, int, text) from public;

grant execute on function public.get_available_slots(uuid, date) to anon, authenticated;
grant execute on function public.book_appointment(uuid, uuid, date, time, text, text, text) to anon, authenticated;
grant execute on function public.get_my_appointment(text) to anon, authenticated;
grant execute on function public.cancel_my_appointment(text) to anon, authenticated;
grant execute on function public.submit_review(text, int, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
--  4. Row Level Security
-- ---------------------------------------------------------------------

alter table public.admins            enable row level security;
alter table public.doctors           enable row level security;
alter table public.services          enable row level security;
alter table public.doctor_schedules  enable row level security;
alter table public.doctor_days_off   enable row level security;
alter table public.appointments      enable row level security;
alter table public.reviews           enable row level security;
alter table public.clinic_settings   enable row level security;
alter table public.price_items       enable row level security;

-- admins: пользователь видит только свою строку
drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

-- doctors
drop policy if exists doctors_public_read on public.doctors;
create policy doctors_public_read on public.doctors for select using (is_active or public.is_admin());
drop policy if exists doctors_admin_all on public.doctors;
create policy doctors_admin_all on public.doctors for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- services
drop policy if exists services_public_read on public.services;
create policy services_public_read on public.services for select using (is_active or public.is_admin());
drop policy if exists services_admin_all on public.services;
create policy services_admin_all on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- расписание и выходные (публично читаются — чтобы календарь показывал рабочие дни)
drop policy if exists schedules_public_read on public.doctor_schedules;
create policy schedules_public_read on public.doctor_schedules for select using (true);
drop policy if exists schedules_admin_all on public.doctor_schedules;
create policy schedules_admin_all on public.doctor_schedules for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists daysoff_public_read on public.doctor_days_off;
create policy daysoff_public_read on public.doctor_days_off for select using (true);
drop policy if exists daysoff_admin_all on public.doctor_days_off;
create policy daysoff_admin_all on public.doctor_days_off for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- appointments: ТОЛЬКО администратор. Клиенты работают через RPC выше.
drop policy if exists appointments_admin_all on public.appointments;
create policy appointments_admin_all on public.appointments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- reviews
drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews for select using (is_published or public.is_admin());
drop policy if exists reviews_admin_all on public.reviews;
create policy reviews_admin_all on public.reviews for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- clinic_settings
drop policy if exists settings_public_read on public.clinic_settings;
create policy settings_public_read on public.clinic_settings for select using (true);
drop policy if exists settings_admin_all on public.clinic_settings;
create policy settings_admin_all on public.clinic_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- price_items
drop policy if exists prices_public_read on public.price_items;
create policy prices_public_read on public.price_items for select using (is_active or public.is_admin());
drop policy if exists prices_admin_all on public.price_items;
create policy prices_admin_all on public.price_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
--  5. Realtime: администратор сразу видит новые записи
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appointments'
  ) then
    alter publication supabase_realtime add table public.appointments;
  end if;
exception when undefined_object then
  null; -- публикации нет (локальная БД) — пропускаем
end $$;

-- ---------------------------------------------------------------------
--  6. Начальные данные
-- ---------------------------------------------------------------------

-- Врачи: фамилия, специализация, опыт и образование — пустые,
-- заполните их в админ-панели (раздел «Врачи»).
insert into public.doctors (slug, first_name_ru, first_name_ky, sort_order) values
  ('nurbek',  'Нурбек',  'Нурбек',  1),
  ('bekzhan', 'Бекжан',  'Бекжан',  2)
on conflict (slug) do nothing;

-- Телефоны врачей (ставятся, только если ещё не заданы в админке)
update public.doctors set phone = '+996 702 080 989' where slug = 'nurbek'  and phone = '';
update public.doctors set phone = '+996 551 202 636' where slug = 'bekzhan' and phone = '';

-- Фото врачей (файлы в public/images/doctors/).
-- Ставится только если фото ещё не задано в админ-панели.
update public.doctors set photo_url = '/images/doctors/nurbek.jpg'
 where slug = 'nurbek' and photo_url = '';
update public.doctors set photo_url = '/images/doctors/bekzhan.jpg'
 where slug = 'bekzhan' and photo_url = '';

-- Услуги: цены не указаны (null) — задайте их в админ-панели (раздел «Услуги»).
insert into public.services (slug, icon, name_ru, name_ky, description_ru, description_ky, sort_order) values
  ('treatment',   'tooth',    'Лечение зубов',                  'Тиштерди дарылоо',
   'Диагностика и лечение заболеваний зубов с использованием современных материалов и анестезии.',
   'Заманбап материалдарды жана анестезияны колдонуу менен тиш ооруларын аныктоо жана дарылоо.', 1),
  ('cleaning',    'sparkle',  'Профессиональная чистка зубов',  'Тиштерди кесипкөй тазалоо',
   'Удаление зубного камня и налёта, полировка и рекомендации по домашнему уходу.',
   'Тиш таштарын жана кебин алып салуу, жылмалоо жана үйдө кам көрүү боюнча кеңештер.', 2),
  ('whitening',   'sun',      'Отбеливание зубов',              'Тиштерди агартуу',
   'Бережное осветление эмали на несколько тонов под контролем врача.',
   'Дарыгердин көзөмөлү астында эмалды бир нече тонго аяр агартуу.', 3),
  ('implants',    'implant',  'Имплантация',                    'Имплантация',
   'Восстановление утраченных зубов с помощью имплантов — надёжно и эстетично.',
   'Жоголгон тиштерди имплант аркылуу калыбына келтирүү — ишенимдүү жана кооз.', 4),
  ('braces',      'braces',   'Установка брекетов',             'Брекет орнотуу',
   'Подбор и установка брекет-систем для выравнивания зубов и коррекции прикуса.',
   'Тиштерди түздөө жана тиштешүүнү оңдоо үчүн брекет-системаларды тандоо жана орнотуу.', 5),
  ('orthodontics','aligner',  'Ортодонтия',                     'Ортодонтия',
   'Диагностика и исправление прикуса у детей и взрослых.',
   'Балдардын жана чоңдордун тиштешүүсүн аныктоо жана оңдоо.', 6),
  ('veneers',     'veneer',   'Установка виниров',              'Винир орнотуу',
   'Тонкие накладки для идеальной формы и цвета зубов.',
   'Тиштердин формасы жана түсү үчүн жука капталдар.', 7),
  ('prosthetics', 'crown',    'Протезирование зубов',           'Тиш протездөө',
   'Коронки, мосты и съёмные протезы для восстановления функции и эстетики.',
   'Тиштин функциясын жана көркүн калыбына келтирүү үчүн коронкалар, көпүрөлөр жана алынма протездер.', 8),
  ('extraction',  'extract',  'Удаление зубов',                 'Тиш сууруу',
   'Аккуратное удаление зубов, в том числе зубов мудрости, с обезболиванием.',
   'Тиштерди, анын ичинде акыл тиштерин, оорутпай этияттык менен сууруу.', 9),
  ('kids',        'kids',     'Детская стоматология',           'Балдар стоматологиясы',
   'Бережное лечение и профилактика для маленьких пациентов в спокойной атмосфере.',
   'Кичинекей бейтаптар үчүн тынч шартта аяр дарылоо жана алдын алуу.', 10),
  ('caries',      'shield',   'Лечение кариеса',                'Кариести дарылоо',
   'Лечение кариеса на любой стадии с восстановлением формы зуба.',
   'Кариести ар кандай баскычта дарылоо жана тиштин формасын калыбына келтирүү.', 11),
  ('root-canal',  'canal',    'Лечение каналов',                'Тиш каналдарын дарылоо',
   'Эндодонтическое лечение корневых каналов для сохранения зуба.',
   'Тишти сактап калуу үчүн тамыр каналдарын эндодонтиялык дарылоо.', 12)
on conflict (slug) do nothing;

-- Прайс-лист клиники
insert into public.price_items (slug, category_ru, category_ky, category_order, name_ru, name_ky, price_from, price_to, note_ru, note_ky, sort_order) values
  ('cleaning',        'Терапия',   'Терапия',   1, 'Профессиональная чистка',          'Кесипкөй тазалоо',                    3000, null, '', '', 1),
  ('restoration',     'Терапия',   'Терапия',   1, 'Реставрация',                      'Тишти калыбына келтирүү (реставрация)', 3000, null, '', '', 2),
  ('core-buildup',    'Терапия',   'Терапия',   1, 'Наращивание под коронку',          'Коронка үчүн тишти калыбына келтирүү', 2500, null, '', '', 3),
  ('root-canal-1',    'Терапия',   'Терапия',   1, 'Лечение каналов',                  'Тиш каналын дарылоо',                 1000, null, 'за 1 канал', '1 канал үчүн', 4),
  ('fiber-post',      'Терапия',   'Терапия',   1, 'СВШ (стекловолоконный штифт)',     'СВШ (стекловолокно штифт)',           1000, null, '', '', 5),
  ('crown-pfm',       'Ортопедия', 'Ортопедия', 2, 'Коронка металлокерамика',          'Металлокерамика коронка',              500, null, '', '', 1),
  ('crown-zirconia',  'Ортопедия', 'Ортопедия', 2, 'Коронка из диоксида циркония',     'Цирконий диоксидинен коронка',       15000, null, '', '', 2),
  ('extraction',      'Хирургия',  'Хирургия',  3, 'Удаление зуба',                    'Тиш сууруу',                          2000, null, '', '', 1),
  ('extraction-wisdom','Хирургия', 'Хирургия',  3, 'Удаление зуба мудрости',           'Акыл тишин сууруу',                   3000, 5000, '', '', 2)
on conflict (slug) do nothing;

-- Цены на карточках услуг (ставятся, только если цена ещё не задана в админке)
update public.services set price_from = 3000 where slug = 'cleaning'   and price_from is null;
update public.services set price_from = 1000, price_note_ru = 'за 1 канал', price_note_ky = '1 канал үчүн'
 where slug = 'root-canal' and price_from is null;
update public.services set price_from = 2000 where slug = 'extraction' and price_from is null;

-- Расписание по умолчанию: Пн–Сб 09:00–18:00, обед 13:00–14:00, приём 60 минут.
-- ЭТО ШАБЛОН — замените на реальный график в админ-панели (раздел «Расписание»).
insert into public.doctor_schedules (doctor_id, weekday, is_working, start_time, end_time, break_start, break_end, slot_minutes)
select d.id, wd, wd <> 0, '09:00', '18:00', '13:00', '14:00', 60
  from public.doctors d
 cross join generate_series(0, 6) as wd
on conflict (doctor_id, weekday) do nothing;

-- Контакты клиники: оставлены пустыми для заполнения в админ-панели.
insert into public.clinic_settings (key, value) values
  ('phone', ''),
  ('whatsapp', ''),
  ('instagram', ''),
  ('hours_ru', ''),
  ('hours_ky', ''),
  ('address_ru', 'Проспект Чынгыза Айтматова, 73/1'),
  ('address_ky', 'Чыңгыз Айтматов проспектиси, 73/1'),
  ('map_query', 'Проспект Чынгыза Айтматова 73/1, Бишкек')
on conflict (key) do nothing;

-- =====================================================================
--  КАК СДЕЛАТЬ СЕБЯ АДМИНИСТРАТОРОМ (выполните отдельно после создания
--  пользователя в Authentication → Users → Add user):
--
--  insert into public.admins (user_id)
--  select id from auth.users where email = 'ВАШ_EMAIL@example.com';
-- =====================================================================
