# Orama Framework — Architectural Assessment & Improvement Roadmap

## 1. Executive Summary

Orama has a modular microservices architecture covering the full FaaS experimentation lifecycle: Terraform provisioning (`orchestrator`), distributed Kafka+JMeter load generation (`backend` + `benchmarker_worker`), statistical analysis ($2^k$ factorial design & t-tests), static complexity extraction (`halsteader`), and ML runtime/cost prediction (`predictor`).

### Recently Completed Milestones
Several previously identified architectural and feature gaps have already been resolved:
- **Multi-Cloud Parity & Terraform Modernization**: Upgraded Terraform and provider runtimes across all 5 clouds (`aws`, `gcp`, `azure`, `alibaba`/`afc`, `ibm`/`ice`), achieving full parity across all 4 use-case families (Calculators, Object Storage, DBaaS including `afc2tablestore`, and Genetic Sequence Aligner including `azfaligner`, `afcaligner`, and `icealigner`).
- **Reverse Proxy, Basic Auth & SSL**: Routed all backend/service APIs through Nginx (disabling direct exposed backend ports), added `.env`-backed Basic Authentication across APIs and Swagger UI, and added optional automated Let's Encrypt SSL (`ENABLE_SSL` + `DOMAIN`).
- **Frontend Tooling & UX Modernization**: Migrated `src/frontend` from CRA 4 to **Vite**, upgraded `@mui/material` to `^5.16.7` and `axios` to `^1.7.9`, made Code Prediction providers dynamic from the database, and improved Cost Estimation, Factorial Design, Benchmark Comparison, and Use Case management UX.
- **Phase 2 (`P1`) Security, Hygiene & Validation**: Hardened `.gitignore` for runtime/secret artifacts, added `src/gcp.json.example`, added `celebrate`/`Joi` validation schemas across all `POST`/`PUT`/`:id` routes in `backend` (with `errors()` registered after routes), and restricted CORS via `CORS_ORIGIN` / `DOMAIN` across `backend`, `orchestrator`, and `benchmarker`.
- **Use-Case Documentation**: Organized detailed per-category documentation and architecture diagrams under [`docs/usecases/`](usecases/).
- **AI Training, Multi-Model Prediction & GPU Opt-In**: Added the **Training** module (`Dense`, `LSTM`, `BLSTM`, `Random Forest`) with dataset composition from accumulated benchmark executions + Halstead metrics or CSV uploads, K-Fold Boxplot & Critical Difference analysis, live epoch-by-epoch logs, active model hot-swapping (`GET /model/info`, `POST /reload_model`), Multi-Model Prediction Comparison, IBM Cloud cost seeding, manageable **Use Case Types** and **Input Levels**, and opt-in NVIDIA GPU acceleration via `src/docker-compose.gpu.yaml`.

### Remaining Technical Debt
1. **Remaining `P0` correctness bugs** (broken Knex migration syntax `});s`, empty-worker crash and timeout off-by-one in `WorkerSchedulerController`, race condition in Halstead file reading).
2. **Lack of automated testing and CI/CD** (no backend/frontend/Python test suites).
3. **Remaining security & validation gaps** (raw shell string interpolation in `orchestrator`, missing `celebrate`/`joi` schema validation in `backend`, wildcard CORS, runtime/DB artifact hygiene).
4. **Brittle orchestration & polling** (log-grepping for Terraform state, 1-second DB polling loops in `WorkerSchedulerController`).
5. **Real-time observability** (SSE/WebSocket streaming for Terraform logs and benchmark execution progress).

---

## 2. How to Use This Roadmap Agentically

Each initiative below is broken into self-contained **Agent Tasks** with:
- **Priority**: `P0` (Critical/Blocker) → `P1` (High) → `P2` (Medium) → `P3` (Enhancement)
- **Target Files**: Exact paths to inspect and modify
- **Implementation Spec**: Concrete changes required
- **Acceptance Criteria & Verification**: Commands or checks an AI agent must run before marking the task complete

---

