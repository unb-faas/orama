# Orama Framework — Implemented Features & Architecture

## 1. System Overview

**Orama** is a distributed Function-as-a-Service (FaaS) evaluation, benchmarking, statistical analysis, and runtime/cost prediction framework. It supports provisioning and deprovisioning cloud use-case environments via Terraform, executing distributed HTTP load tests via Apache JMeter and Apache Kafka, analyzing results using $2^k$ factorial design and t-tests, extracting static code complexity metrics via Halstead analysis, and predicting execution duration and cloud cost using a pre-trained Bidirectional LSTM (BLSTM) model.

### 1.1 Service Topology

Defined in [`src/docker-compose.yaml`](../src/docker-compose.yaml) and [`src/docker-compose-worker.yaml`](../src/docker-compose-worker.yaml):

| Service | Container / Tech Stack | Port (Default) | Role |
| :--- | :--- | :--- | :--- |
| **Gateway** | Nginx (`nginx:1.27-alpine` + `apache2-utils` + `certbot`) | `80` (`ACME_PORT`), `3000 -> 8080` (`FRONTEND_PORT`), `443` (`HTTPS_PORT`) | Reverse proxy ([`entrypoint.sh`](../src/nginx/entrypoint.sh)) exposing Frontend and all APIs (`/backend/`, `/orchestrator/`, `/benchmarker/`, `/halsteader/`, `/predictor/`, `/csvs/`, `/jsons/`, `/reports/`) under a single origin, enforcing HTTP Basic Authentication from `AUTH_USERS` on all API routes. Port `80` handles Let's Encrypt ACME challenges and renewals; when `ENABLE_SSL=true` and `DOMAIN` is set, HTTP (`80` and `FRONTEND_PORT`) redirects to HTTPS (`HTTPS_PORT`, default `443`) with automatic 12-hour certificate renewal. |
| **Frontend** | React 18, Vite 6, Material-UI v5, ApexCharts 4, Ace Editor | Internal `3000` | Web dashboard (Orama++ UI, orange theme, collapsible sidebar, `AUTH_USERS` login sending `Basic` auth headers) for managing providers, use cases, benchmarks, workers, factorial designs, and ML predictions using relative proxy paths. |
| **Backend** | Node.js, Express, Knex.js, KafkaJS, Swagger Autogen | Internal `3001` | Core REST API (`/backend/api/v1`), PostgreSQL persistence, Kafka producer/consumer, statistical analysis, and internal service coordination via Docker DNS. |
| **Database** | PostgreSQL 13 (`postgres:13-alpine`) | `5432` | Relational and JSON/JSONB persistence (`tb_provider`, `tb_usecase`, `tb_benchmark`, `tb_benchmark_execution`, `tb_benchmark_execution_partial_result`, `tb_factorial_design`, `tb_worker`). |
| **Orchestrator** | Node.js, Express, Terraform CLI (`1.17.3`), Shell scripts | Internal `3200` | Packages FaaS artifacts (`.zip`), runs `terraform init -upgrade` / `apply` / `destroy`, parses logs for status, and extracts Terraform output URLs. |
| **Benchmarker** | Node.js, Express, Apache JMeter | Internal `3100` | Standalone/local JMeter execution and HTML/CSV report generation service. |
| **Benchmarker Worker** | Node.js, KafkaJS, Apache JMeter | N/A (Kafka) | Distributed worker node (can run locally via Docker DNS or remotely via `docker-compose-worker.yaml`) that sends heartbeats and executes JMeter slices from Kafka topics. |
| **Kafka** | Apache Kafka 3.7.0 (KRaft mode) | `9092` / `9093` / `9094` | Dual-listener message broker (`INTERNAL://kafka:9092` for local containers, `EXTERNAL://:9094` for remote workers) handling `WorkersHealth`, job dispatch, and partial results. |
| **Halsteader** | Python, Flask, Pygments, `multimetric` | Internal `3000` | Extracts Halstead complexity, maintainability index, and TIOBE-style metrics from source code. |
| **Predictor** | Python, Flask, TensorFlow/Keras, scikit-learn, pandas | Internal `5000` | Serves runtime predictions (`/predict_duration`) using a pre-trained BLSTM model (`model_BLSTM.keras`), `LabelEncoder`, and `StandardScaler`. |

---

## 2. Database Schema & Persistence

Managed via Knex migrations in [`src/backend/src/database/migrations/`](../src/backend/src/database/migrations/) and seeds in [`src/backend/src/database/seeds/`](../src/backend/src/database/seeds/):

