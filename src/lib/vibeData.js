import { supabase } from './supabase';

const BUCKET = 'vibe-videos';
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export async function loadPublishedFeed(userId) {
  if (!supabase) return [];
  const { data: videos, error } = await supabase
    .from('videos')
    .select('id, creator_id, caption, video_path, created_at')
    .eq('status', 'published')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  if (!videos?.length) return [];

  const creatorIds = [...new Set(videos.map(video => video.creator_id))];
  const videoIds = videos.map(video => video.id);
  const [{ data: profiles, error: profileError }, { data: likes, error: likesError }, { data: mine, error: mineError }] = await Promise.all([
    supabase.from('profiles').select('id, username, display_name, avatar_url, is_verified').in('id', creatorIds),
    supabase.from('video_likes').select('video_id').in('video_id', videoIds),
    userId ? supabase.from('video_likes').select('video_id').eq('user_id', userId).in('video_id', videoIds) : Promise.resolve({ data: [], error: null })
  ]);
  if (profileError) throw profileError;
  if (likesError) throw likesError;
  if (mineError) throw mineError;

  const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
  const counts = new Map();
  (likes || []).forEach(like => counts.set(like.video_id, (counts.get(like.video_id) || 0) + 1));
  const likedIds = new Set((mine || []).map(like => like.video_id));

  return Promise.all(videos.map(async video => {
    const { data: signed, error: signedError } = await supabase.storage.from(BUCKET).createSignedUrl(video.video_path, 3600);
    if (signedError) {
      console.warn('Could not create playback URL for video', video.id, signedError);
      return null;
    }
    const profile = profileMap.get(video.creator_id) || {};
    return {
      id: video.id,
      creatorId: video.creator_id,
      name: profile.display_name || profile.username || 'Creator',
      handle: profile.username ? '@' + profile.username : '@creator',
      caption: video.caption || '',
      likes: String(counts.get(video.id) || 0),
      comments: '0',
      src: signed.signedUrl,
      likedByMe: likedIds.has(video.id),
      bg: 'linear-gradient(135deg,#242438,#51406f)'
    };
  })).then(items => items.filter(Boolean));
}

export async function uploadCreatorVideo(userId, file, caption) {
  if (!supabase || !userId) throw new Error('Sign in before uploading a video.');
  if (!file) throw new Error('Choose a video first.');
  if (!file.type.startsWith('video/')) throw new Error('Please choose a video file.');
  if (file.size > MAX_VIDEO_BYTES) throw new Error('This upload is over 100 MB. Choose a smaller video for now.');
  const extension = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
  const path = userId + '/' + crypto.randomUUID() + '.' + extension;
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type || 'video/mp4',
    upsert: false
  });
  if (uploadError) throw uploadError;

  const { data, error: rowError } = await supabase.from('videos').insert({
    creator_id: userId,
    caption: (caption || '').trim().slice(0, 2200),
    video_path: path,
    visibility: 'public',
    status: 'published',
    duration_seconds: null
  }).select('id').single();

  if (rowError) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw rowError;
  }
  return data;
}

export async function toggleVideoLike(videoId, userId, currentlyLiked) {
  if (!supabase || !userId) throw new Error('Sign in to like videos.');
  const result = currentlyLiked
    ? await supabase.from('video_likes').delete().eq('video_id', videoId).eq('user_id', userId)
    : await supabase.from('video_likes').insert({ video_id: videoId, user_id: userId });
  if (result.error) throw result.error;
  return !currentlyLiked;
}

export async function fetchVideoComments(videoId) {
  if (!supabase) return [];
  const { data, error } = await supabase.from('video_comments')
    .select('id, body, created_at, user_id')
    .eq('video_id', videoId)
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) throw error;
  const ids = [...new Set((data || []).map(row => row.user_id))];
  const { data: profiles, error: profileError } = ids.length
    ? await supabase.from('profiles').select('id, username, display_name').in('id', ids)
    : { data: [], error: null };
  if (profileError) throw profileError;
  const names = new Map((profiles || []).map(profile => [profile.id, profile.display_name || profile.username || 'Creator']));
  return (data || []).map(row => ({ id: row.id, name: names.get(row.user_id) || 'Creator', body: row.body }));
}

export async function createVideoComment(videoId, userId, body) {
  if (!supabase || !userId) throw new Error('Sign in to comment.');
  const { error } = await supabase.from('video_comments').insert({
    video_id: videoId,
    user_id: userId,
    body: body.trim().slice(0, 1000)
  });
  if (error) throw error;
}

export async function followCreator(creatorId, userId, following) {
  if (!supabase || !userId) throw new Error('Sign in to follow creators.');
  const result = following
    ? await supabase.from('creator_follows').delete().eq('creator_id', creatorId).eq('follower_id', userId)
    : await supabase.from('creator_follows').insert({ creator_id: creatorId, follower_id: userId });
  if (result.error) throw result.error;
  return !following;
}
