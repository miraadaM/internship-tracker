
-- Migration: 202612100001_create_applications

create table public.applications (
    id text not null,
    user_id uuid not null references auth.users(id) on delete cascade,

    company text not null,
    position text not null,
    deadline date,
    job_link text,
    notes text,
    status text not null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    primary key (user_id, id)
);

-- Enable Row Level Security
alter table public.applications
enable row level security;

-- Grant access to authenticated users.
grant select, insert, update, delete
on public.applications
to authenticated;

-- SELECT: Users can only read their own applications.
create policy "Users can read their own applications"
on public.applications
for select
to authenticated
using ((select auth.uid()) = user_id);

-- INSERT: Users can only insert applications belonging to themselves.
create policy "Users can insert their own applications"
on public.applications
for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- UPDATE: Users can only update their own applications.
create policy "Users can update their own applications"
on public.applications
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- DELETE: Users can only delete their own applications.
create policy "Users can delete their own applications"
on public.applications
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Index for retrieving a user's applications efficiently.
create index applications_user_id_idx
on public.applications(user_id);