- **`tb_provider`**: Stores cloud providers (`id`, `name`, `acronym` with unique index, `active`, `costs` JSONB). Seeded with AWS, GCP, Azure, Alibaba Cloud, and IBM Cloud pricing tiers (`hit`, `gb_s`, `vcpu_s`).
- **`tb_usecase`**: Stores deployable/non-deployable use cases (`id`, `name`, `acronym`, `active`, `provisionable`, `parameters` JSON, `urls` JSON, `provision_started_at`, `provision_finished_at`, `unprovision_started_at`, `unprovision_finished_at`, `id_provider` FK).
- **`tb_benchmark`**: Stores benchmark configurations (`id`, `name`, `description`, `concurrences` JSON, `repetitions`, `parameters` JSON, `activation_url`, `warm_up`, `seconds_between_concurrences`, `seconds_between_concurrences_majored_by_concurrence`, `seconds_between_repetitions`, `timeout`, `id_usecase` FK).
- **`tb_benchmark_execution`**: Stores execution runs (`id`, `date`, `started_at`, `finished_at`, `finished`, `results` JSON, `id_benchmark` FK).
- **`tb_benchmark_execution_partial_result`**: Stores per-worker partial JMeter results (`id`, `concurrence`, `repetition`, `requests`, `worker_uuid`, `created_at`, `results` JSON, `id_benchmark_execution` FK).
- **`tb_factorial_design`**: Stores $2^k$ factorial experiment definitions (`id`, `name`, `date`, `benchmarks` JSON).
- **`tb_experiment`**, **`tb_experiment_benchmark`**, **`tb_experiment_run`**, **`tb_experiment_run_item`**: Store sequential multi-benchmark experiments, per-item benchmark configuration overrides (`overrides` JSONB), reprovisioning-between-repetitions flags, multi-round execution history, and linked `tb_benchmark_execution` records.
- **`tb_worker`**: Stores registered benchmark workers (`id`, `uuid` with unique index, `name`, `role`, `active`, `created_at`, `last_up_at`).

---

## 3. Core Implemented Functionalities

### 3.1 Cloud Provider & Cost Configuration
- **CRUD API & UI**: Full management of cloud providers (`/backend/api/v1/provider`) in [`ProviderController.js`](../src/backend/src/controllers/ProviderController.js) and [`src/frontend/src/pages/Provider/`](../src/frontend/src/pages/Provider/).
- **Pricing Metadata**: Providers store region/tier-specific pricing (`costs` JSONB column) managed via an interactive pricing editor in the Provider form and used by the Frontend Code Prediction view to estimate monetary cost per invocation batch.

### 3.2 Use-Case Management & Infrastructure Orchestration
- **29 Pre-built Use Cases** in [`src/use-cases/`](../src/use-cases/):
  - **Calculators (5)**: `lambdacalc`, `gcfcalc`, `azfcalc`, `afccalc`, `icecalc`.
  - **Database APIs (5)**: `lambda2dynamodb`, `gcf2firestore`, `azf2cosmosdb`, `afc2tablestore`, `ice2cloudant`.
  - **Object Storage APIs (5)**: `lambda2s3`, `gcf2gcstorage`, `azf2blobstorage`, `afc2oss`, `ice2cos`.
  - **Genetic Sequence Aligners (14)**: Hirschberg sequence alignment across FaaS and IaaS flavors (`lambdaaligner`, `ec2aligner`, `gcfaligner`, `gcaligner`, `azfaligner`, `azurealigner`, `afcaligner`, `icealigner`, plus `n2f*` variants).
