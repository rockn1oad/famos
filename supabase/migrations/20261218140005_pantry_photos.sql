-- Pantry item photos (taken with a phone, shown on the tablet). Private bucket,
-- objects stored as <family_id>/<file>, like recipe photos.

alter table public.pantry_items
  add column photo_path text check (char_length(photo_path) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pantry-images', 'pantry-images', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Family can view pantry photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'pantry-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
);

create policy "Parents can upload pantry photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'pantry-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);

create policy "Parents can delete pantry photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'pantry-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);
