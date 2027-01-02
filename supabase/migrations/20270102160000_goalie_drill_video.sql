-- Your own video for a drill (a clip saved from a phone, say), played on the
-- coach page. Private bucket, objects stored as <family_id>/<file>, like the
-- pantry photos. The browser uploads straight to storage with a one-time
-- ticket from the server (a video is far too big to pass through the app).
--
-- Limit 100 MiB here; the project's own limit (Storage settings) applies too,
-- and the lower of the two wins.

alter table public.goalie_drills
  add column video_path text check (char_length(video_path) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'drill-videos', 'drill-videos', false, 104857600,
  array['video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do nothing;

-- Goalie drills are parents only, so their videos are too. (The coach page
-- gets short-lived links from the server, not through these policies.)
create policy "Parents can view drill videos"
on storage.objects for select to authenticated
using (
  bucket_id = 'drill-videos'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);

create policy "Parents can upload drill videos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'drill-videos'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);

create policy "Parents can delete drill videos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'drill-videos'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);
