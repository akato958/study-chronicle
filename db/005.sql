-- Study Chronicle 0.5. Run as project owner. No changes to existing log values.
begin;
set local lock_timeout = '5s';
create or replace function public.sc_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.created_at := old.created_at;
  return new;
end $$;

-- Each entity has its own key space. Keep long narrative fields together in body.
do $migration$
declare
  t text;
  spec text;
begin
  for t,spec in select * from (values
    ('sc_subjects','unique(user_id,title)'),
    ('sc_goals','weekly integer not null check(weekly between 0 and 10080),
       monthly integer not null check(monthly between 0 and 44640), unique(user_id)'),
    ('sc_books','total integer not null check(total>0), progress integer not null check(progress between 0 and total)'),
    ('sc_projects','book uuid, foreign key(user_id,book) references public.sc_books(user_id,uid)'),
    ('sc_topics','level integer not null check(level between 0 and 5), due date, book uuid,
       foreign key(user_id,book) references public.sc_books(user_id,uid)'),
    ('sc_questions','project uuid not null, book uuid,
       unique(user_id,project,uid),
       foreign key(user_id,project) references public.sc_projects(user_id,uid),
       foreign key(user_id,book) references public.sc_books(user_id,uid)'),
    ('sc_ideas','project uuid not null, question uuid not null,
       foreign key(user_id,project,question) references public.sc_questions(user_id,project,uid)'),
    ('sc_journal','project uuid not null, question uuid, day date not null,
       minutes integer not null check(minutes between 0 and 1440),
       foreign key(user_id,project) references public.sc_projects(user_id,uid),
       foreign key(user_id,project,question) references public.sc_questions(user_id,project,uid)'),
    ('sc_tasks','project uuid not null, question uuid, depends uuid, due date,
       unique(user_id,project,uid), check(depends<>uid),
       foreign key(user_id,project) references public.sc_projects(user_id,uid),
       foreign key(user_id,project,question) references public.sc_questions(user_id,project,uid),
       foreign key(user_id,project,depends) references public.sc_tasks(user_id,project,uid)')
  ) as tables(name,definition) loop
    execute format('create table if not exists public.%I (
      uid uuid primary key default gen_random_uuid(),
      user_id uuid not null default auth.uid() references auth.users(id),
      title text not null check(length(trim(title)) between 1 and 500),
      body jsonb not null default ''{}'' check(jsonb_typeof(body)=''object''),
      created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
      unique(user_id,uid), %s)',t,spec);
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    if not exists(select from pg_policies where schemaname='public' and tablename=t and policyname='sc_owner') then
      execute format('create policy sc_owner on public.%I for all to authenticated
        using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
    end if;
  end loop;
end $migration$;

alter table public.study_logs
  add column if not exists uid uuid not null default gen_random_uuid(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists book uuid,
  add column if not exists topic uuid,
  add column if not exists project uuid;
alter table public.study_logs enable row level security;
do $logs$
begin
  if not exists(select from pg_constraint where conrelid='public.study_logs'::regclass and conname='sc_log_uid') then
    alter table public.study_logs
      add constraint sc_log_uid unique(uid),
      add constraint sc_log_book foreign key(user_id,book) references public.sc_books(user_id,uid),
      add constraint sc_log_topic foreign key(user_id,topic) references public.sc_topics(user_id,uid),
      add constraint sc_log_project foreign key(user_id,project) references public.sc_projects(user_id,uid),
      add constraint sc_log_input check(duration between 1 and 1440 and understanding between 1 and 5
        and length(trim(subject)) between 1 and 500) not valid;
  end if;
end $logs$;

do $touch$
declare t text;
begin
  foreach t in array array['study_logs','sc_subjects','sc_goals','sc_books','sc_projects',
    'sc_topics','sc_questions','sc_ideas','sc_journal','sc_tasks'] loop
    execute format('create or replace trigger sc_updated before update on public.%I
       for each row execute function public.sc_touch()',t);
  end loop;
end $touch$;
create index if not exists sc_log_date on public.study_logs(user_id,study_date desc,uid);
create index if not exists sc_log_page on public.study_logs(user_id,uid);
create index if not exists sc_review on public.sc_topics(user_id,due);
create unique index if not exists sc_topic_path on public.sc_topics(user_id,(body->>'area'),(body->>'field'),(body->>'topic'),title);
create index if not exists sc_timeline on public.sc_journal(user_id,project,day);
create index if not exists sc_task_due on public.sc_tasks(user_id,due);
create index if not exists sc_question_ideas on public.sc_ideas(user_id,project,question);
notify pgrst, 'reload schema';
commit;
