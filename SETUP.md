# Jotdown PWA + private backend starter

## What's included
- `index.html`: current Jotdown prototype with PWA metadata
- `manifest.webmanifest`: installable app name, standalone display and theme
- `sw.js`: basic offline app-shell caching
- `icons/`: Jotdown black / ivory J / yellow dot icon in iOS and PWA sizes
- `supabase-schema.sql`: private notes table, row-level security policies, and private file bucket
- `config.example.js`: safe client-side configuration template

## Important status
This package is an installable PWA shell and a backend setup starter, not a completed cloud-auth migration. The existing prototype still uses browser local storage until the Supabase client integration is completed and tested. Do not enter sensitive notes expecting cloud backup yet.

## Supabase setup
1. Create a Supabase project.
2. In Authentication > Providers, enable Google.
3. Configure Google OAuth credentials in Google Cloud and add Supabase's callback URL to the Google OAuth client.
4. Add your production app URL to Supabase Authentication > URL Configuration (Site URL and allowed redirect URLs).
5. Open Supabase SQL Editor and run `supabase-schema.sql`.
6. Copy `config.example.js` to `config.js` and add the project URL and publishable/anon key. Never use the service_role key in frontend code.
7. Complete and test the frontend migration so every note read/write uses the signed-in user's Supabase session and `user_id`. Test with two separate accounts to verify isolation.

## Install on iPhone
1. Deploy the contents of this folder to an HTTPS host (for example, a GitHub Pages site or another static host).
2. Open the deployed URL in Safari on your iPhone.
3. Tap Share, then Add to Home Screen.
4. Keep "Open as Web App" enabled if iOS offers the option, then tap Add.

The J. icon will appear on your Home Screen and launch Jotdown in its own app-style window.

## Security notes
- RLS is enabled on the notes table.
- Attachments use a non-public storage bucket and per-user folder policies.
- Do not disable RLS.
- Do not expose Supabase service-role credentials in the app.
- Add server-side validation and scheduled backup/export before relying on the service for important data.