- **Automated Provisioning & Deprovisioning**:
  - Orchestrator endpoints (`/credentials/status`, `/provision/:id/:usecase`, `/unprovision/:id/:usecase`, `/clear-provision/:id/:usecase`, `/status/:id/:usecase`, `/urls/:id/:usecase`, `/getlog/:id/:usecase/:type`) in [`ScriptsController.js`](../src/orchestrator/src/controllers/ScriptsController.js) and [`LogController.js`](../src/orchestrator/src/controllers/LogController.js).
  - **Pre-Provision Credential Validation**: `GET /credentials/status` inspects required provider environment variables and `GCP_JSON_FILE` existence; both `/provision` and the Use Cases / Experiments UI block provisioning with an explicit missing-credentials alert before invoking Terraform.
  - [`provision.sh`](../src/orchestrator/scripts/provision.sh) zips FaaS source directories, injects cloud credentials (`AWS_*`, `AZURE_*`, `GCP_*`, `ALICLOUD_*`, `IBMCLOUD_API_KEY`) and `TF_VAR_*` parameters, runs `terraform init -upgrade` and `terraform apply -auto-approve`, and writes logs to `/logs/{id}/{usecase}/provision.log`.
  - [`unprovision.sh`](../src/orchestrator/scripts/unprovision.sh) destroys cloud resources and automatically cleans `.terraform/providers` to prevent unbounded disk growth. [`clearProvision.sh`](../src/orchestrator/scripts/clearProvision.sh) removes local `/provisions/{id}/{usecase}` and `/logs/{id}/{usecase}` artifacts and resets `urls` and lifecycle timestamps in `tb_usecase`.
  - Blueprints target modern FaaS runtimes and hosting models across all 5 providers:
    - **AWS**: `nodejs24.x` (including `@aws-sdk/client-s3` in `lambda2s3`) and `python3.14`.
    - **GCP**: Cloud Functions 2nd Gen (`google_cloudfunctions2_function` on Cloud Run with `google_cloud_run_service_iam_member`, `nodejs24` / `python313`, `Mi` memory units, `max_instance_count` capped at `100`, and `force_destroy = true` on storage buckets).
    - **Azure**: Flex Consumption (`sku_name = "FC1"`, `azurerm_function_app_flex_consumption`) with Node.js `22` (`azfcalc`, `azf2blobstorage`, `azf2cosmosdb`) and Python `3.12` (`azfaligner`, supporting `512MB`, `2048MB`, `4096MB` instances), workspace-based Application Insights (`azurerm_log_analytics_workspace`), and OneDeploy (`/api/publish?RemoteBuild=true`) via `terraform_data.deploy-zip` with Entra ID Bearer fallback.
    - **Alibaba / IBM**: Alibaba Function Compute v3 (`alicloud_fcv3_function`, `nodejs20` / `python3.12`, SLS logging enabled, `force_destroy = true` on OSS buckets, Singapore `ap-southeast-1` seeded instead of retired `ap-southeast-2`, and `?id=` item lookup in `afc2oss` and `afc2tablestore`), IBM Code Engine (`nodejs-24`, `?id=` item lookup in `ice2cloudant`, and full memory/input-level seed parity for `icealigner`).
  - [`getStatus.sh`](../src/orchestrator/scripts/getStatus.sh) parses Terraform logs into 7 states (`0` Not provisioned through `6` Error on unprovision).
- **Static Code Metrics Extraction**:
  - `GET /backend/api/v1/usecase/:id/getMetrics` ([`UseCaseController.js`](../src/backend/src/controllers/UseCaseController.js)) reads all non-`.pyc` files under `use-cases/{acronym}/faas`, sends them to Halsteader (`/analyze`), and exports a downloadable JSON file under `/jsons/`.

- **Use-Case UI & Validation**: Multi-select filters (provider and provisioning status including `Provisioned`, `Running`, `Error`, and `Unprovisioned` with Select All/Unselect All), terminal log (`outlineTerminal`) and error inspection modals, single-line endpoint URL chips, auto-closing row action menus, **Clear Provision** with a cloud-cost warning confirmation dialog, and a shared `JsonParametersEditor` ([`JsonParametersEditor.js`](../src/frontend/src/components/JsonParametersEditor.js)) with real-time JSON linting and formatting for both `parameters` and `urls` fields.
- **Listing Guidance & Empty States**: Contextual `(i)` info modals in [`PageTitle.js`](../src/frontend/src/components/PageTitle.js) explaining purpose and available operations on all listing pages and Code Prediction, plus filter-aware empty-state messages in [`SearchNotFound.js`](../src/frontend/src/components/SearchNotFound.js).

### 3.3 Distributed Benchmarking & Worker Scheduling
- **Benchmark Configuration & Execution**:
  - CRUD + `GET /benchmark/:id/play` and `GET /benchmark/:id/stop` in [`BenchmarkController.js`](../src/backend/src/controllers/BenchmarkController.js).
  - Supports optional warm-up request (`warm_up`), configurable concurrency lists (`concurrences.list`), multiple repetitions (`repetitions`), inter-concurrence and inter-repetition delays (including concurrency-scaled delays), request timeouts, and JSON parameter editing via `JsonParametersEditor`.
  - Readiness & Filtering: Multi-select filters by provider, use case, and status (`ready`, `idle`, `with_executions`). Readiness checks validate that `usecase.urls` contains a non-empty URL for the benchmark's `activation_url` (both in SQL via `jsonb_each` and in the UI) and that provisionable use cases report orchestrator status `2` (*Provisioned*). Before starting a run, the UI also verifies at least one worker is both `active === 1` and `health === 1`.