## 3. Phase 1 — Critical Bug Fixes & Correctness (`P0`) — *Completed*

All Phase 1 (`3.1`–`3.4`) items have been resolved and verified:
- **3.1**: Removed stray `s` in `20250501185204_add_costs_to_provider.js`.
- **3.2**: Guarded empty worker list, fixed timeout loop (`index = 0`), and added singleton Kafka producer reuse in `WorkerSchedulerController.js` (with tests in `src/backend/test/p0_fixes.test.js`).
- **3.3**: Validated `id`, `usecase`, and `TF_VAR_*` query keys (returning HTTP `400` on invalid inputs) and switched `execShell.js` to `execFile` with `env` injection (with tests in `src/orchestrator/test/scripts_security.test.js`).
- **3.4**: Removed module-level `allFilesContent` in `src/backend/src/utils/metrics.js` so `readFilesRecursively(dir)` returns a local buffer cleanly.

---

## 4. Phase 2 — Security, Hygiene & Validation (`P1`) — *Completed*

Both Phase 2 (`4.1`–`4.2`) items have been implemented and verified:
- **4.1**: `.gitignore` updated with explicit runtime/secret paths (`src/data/database/`, `src/data/logs/`, `src/data/provisions/`, `src/data/csvs/`, `src/data/jsons/`, `src/data/reports/`, `src/data/benchmarker/`, `src/data/certbot/`, `*.pem`, `*.key`, `gcp.json`, `.env`) and `src/gcp.json.example` added.
- **4.2**: Added `celebrate`/`Joi` validation schemas (`src/backend/src/backend/api/v1/validators.js`) on all `POST`/`PUT`/`:id` routes (returning structured `400` JSON errors) and restricted CORS origins via `CORS_ORIGIN` / `DOMAIN` across `backend`, `orchestrator`, and `benchmarker`.

---

## 5. Phase 3 — Testing, CI/CD & Code Quality (`P1`)

### 5.1 Automated Test Suites Across Services
- **Problem**: No automated unit or integration tests exist for `backend`, `orchestrator`, `benchmarker_worker`, `halsteader`, or `predictor`.
- **Target Files**:
  - `src/backend/test/` (new)
  - `src/halsteader/tests/` (new)
  - `src/predictor/tests/` (new)
- **Implementation Spec**:
  1. **Backend (`mocha` + `chai`)**: Unit tests for `utils/factorial.js` ($2^2$ matrix, SS, confidence intervals), `utils/summary.js`, `utils/metrics.js`, and `WorkerSchedulerController` (mocking Kafka & DAOs).
  2. **Halsteader (`pytest`)**: Test `/health` and `/analyze` with sample JS and Python snippets, plus invalid input (`400`).
  3. **Predictor (`pytest`)**: Test `/predict_duration` payload validation (`400` on missing fields) and inference output shape with mocked/loaded artifacts.
- **Acceptance Criteria**:
  - `npm test` in `src/backend` and `pytest` in `src/halsteader` and `src/predictor` pass with 0 failures.

### 5.2 GitHub Actions CI Pipeline
- **Target Files**:
  - `.github/workflows/ci.yml` (new)
- **Implementation Spec**:
  1. Run backend unit tests, frontend `npm run lint` + `npm run build`, Python `pytest` for `halsteader`/`predictor`, and `docker compose config` validation on every PR.
- **Acceptance Criteria**:
  - Workflow YAML passes validation and executes all lint/test/build jobs cleanly.

---

## 6. Phase 4 — Architecture, Reliability & Observability (`P2`)

### 6.1 Refactor Backend to Clean Service Layer & Structured Error Handling
- **Problem**: Backend controllers invoke each other via simulated Express `req`/`res` objects (e.g., `app.controllers.BenchmarkController.get({params:{id:id}})`), return inconsistent `(res) ? res.json(...) : result`, and rely on `consign` auto-loading.
- **Target Files**:
  - `src/backend/src/services/` (new)
  - `src/backend/src/controllers/`
