# Genetic Sequence Aligner Use Cases

The **Genetic Sequence Aligner** use cases evaluate CPU-intensive scientific workloads across FaaS and IaaS platforms. Each implementation aligns two genetic sequences using **Hirschberg's global alignment algorithm** (linear-space Needleman-Wunsch) and persists execution metadata and alignment results to cloud object storage.

---

## 1. Execution Flow & API Contract

1. **Input (`PUT` / `POST` depending on flavor):** Receives a JSON payload containing:
   - `s1`, `s2`: DNA/protein sequences to align.
   - `t1`, `t2`: Sequence titles/identifiers.
   - `service`: Identifier prefix for the storage path (e.g., `lambda-2048`, `gcf-2048`, `azf-2048`, `afc-2048`, `ice-2048`).
   - `concurrence`, `repetition`, `execid`: Benchmark run metadata.
   - `bucket` / `container`: Target storage bucket/container name (`afcaligner` and `icealigner` write to their Terraform-provisioned bucket; `azfaligner` creates/uses the specified container in its provisioned Storage Account).
2. **Start Marker Upload:** Writes an initial JSON file to object storage at:
   `<service>/repetition_<repetition>/concurrence_<concurrence>/hirschberg-<execid>_<timestamp>.json`
3. **Hirschberg Alignment:** Computes the global alignment `(align_s1, align_s2)` and alignment `score` (match `+5`, substitution `-100`, gap `-3`).
4. **Final Result Upload:** Overwrites the JSON object in storage with `finished_at`, `duration`, `score`, and the aligned sequences.
5. **Response:** Returns HTTP `200` with `{"result": "done"}` (IBM `icealigner` also includes `duration` and `score`).

### Input Levels (`low`, `medium`, `high`)
All five FaaS providers include standardized **2048 MB** benchmarks (`30` repetitions, concurrences `[1, 2, 4, 8, 16, 32]`, `timeout: 300`) across three input sizes:
- **`low`**: 117 vs 38 bases (`NC_045512.2` ORF10 vs `YP_009725255.1`).
- **`medium`**: 966 vs 1,136 bases (`NC_021546.1` vs `NM_001142364.1`).
- **`high`**: 4,114 vs 4,123 bases (SARS-CoV-2 spike gene `OK084631.1` vs `OK084572.1`).

---

## 2. FaaS & IaaS Overview

| Use Case | Provider / Platform | Runtime / Language | Memory / Size Variants | Source |
| :--- | :--- | :--- | :--- | :--- |
| `lambdaaligner` | AWS Lambda | `python3.14` | `512MB`–`3072MB` | [`src/use-cases/lambdaaligner/`](../../src/use-cases/lambdaaligner/) |
| `ec2aligner` | AWS EC2 (IaaS) | Python | `t3a`, `c5a`, `t4g`, `c6g` (IDs `80`–`87`) | [`src/use-cases/ec2aligner/`](../../src/use-cases/ec2aligner/) |
| `gcfaligner` | GCP Cloud Functions 2nd Gen | `python313` | `512MB`, `1024MB`, `2048MB`, `4096MB` (IDs `194`–`197`) | [`src/use-cases/gcfaligner/`](../../src/use-cases/gcfaligner/) |
| `gcaligner` | GCP Compute Engine (IaaS) | Python | `e2-standard-4`, `e2-highcpu-*` (IDs `190`–`193`) | [`src/use-cases/gcaligner/`](../../src/use-cases/gcaligner/) |
| `azfaligner` | Azure Functions Flex Consumption (`FC1`) | `python` (`3.12`) | `512MB`, `2048MB`, `4096MB` (IDs `290`–`292`, `297`) | [`src/use-cases/azfaligner/`](../../src/use-cases/azfaligner/) |
| `azurealigner` | Azure VM (IaaS) | Python | `Standard_D4s_v3`–`D32s_v4` (IDs `293`–`296`) | [`src/use-cases/azurealigner/`](../../src/use-cases/azurealigner/) |
| `afcaligner` | Alibaba Function Compute v3 | `python3.12` | `512MB`, `1024MB`, `2048MB`, `4096MB` (IDs `394`–`397`) | [`src/use-cases/afcaligner/`](../../src/use-cases/afcaligner/) |
| `icealigner` | IBM Code Engine Functions | `nodejs-24` | `0.5GB` (`0.125 vCPU`), `1GB` (`0.25`), `2GB` (`0.5`), `4GB` (`1`) (IDs `430`, `494`–`497`) | [`src/use-cases/icealigner/`](../../src/use-cases/icealigner/) |
| `n2f*aligner*` | AWS / GCP / Azure (Node2FaaS) | Node.js / Python | IaaS & FaaS comparison pairs | [`src/use-cases/`](../../src/use-cases/) |

---

## 3. FaaS Provider Implementations & Architectures