- **Kafka-Based Work Distribution**:
  - [`WorkerController.js`](../src/backend/src/controllers/WorkerController.js) consumes heartbeats from Kafka topic `WorkersHealth` to maintain active worker health in `tb_worker`.
  - [`WorkerSchedulerController.js`](../src/backend/src/controllers/WorkerSchedulerController.js) queries active healthy workers, splits `concurrence` requests evenly across workers (assigning remainder to worker 0), and publishes JMeter job payloads to each worker's UUID Kafka topic.
  - [`benchmarker_worker`](../src/benchmarker_worker/src/) consumes jobs from its UUID topic, executes JMeter (`runBenchmark.sh` with `default_get.jmx`, `default_post.jmx`, `default_put.jmx`), and streams partial results back via Kafka (`BenchmarkExecutionPartialResultController.js`).
  - Timeout safeguard: If partial results do not arrive within 300 polling attempts (5 minutes), `WorkerSchedulerController` synthesizes `500` timeout partial results so the execution does not hang indefinitely.

### 3.4 Sequential Experiments & Multi-Round Orchestration
- **End-to-End Automated Lifecycle**:
  - [`ExperimentController.js`](../src/backend/src/controllers/ExperimentController.js) and [`ExperimentDAO.js`](../src/backend/src/dao/ExperimentDAO.js) orchestrate ordered lists of benchmarks (`POST /experiment/:id/play`), validating provider credentials upfront and automatically running **Provision → Benchmark → Unprovision** sequentially for each item.
  - **Per-Repetition Reprovisioning**: When `reprovision_between_repetitions` is enabled (at the experiment or item level), the runner unprovisions and re-provisions the use case between every repetition while consolidating all repetitions into a single `tb_benchmark_execution`.
  - **Non-Destructive Benchmark Overrides**: Supports both **experiment-wide shared overrides** (`default_overrides` JSONB on `tb_experiment`, applying uniformly to all benchmarks in the experiment) and optional **per-item overrides** (`overrides` JSONB on `tb_experiment_benchmark`) for `repetitions`, `concurrences`, `activation_url`, `warm_up`, `timeout`, `seconds_between_concurrences`, `seconds_between_repetitions`, and `parameters` JSON without modifying `tb_benchmark`.
  - **Individual Execution & Multiple Rounds**: Users can trigger the full experiment (`POST /experiment/:id/play`) or execute/rerun any individual benchmark (`POST /experiment/:id/item/:itemId/play`), across multiple tracked rounds (`tb_experiment_run`), and stop active rounds (`POST /experiment/run/:runId/stop`).
  - **Integrated Comparison**: From any experiment or round in [`src/frontend/src/pages/Experiment/`](../src/frontend/src/pages/Experiment/), users can launch the Benchmark Comparison dashboard (`/dashboard/benchmarks/compare/:ids?executions=...`) pre-selected with that round's executions.
  - **Seeded Cross-Cloud Experiments**: [`5_experiments.js`](../src/backend/src/database/seeds/5_experiments.js) seeds 4 ready-to-run experiments covering all 5 cloud providers (AWS, GCP, Azure, Alibaba Cloud, IBM Cloud) across **Calculators**, **API to Object Storage**, **API to DBaaS**, and **Genetic Sequence Aligner (2048 MB)**.

