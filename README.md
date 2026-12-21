# Cuaderno on Vercel

The same Cuaderno as on claude.ai: `public/app.js` and `public/app.css` are identical copies, and
`public/index.html` differs by one line (it loads `runtime.js`). `runtime.js` connects the app to:

- **Supabase**: sign-in by email link, the database (with the same access rules), live updates, file uploads
- **Vercel functions** (`api/`): site settings, file links, and the AI conversation tutor
- **The browser**: PDF downloads and Spanish speech

The claude.ai version keeps working on its own. Nothing here touches it, and its data does not move across.

## Setup (about 15 minutes)

### 1. Supabase (free plan is fine)
1. Create an account at supabase.com and a new project. Note its **Project URL** and **anon public key**
   (Project Settings › API).
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it.
3. Make yourself the teacher. In SQL Editor run, with your email:
   `insert into public.teachers (email) values ('you@example.com');`
4. **Authentication › URL Configuration**: set **Site URL** to your Vercel address (after step 2 below),
   and add it under **Redirect URLs**.
5. Optional, recommended: **Authentication › Providers › Email**: if you only want students you invite,
   turn off “Allow new users to sign up” and add students under **Authentication › Users › Invite**.
   Otherwise anyone can create an account, but they see nothing until you link them to a student.
6. Optional: the free plan's built-in email sender is limited to a few emails an hour. For a class,
   set up your own email sender under **Authentication › SMTP Settings**.

### 2. Vercel
1. Put this folder in a GitHub repository (or use the Vercel CLI), then **Add New › Project** on vercel.com
   and import it. No build settings needed.
2. **Settings › Environment Variables**, add:
   - `SUPABASE_URL`: the Project URL
   - `SUPABASE_ANON_KEY`: the anon public key
   - `ANTHROPIC_API_KEY`: optional, turns on the AI conversation tutor (create a key at
     platform.claude.com; usage is billed to that account). Without it, the tutor is hidden, as before.
   - `ANTHROPIC_MODEL`: optional, defaults to `claude-opus-5-5`.
3. Redeploy so the variables take effect, then put the site address into Supabase (step 1.4).

### 3. First sign-in
Open the site, sign in with the teacher email, and you get the teacher portal. Students sign in with
their own email, press “Let my teacher know I’m here”, and you link them from **My students**.

## Differences from the claude.ai version
- Sign-in is an emailed link instead of a Claude account. A small **Sign out** button sits under the
  name in the menu.
- Audio uses the browser's built-in Spanish voice, so it sounds different on each device.
- Uploads accept the same files as before (PDF, JPG/PNG and other images, text), up to 32 MB.
- Your existing claude.ai students, lessons and work are not copied over.