- **Implementation Spec**:
  1. Extract business logic (benchmark execution orchestration, factorial analysis, worker scheduling) into pure service classes/modules that throw typed errors.
  2. Keep Express controllers thin (parse HTTP request → call service → format HTTP response) and add a centralized Express error-handling middleware.

### 6.2 Event-Driven Benchmark Completion (Eliminate DB Polling)
- **Problem**: `WorkerSchedulerController.schedule()` polls `BenchmarkExecutionPartialResultController.list()` every 1,000 ms for up to 5 minutes per concurrence/repetition step.
- **Target Files**:
  - `src/backend/src/controllers/WorkerSchedulerController.js`
  - `src/backend/src/controllers/BenchmarkExecutionPartialResultController.js`
- **Implementation Spec**:
  1. Emit an in-process `EventEmitter` (or Redis pub/sub) event whenever `BenchmarkExecutionPartialResultController` persists a partial result from Kafka.
  2. Have `WorkerSchedulerController` await the completion event (with a timeout fallback) instead of polling PostgreSQL every second.

### 6.3 Health Checks, Graceful Shutdown & Structured Logging
- **Target Files**:
  - `src/backend/src/backend/api/v1/routes.js`
  - `src/orchestrator/src/routes.js`
  - `src/benchmarker/src/routes.js`
  - `src/benchmarker_worker/src/index.js`
  - `src/docker-compose.yaml`
- **Implementation Spec**:
  1. Add `GET /health` endpoints to `backend` (checking Postgres + Kafka connectivity), `orchestrator`, and `benchmarker`, plus Docker `healthcheck` definitions in `docker-compose.yaml`.
  2. Handle `SIGTERM`/`SIGINT` in `benchmarker_worker` to cleanly disconnect the Kafka consumer.
  3. Replace `console.log` with structured JSON logging (`pino` or `winston`) including `execution_id`, `worker_uuid`, and `usecase`.

### 6.4 Robust Terraform State & Status Tracking
- **Problem**: [`src/orchestrator/scripts/getStatus.sh`](../src/orchestrator/scripts/getStatus.sh) infers provisioning state by grepping `"Apply complete!"` and `"Error: "` from log files.
- **Target Files**:
  - `src/orchestrator/scripts/provision.sh`
  - `src/orchestrator/scripts/unprovision.sh`
  - `src/orchestrator/scripts/getStatus.sh`
- **Implementation Spec**:
  1. Capture Terraform exit codes (`PIPESTATUS[0]`) and write structured status metadata (`status.json` with `state`, `provider`, `exit_code`, `updated_at`, `error`) instead of relying solely on log grepping.
  2. Support configurable remote Terraform state backends (S3/GCS/Postgres) for multi-instance safety.

---

## 7. Phase 5 — MLOps & Real-Time Observability (`P2–P3`)

### 7.1 Predictor MLOps & Dynamic Model Retraining (`P2`) — *Completed*
- **Summary**: `src/predictor/src/main.py` now supports `GET /health`, `GET /model/info` (reporting `gpu_enabled`, `compute_devices`, `supported_providers`, `supported_input_levels`, `artifact_dir`, and `model_file`), `POST /reload_model`, `POST /train`, `POST /predict_duration_multi`, and clear `400` validation errors. Users can train `Dense`, `LSTM`, `BLSTM`, and `Random Forest` models from PostgreSQL benchmark executions + Halstead metrics or CSV uploads via the **Training** UI, and IBM Cloud (`ice`) provider costs are seeded for cost prediction.

### 7.2 Real-Time Log & Benchmark Progress Streaming (`P3`)
- **Problem**: The frontend currently relies on periodic polling to display Terraform provisioning logs and benchmark execution progress.
- **Target Files**:
  - `src/orchestrator/src/`
  - `src/backend/src/`
  - `src/frontend/src/`
- **Implementation Spec**:
  1. Add Server-Sent Events (SSE) or WebSocket streaming for live Terraform provisioning/unprovisioning logs and benchmark execution progress.
  2. Update `src/frontend` views to consume live streams with automatic fallback to polling when disconnected.
