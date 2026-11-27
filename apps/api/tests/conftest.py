"""Settings for every test, made before the app is imported"""

import os
import tempfile

# the tests run many more jobs from one address than a person would in a day
os.environ.setdefault("TOOLBOX_DAILY_JOBS", "100000")
os.environ.setdefault("TOOLBOX_DAILY_SHARES", "100000")
# shared files go to a throwaway folder, never the real one, and never to Supabase or Upstash
os.environ["TOOLBOX_SHARE_DIR"] = tempfile.mkdtemp(prefix="toolbox-shares-")
for name in ("SUPABASE_URL", "SUPABASE_SERVICE_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "TOOLBOX_CLIENT_IP_HEADER", "TOOLBOX_PROXY_HOPS", "TOOLBOX_BEHIND_PROXY"):
    os.environ.pop(name, None)
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
