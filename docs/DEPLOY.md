# Putting Toolbox online

Toolbox is two parts:

| Part | Where | What it costs |
| --- | --- | --- |
| Website (`apps/web`) | [Vercel](https://vercel.com), Hobby plan | Free |
| Server (`apps/api`) | [Render](https://render.com), Docker web service | Free plan runs every tool except speech; Standard (2 GB) for speech |
| Share Link files | [Supabase](https://supabase.com) Storage | Free plan (1 GB) |
| Daily limits, usage numbers | [Upstash](https://upstash.com) Redis | Free plan |

Supabase and Upstash are optional. Without them the server keeps shared files in a local folder and the
counts in memory, which is fine on your own computer, but a host like Render wipes both when it restarts.

## 1. Supabase (shared files)

1. Create a project.
2. **Storage > New bucket**, name it `shares`, and leave **Public bucket** off. Only the server reads it.
3. **Project Settings > API**: copy the **Project URL** and a **secret key** (`sb_secret_...`, under API Keys; older projects call it **service_role**). The service key
   stays on the server; it must never go into the website.

No tables are needed: each shared file is stored next to a small file with its name and expiry time.

## 2. Upstash (daily limits)

1. Create a Redis database (pick the region nearest your Render server).
2. On its page, under **REST API**, copy the URL and the token.

## 3. Render (the server)

1. **New > Blueprint**, pick this repository. Render reads `render.yaml`.
2. Fill in the settings it asks for:
   - `TOOLBOX_ORIGINS`: the website's address (step 4), for example `https://toolbox.vercel.app`
   - `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
3. Wait for the build (Tesseract and the Urdu and English OCR models are installed inside it), then open
   `https://<your-service>.onrender.com/health`. It should say `"ok": true`, `"ocr": true`,
   `"storage": "SupabaseShares"` and `"counting": "UpstashCounter"`.

### Speech and translation models

- **Speech to Text and Subtitles** need the Whisper model and about 1.5 GB of memory. Add a build
  argument `WITH_SPEECH=1` in Render (Settings > Docker) on a plan with at least 2 GB.
- **Translate Subtitles** needs the four Argos models, which must be downloaded in a browser (see
  `apps/api/README.md`). Put them on a Render disk mounted at `/app/models`, or build the image on your
  computer with the models copied in.

Without these models the three tools say so politely; every other tool works.

### More than one server

Daily limits and one-download links stay correct across several server processes or instances only
with Upstash set up (in memory, each process keeps its own counts). The 800 MB space limit for shared
files is always worked out by each process on its own, so with N processes set `TOOLBOX_SHARE_SPACE_MB`
to about 800 / N to stay inside Supabase's free 1 GB.

## 4. Vercel (the website)

1. **Add New > Project**, pick this repository, and set **Root Directory** to `apps/web`.
2. Add the setting `NEXT_PUBLIC_TOOLBOX_API` = the Render address from step 3.
3. Deploy. Then put the Vercel address into Render's `TOOLBOX_ORIGINS` if you haven't yet.

## 5. Check it

- **Visitors' addresses (do this first).** Open `https://<server>/health` on your laptop and on your
  phone's mobile data. `"your_address"` must be your own address each time (compare with any "what is my
  IP" site), and different on the two. If both show the same address, the server sees Render's proxy
  instead of the visitor, and everyone would share one daily limit: change `TOOLBOX_PROXY_HOPS` in
  `render.yaml` and check again. On Render it is `3` (the visitor, then Cloudflare, then Render's own proxy):
  `1` shows a `10.x` address and `2` a Cloudflare `104.x` address for everyone.
- **Made-up addresses must not work.** Run these two; both must still show your own address:

  ```bash
  curl -H "X-Forwarded-For: 1.2.3.4" https://<server>/health
  curl -H "True-Client-IP: 1.2.3.4" -H "CF-Connecting-IP: 1.2.3.4" https://<server>/health
  ```

  If `1.2.3.4` appears, anyone could skip the daily limits: lower `TOOLBOX_PROXY_HOPS`. Only set
  `TOOLBOX_CLIENT_IP_HEADER` if the second command shows your own address with that header set, which
  proves the host replaces it.
- `/tools/compress-pdf`: compress a PDF (the server answers).
- `/tools/share-link`: make a link, open it in a private window, download.
- Make 31 server jobs in a day: the 31st says the free jobs start again at midnight. A 6th share link
  in a day says the same.
- `https://<server>/usage`: how many jobs each tool ran today.

## Running the server in Docker on your own computer

```bash
docker build -t toolbox-api apps/api
docker run -p 8000:8000 --env-file apps/api/.env toolbox-api
```