### 3.5 Execution Results, Visualization & Export
- **Execution Tracking & Analytics UI**: [`src/frontend/src/pages/BenchmarkExecutions/Index.js`](../src/frontend/src/pages/BenchmarkExecutions/Index.js) displays execution cards with status badges, duration, request counts, success rate, mean, median (P50), P95, and warmup latency, plus paginated raw request logs with a "Show failures only" filter ([`Details.js`](../src/frontend/src/pages/BenchmarkExecutions/Details.js)).
- **Interactive Statistical Charts**: [`ExecutionAnalytics.js`](../src/frontend/src/pages/BenchmarkExecutions/charts/ExecutionAnalytics.js) and [`statsUtils.js`](../src/frontend/src/pages/BenchmarkExecutions/statsUtils.js) provide **Mean & Median**, **Percentiles** (Min, P50, P90, P95, P99, Max), **One-Way ANOVA** (F-statistic, p-value, $\eta^2$, SS/df/MS table), and **Failures & Success** charts with *By Concurrence* / *By Repetition* grouping, toggles for **95% Confidence Interval (CI)** and **Standard Deviation (±1 SD)**, and PNG/SVG/CSV chart export.
- **Cross-Benchmark & Execution Comparison**: [`Compare.js`](../src/frontend/src/pages/Benchmark/Compare.js) and [`CompareAnalytics.js`](../src/frontend/src/pages/Benchmark/CompareAnalytics.js) allow selecting one or more executions per benchmark (or pre-loading via `?executions=...`) and comparing them via a summary KPI table and **Mean & Median** (with individual **Mean**, **Median**, **CI**, and **SD** switches), **Percentiles**, **ANOVA**, **Warmup Times**, and **Failures & Success** charts.
- **Report & Data Export**: `GET /benchmarkExecution/:id/downloadFile/:type` exports execution results as CSV (`jsonexport`) or JSON under `/csvs/` and `/jsons/`.

### 3.6 Statistical Analysis ($2^k$ Factorial Design & t-Tests)
- Implemented in [`FactorialDesignController.js`](../src/backend/src/controllers/FactorialDesignController.js) and [`utils/factorial.js`](../src/backend/src/utils/factorial.js), configured in [`src/frontend/src/pages/FactorialDesign/Form.js`](../src/frontend/src/pages/FactorialDesign/Form.js) (enforcing **exactly 2 benchmarks**, auto-generating `<Benchmark A> vs. <Benchmark B>` names when unedited, search, *With executions only* / *Selected only* filters, and dynamic factor levels per selected execution), and visualized in [`src/frontend/src/pages/FactorialDesign/Analysis.js`](../src/frontend/src/pages/FactorialDesign/Analysis.js):
  - Validates that 2 benchmarks share matching concurrency levels and repetition counts.
  - Computes a $2^2$ factorial design matrix (factors: Provider and Concurrency), main effects, interaction effect, Sum of Squares (SS), percentage of variation explained ($q_A, q_B, q_{AB}, q_e$), and confidence intervals using `@stdlib/stats-base-dists-t-quantile` (gracefully rendering `N/A` when effective DoF / variance is insufficient).
  - Includes exportable ApexCharts (`RepetitionAvgChart`, `ConcurrenceAvgChart`, `FractionsChart` pie chart) and a **Download JSON** button for exporting the full factorial analysis payload.

### 3.7 Halstead Analysis & ML Runtime/Cost Prediction
- **Halsteader Service** ([`src/halsteader/src/app.py`](../src/halsteader/src/app.py)): Uses Pygments to detect language and `multimetric` CLI to compute Halstead metrics (`volume`, `difficulty`, `effort`, `time`, `bugs`, `vocabulary`, `total_operands`, `distinct_operands`, `total_operators`, `distinct_operators`), `maintainability_index`, and TIOBE metrics.
- **Predictor Service** ([`src/predictor/src/main.py`](../src/predictor/src/main.py)): Exposes `POST /predict_duration`, encoding `provider` (`lambda`, `gcf`, `azf`, `afc`) and `input_level`, scaling features via `StandardScaler`, and running inference with `model_BLSTM.keras`.
- **Frontend Code Prediction** ([`src/frontend/src/pages/Prediction/Index.js`](../src/frontend/src/pages/Prediction/Index.js)): Provides a JavaScript Ace editor with debounced Halstead analysis, dynamic active providers loaded from `tb_provider` (highlighting the fastest provider and showing `N/A` for providers without a trained ML model), workload presets, a cost breakdown table (Requests, Memory, CPU, Total US$ with **Cheapest** badge), and a stacked cost comparison chart.

### 3.8 API Documentation
- **Swagger UI**: Configured across Backend (`/backend/api-doc`), Orchestrator (`/orchestrator/api-doc`), Benchmarker (`/benchmarker/api-doc`) via `swagger-autogen` and `swagger-ui-express`, and across Halsteader (`/halsteader/api-doc` + `/halsteader/openapi.json`) and Predictor (`/predictor/api-doc` + `/predictor/openapi.json`) via OpenAPI 3.0 specs behind the Nginx gateway with `basicAuth` security definitions.
