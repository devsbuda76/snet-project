-- Educational Resources: textbooks & past exam papers
-- Shared across ALL schools (no school_id scoping)

create table if not exists educational_resources (
  id uuid default gen_random_uuid() primary key,
  type text not null check (type in ('textbook', 'past_exam')),
  title text not null,
  subject text not null default '',
  grade text not null default '',
  year text default '',
  description text default '',
  file_url text not null,
  file_name text not null default '',
  file_size bigint default 0,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz default now()
);

-- RLS: everyone can read, only admin + system_engineer can insert/update/delete
alter table educational_resources enable row level security;

drop policy if exists "Anyone can view resources" on educational_resources;
create policy "Anyone can view resources"
  on educational_resources for select using (true);

drop policy if exists "Admins and engineers can insert resources" on educational_resources;
create policy "Admins and engineers can insert resources"
  on educational_resources for insert
  with check (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
        and profiles.role in ('admin', 'system_engineer')
    )
  );

drop policy if exists "Admins and engineers can delete resources" on educational_resources;
create policy "Admins and engineers can delete resources"
  on educational_resources for delete
  using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
        and profiles.role in ('admin', 'system_engineer')
    )
  );

-- Storage bucket for resource files
insert into storage.buckets (id, name, public)
values ('educational-resources', 'educational-resources', true)
on conflict (id) do nothing;

drop policy if exists "Anyone can read resource files" on storage.objects;
create policy "Anyone can read resource files"
  on storage.objects for select
  using (bucket_id = 'educational-resources');

drop policy if exists "Admins can upload resource files" on storage.objects;
create policy "Admins can upload resource files"
  on storage.objects for insert
  with check (
    bucket_id = 'educational-resources'
    and exists (
      select 1 from profiles
      where profiles.id = auth.uid()
        and profiles.role in ('admin', 'system_engineer')
    )
  );

drop policy if exists "Admins can delete resource files" on storage.objects;
create policy "Admins can delete resource files"
  on storage.objects for delete
  using (
    bucket_id = 'educational-resources'
    and exists (
      select 1 from profiles
      where profiles.id = auth.uid()
        and profiles.role in ('admin', 'system_engineer')
    )
  );
