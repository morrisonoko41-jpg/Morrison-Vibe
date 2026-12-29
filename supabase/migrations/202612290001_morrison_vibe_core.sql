-- Morrison Vibe: isolated backend schema. Run only in the NEW Morrison Vibe Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-zA-Z0-9_.]{3,24}$'),
  display_name text not null default 'New creator',
  bio text not null default '',
  avatar_url text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null default '',
  video_path text not null,
  thumbnail_path text,
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  status text not null default 'processing' check (status in ('processing','published','rejected','removed')),
  duration_seconds numeric(7,2),
  created_at timestamptz not null default now()
);

create table if not exists public.video_likes (
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

create table if not exists public.video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.creator_follows (
  creator_id uuid not null references public.profiles(id) on delete cascade,
  follower_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creator_id, follower_id),
  check (creator_id <> follower_id)
);

create table if not exists public.promotion_campaigns (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles(id) on delete cascade,
  target_username text not null,
  objective text not null default 'discovery' check (objective in ('discovery','video_feature','opt_in_notifications')),
  status text not null default 'pending' check (status in ('pending','approved','running','completed','rejected','cancelled')),
  created_at timestamptz not null default now()
);

-- These are transparent AI workflow definitions, not fake human accounts or engagement bots.
create table if not exists public.ai_creator_agents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  purpose text not null,
  enabled boolean not null default false,
  daily_post_limit integer not null default 1 check (daily_post_limit between 0 and 5),
  requires_human_approval boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists videos_feed_idx on public.videos(status, visibility, created_at desc);
create index if not exists comments_video_idx on public.video_comments(video_id, created_at desc);
create index if not exists campaigns_status_idx on public.promotion_campaigns(status, created_at desc);

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.video_likes enable row level security;
alter table public.video_comments enable row level security;
alter table public.creator_follows enable row level security;
alter table public.promotion_campaigns enable row level security;
alter table public.ai_creator_agents enable row level security;
alter table public.verification_requests enable row level security;

create policy "Profiles are publicly readable" on public.profiles for select to anon, authenticated using (true);
create policy "Users create own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Published public videos are readable" on public.videos for select to anon, authenticated using (status = 'published' and visibility = 'public' or creator_id = (select auth.uid()));
create policy "Creators upload own video records" on public.videos for insert to authenticated with check (creator_id = (select auth.uid()));
create policy "Creators update own video records" on public.videos for update to authenticated using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
create policy "Creators delete own video records" on public.videos for delete to authenticated using (creator_id = (select auth.uid()));

create policy "Likes readable" on public.video_likes for select to anon, authenticated using (true);
create policy "Users like as themselves" on public.video_likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove own likes" on public.video_likes for delete to authenticated using (user_id = (select auth.uid()));

create policy "Comments readable" on public.video_comments for select to anon, authenticated using (true);
create policy "Users comment as themselves" on public.video_comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users delete own comments" on public.video_comments for delete to authenticated using (user_id = (select auth.uid()));

create policy "Follows readable" on public.creator_follows for select to anon, authenticated using (true);
create policy "Users follow as themselves" on public.creator_follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "Users unfollow themselves" on public.creator_follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "Users view own campaigns" on public.promotion_campaigns for select to authenticated using (requested_by = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','super_admin'));
create policy "Users request own campaigns" on public.promotion_campaigns for insert to authenticated with check (requested_by = (select auth.uid()));
create policy "Admins manage campaigns" on public.promotion_campaigns for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','super_admin')) with check ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','super_admin'));

create policy "Only super admins read agent definitions" on public.ai_creator_agents for select to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');
create policy "Only super admins manage agent definitions" on public.ai_creator_agents for all to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');

create policy "Creators view own verification requests" on public.verification_requests for select to authenticated using (creator_id = (select auth.uid()) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');
create policy "Creators request verification" on public.verification_requests for insert to authenticated with check (creator_id = (select auth.uid()));
create policy "Only super admin reviews verification" on public.verification_requests for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'super_admin');

-- Private video bucket. Files are not publicly listable; public playback should use signed URLs
-- or a dedicated video delivery provider once transcoding/CDN is configured.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vibe-videos', 'vibe-videos', false, 209715200, array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;

create policy "Creators upload into their own folder" on storage.objects for insert to authenticated
with check (bucket_id = 'vibe-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Creators read own originals" on storage.objects for select to authenticated
using (bucket_id = 'vibe-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Creators update own originals" on storage.objects for update to authenticated
using (bucket_id = 'vibe-videos' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'vibe-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Creators delete own originals" on storage.objects for delete to authenticated
using (bucket_id = 'vibe-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Prevent creators from changing their own verification flag through the Data API.
revoke update on public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url) on public.profiles to authenticated;
