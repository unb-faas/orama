# afcaligner — Alibaba Function Compute Genetic Sequence Aligner

`afcaligner` is the Alibaba Cloud Function Compute v3 (Python 3.12) implementation of the Hirschberg genetic sequence aligner, equivalent to `lambdaaligner` (AWS), `gcfaligner` (GCP), and `azfaligner` (Azure).

## Architecture & Blueprints
- **Handler**: [`faas/ali/put/index.py`](faas/ali/put/index.py) (FC v3 HTTP trigger handler `index.put`, using Python stdlib `urllib.request` + HMAC-SHA1 OSS v1 signing with zero external dependencies)
- **Algorithm**: [`faas/ali/put/alignment/`](faas/ali/put/alignment/) (Hirschberg sequence alignment)
- **Terraform Blueprints**: [`blueprints/ali/`](blueprints/ali/)
  - `alicloud_fcv3_function` (`runtime = "python3.12"`, proportional `cpu`, `timeout = 540`)
  - `alicloud_fcv3_trigger` (`trigger_type = "http"`, `authType = "anonymous"`, `methods = ["GET", "POST", "PUT"]`)
  - `alicloud_oss_bucket` (`force_destroy = true`) + `alicloud_log_project` / `alicloud_log_store` (SLS logging and metrics enabled)

## Seeded Use Cases & Benchmarks
- **Use Cases** ([`2_3_usecases_alibaba.js`](../../backend/src/database/seeds/2_3_usecases_alibaba.js)):
  - `394`: `AFC (512mb) with sequence aligner` (`memory: 512`)
  - `395`: `AFC (1024mb) with sequence aligner` (`memory: 1024`)
  - `396`: `AFC (2048mb) with sequence aligner` (`memory: 2048`)
  - `397`: `AFC (4096mb) with sequence aligner` (`memory: 4096`)
- **Benchmarks** ([`3_3_bechmarks_alibaba.js`](../../backend/src/database/seeds/3_3_bechmarks_alibaba.js)):
  - `394`, `395`, `396`, `397` (`activation_url: "put"`, concurrences `1, 20, 40, 60, 80, 100`, 10 repetitions).
