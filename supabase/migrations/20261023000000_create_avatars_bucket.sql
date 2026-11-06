-- Create the avatars storage bucket (public so getPublicUrl works)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Allow authenticated users to upload their own avatars
create policy if not exists "Authenticated users can upload own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow authenticated users to update (upsert) their own avatar
create policy if not exists "Authenticated users can update own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow public read access to all avatars (public bucket)
create policy if not exists "Public read access for avatars"
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');
