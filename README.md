# Morrison Vibe — Android app source

A responsive short-video community app prototype, packaged with Capacitor for Android. This project is separate from Morrison's Mod Store and is intended to use its own Supabase project.

## Included in this build
- Full-screen vertical video feed, For You / Following tabs and swipe navigation
- Discover/search, creator profiles, comments, likes, saves and follow entry points
- Email sign-in/sign-up wired to Supabase Auth when backend credentials are configured (preview fallback otherwise)
- Creator Hub with creator promotion request UI
- AI Creator Agent control concept for transparent content workflows (not fake engagement accounts)
- Yellow verification workflow reserved for a server-assigned `super_admin` role
- Black/yellow responsive design and Capacitor Android configuration

## Backend setup — separate Morrison Vibe project
1. A separate project named **Morrison Vibe** has already been created in the connected Supabase organisation (region `eu-west-1`). It is separate from Morrison's Mod Store.
2. The core database migration `supabase/migrations/202612290001_morrison_vibe_core.sql` has been applied and verified.
3. `.env.production` contains only the project URL and its public publishable key so the Android build can connect. No service-role or secret key is included.
4. Configure email confirmation and allowed redirect URLs in Supabase Auth before public testing.
5. Assign the `super_admin` role only from a trusted server/admin process by setting the user's `app_metadata.role`. Never set this from the browser or user-editable metadata.

The SQL enables RLS on every app table and creates a private `vibe-videos` bucket with per-user folder policies. It deliberately does not create any fake creator accounts or automatic mass-like/comment functions. AI agents are planned as transparent content assistants: scheduling original/authorized videos, drafting captions, moderation assistance and human-approved replies.

### Video delivery note
Supabase Storage provides the initial private upload bucket. A production short-video service still needs upload processing/transcoding, thumbnails, adaptive streaming and CDN delivery. Use official platform APIs/embeds or creator-owned/licensed files when importing content from other platforms; do not scrape or repost content without permission.

## Build Android APK with Codemagic
1. Create a separate GitHub repository for Morrison Vibe and upload this project.
2. Open [Codemagic](https://codemagic.io/start/) and connect that repository.
3. The included `.env.production` already provides the public project URL and publishable key; no secret key is needed in the Android client.
4. Run workflow `morrison-vibe-android` and download the APK from build artifacts.

The workflow uses Node 24 and Java 21, builds the Vite app, creates/syncs the Capacitor Android project and runs Gradle `assembleDebug`.

## Honest build status
This is the next-stage source build, not yet a compiled or device-tested APK. The app's auth and campaign request can use Supabase once a separate project is configured. Video upload/playback pipeline, real recommendation delivery, agent scheduler/workers, push notifications, moderation operations and super-admin badge controls still need their server-side implementation and verification.

## App identity
- Name: Morrison Vibe
- Android ID: `com.morrison.vibe`
- Style: dark/black surfaces with yellow accents