### 3.1 AWS (`lambdaaligner`)
- **Function & Storage:** [`faas/aws/put/`](../../src/use-cases/lambdaaligner/faas/aws/put/) (`python3.14`) using `boto3` to persist alignment markers and results into **Amazon S3**.
- **Blueprints:** AWS Lambda + API Gateway / Function URL + S3 bucket.
- **Seeded Benchmarks:** Memory sweep (`512MB` to `3072MB`) and `low`/`medium`/`high` input-level benchmarks on `2048MB`.

![lambdaaligner](../../diagrams/usecases/lambdaaligner.png)

### 3.2 Google Cloud (`gcfaligner`)
- **Function & Storage:** [`faas/gcp/put/main.py`](../../src/use-cases/gcfaligner/faas/gcp/put/main.py) (`python313`, `functions-framework>=3.8.0`, `google-cloud-storage>=2.18.0` with lazy `storage.Client()` initialization) persisting results into **Google Cloud Storage**.
- **Blueprints:** Cloud Functions 2nd Gen (`google_cloudfunctions2_function`), `available_memory` minimum `256Mi`, `max_instance_count` capped at `100`, `timeout_seconds = 540`.
- **Seeded Benchmarks:** Memory sweep `194`–`197` (`512MB`–`4096MB`) and `low`/`medium`/`high` benchmarks `501`–`503` (use case `196`, `2048MB`).

![gcfaligner](../../diagrams/usecases/gcfaligner.png)

### 3.3 Microsoft Azure (`azfaligner`)
- **Function & Storage:** [`faas/azure/put/function_app.py`](../../src/use-cases/azfaligner/faas/azure/put/function_app.py) (Azure Functions Python v2 programming model, HTTP route `/api/put`, `azure-storage-blob`) persisting results into **Azure Blob Storage**.
- **Blueprints:** Flex Consumption (`FC1`, `python` `3.12`), supporting `512`, `2048`, and `4096` MB (`instance_memory_in_mb`). Automatically provisions a Storage Account and injects `AZURE_STORAGE_CONNECTION_STRING` (optional `storageConnection` override in benchmark parameters). Deployed via OneDeploy (`/api/publish?RemoteBuild=true`).
- **Seeded Benchmarks:** Memory sweep `290`–`292` + `297`, and `low`/`medium`/`high` benchmarks `511`–`513` (use case `291`, `2048MB`).

![azfaligner](../../diagrams/usecases/azfaligner.png)

### 3.4 Alibaba Cloud (`afcaligner`)
- **Function & Storage:** [`faas/ali/put/index.py`](../../src/use-cases/afcaligner/faas/ali/put/index.py) (`python3.12`, zero external dependencies — uploads directly to **Alibaba Cloud OSS** using Python stdlib `urllib.request` + HMAC-SHA1 OSS v1 signing).
- **Blueprints:** Function Compute v3 (`alicloud_fcv3_function`, proportional `cpu`, `timeout = 540`, SLS logging enabled) + `alicloud_fcv3_trigger` + `alicloud_oss_bucket` (`force_destroy = true`).
- **Seeded Benchmarks:** Memory sweep `394`–`397` (`512MB`–`4096MB`) and `low`/`medium`/`high` benchmarks `521`–`523` (use case `396`, `2048MB`).

![afcaligner](../../diagrams/usecases/afcaligner.png)

### 3.5 IBM Cloud (`icealigner`)
- **Function & Storage:** [`faas/ibm/put/index.js`](../../src/use-cases/icealigner/faas/ibm/put/index.js) (`nodejs-24`, zero external dependencies — uploads directly to **IBM Cloud Object Storage** using `fetch` and cached IAM Bearer tokens).
- **Language Note:** Because `nodejs-24` is the only managed function runtime available in IBM Code Engine Functions, Hirschberg's algorithm was ported to single-file JavaScript, verified to produce the exact same alignment and score (`20433` on the full SARS-CoV-2 spike sequences) as the Python implementation. Keep this runtime difference in mind when comparing latency against Python-based providers.
- **Blueprints:** Code Engine Project + Function (`ibm_code_engine_function`), IBM Cloud Object Storage bucket (`ibm_cos_bucket`), and `Writer` resource key (`ibm_resource_key`).
- **Seeded Benchmarks:**
  - `630`: `IBM ICE 1vCPU align (reduced)` (use case `430`, 3 repetitions, concurrences `[1, 5, 10]`).
  - `694`–`697`: `IBM ICE 512mb/1024mb/2048mb/4096mb align` (use cases `494`–`497`, 10 repetitions, concurrences `[1, 20, 40, 60, 80, 100]`).
  - `531`–`533`: `IBM ICE 2048mb align low/medium/high level` (use case `496`, 30 repetitions, concurrences `[1, 2, 4, 8, 16, 32]`).

![icealigner](../../diagrams/usecases/icealigner.png)
