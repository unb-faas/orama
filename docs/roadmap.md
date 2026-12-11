> **AI-Assisted Documentation Notice:** This roadmap was generated with the assistance of AI based on a static architectural and source-code analysis of the Orama Framework. It is structured to support **agentic implementation**—each item includes target files, concrete engineering tasks, acceptance criteria, and verification steps.

# Orama Framework — Architectural Assessment & Improvement Roadmap

## 1. Executive Summary

Orama has a solid, modular microservices architecture covering the full FaaS experimentation lifecycle: Terraform provisioning (`orchestrator`), distributed Kafka+JMeter load generation (`backend` + `benchmarker_worker`), statistical analysis ($2^k$ factorial design & t-tests), static complexity extraction (`halsteader`), and ML runtime/cost prediction (`predictor`).

However, the codebase currently exhibits **research-prototype technical debt** that limits reliability, security, and maintainability:
1. **Immediate correctness bugs** (broken Knex migration syntax, shared-reference mutation in Kafka job dispatch, `unprovision` variable typo, race condition in Halstead file reading).
2. **Lack of automated testing and CI/CD** (no backend/frontend/Python test suites despite `mocha`/`chai` being installed).
3. **Security & secret-hygiene gaps** (no API authentication, wildcard CORS, unescaped shell argument interpolation, committed runtime/DB artifacts).
4. **Brittle orchestration & polling** (log-grepping for Terraform state, 1-second DB polling loops in `WorkerSchedulerController`).
5. **Outdated frontend & Node/Python tooling** (CRA 4, React 17, MUI v5-beta, `axios` 0.21, `consign`).

---

## 2. How to Use This Roadmap Agentically

Each initiative below is broken into self-contained **Agent Tasks** with:
- **Priority**: `P0` (Critical/Blocker) → `P1` (High) → `P2` (Medium) → `P3` (Enhancement)
- **Target Files**: Exact paths to inspect and modify
- **Implementation Spec**: Concrete changes required
- **Acceptance Criteria & Verification**: Commands or checks an AI agent must run before marking the task complete

---

## 3. Phase 1 — Critical Bug Fixes & Correctness (`P0`)

### 3.1 Fix Broken Knex Migration Syntax
- **Problem**: [`src/backend/src/database/migrations/20250501185204_add_costs_to_provider.js`](../src/backend/src/database/migrations/20250501185204_add_costs_to_provider.js) contains a stray character `s` on line 4 (`});s`), causing `SyntaxError` during `knex migrate:latest` on fresh deployments.
- **Target Files**:
  - `src/backend/src/database/migrations/20250501185204_add_costs_to_provider.js`
- **Implementation Spec**:
  1. Remove the stray `s` on line 4.
  2. Verify both `up` and `down` migrations parse cleanly.
- **Acceptance Criteria**:
  - `node -c src/backend/src/database/migrations/20250501185204_add_costs_to_provider.js` exits with code `0`.

### 3.2 Fix Shared-Object Mutation, Empty-Worker Crash & Off-by-One in `WorkerSchedulerController`
- **Problem**: In [`src/backend/src/controllers/WorkerSchedulerController.js`](../src/backend/src/controllers/WorkerSchedulerController.js):
  1. If `getActiveWorkers()` returns `[]`, `workers[restPosition].requests += requestBucket` throws `TypeError` (lines 29–30).
  2. `workers.forEach(async worker => { const tempPar = parameters; tempPar.requests = worker.requests; ... })` mutates the same `parameters` reference across all iterations (lines 36–45).
  3. On timeout (`maxTentative === 0`), `for (let index = 1; index < difference; index++)` pushes `difference - 1` items instead of `difference` (line 65).
  4. `produce()` creates and disconnects a new `Kafka` client/producer on every message instead of reusing a persistent producer.
- **Target Files**:
  - `src/backend/src/controllers/WorkerSchedulerController.js`
- **Implementation Spec**:
  1. Guard `if (workers.length === 0) return reject(new Error('No active healthy workers available'));`.
  2. Clone `parameters` per worker (`const tempPar = { ...parameters, requests: worker.requests };`) and use `Promise.all(workers.map(...))` instead of `forEach(async ...)`.
  3. Fix the timeout loop bound to `for (let index = 0; index < difference; index++)`.
  4. Initialize a singleton Kafka producer at module/controller scope with reconnect handling.
- **Acceptance Criteria**:
  - Unit tests verify even/uneven request splitting, 0-worker rejection, isolated `requests` per worker payload, and exact `difference` count on timeout.

### 3.3 Fix `unprovision` `TF_VAR` Typo & Shell Parameter Handling in Orchestrator
- **Problem**: In [`src/orchestrator/src/controllers/ScriptsController.js`](../src/orchestrator/src/controllers/ScriptsController.js):
  - Line 110 builds `&TF_VAR_&${row}=${req.query[row]}&` (extra `&` inside variable name) during `unprovision`.
  - Query parameters are concatenated into shell strings without validation, risking shell injection.
- **Target Files**:
  - `src/orchestrator/src/controllers/ScriptsController.js`
  - `src/orchestrator/scripts/provision.sh`
  - `src/orchestrator/scripts/unprovision.sh`
- **Implementation Spec**:
  1. Fix `TF_VAR_${row}` in `unprovision`.
  2. Validate `id` (numeric/UUID) and `usecase` (alphanumeric/slug, no `..` or `/`) and validate `req.query` keys against `/^[a-zA-Z0-9_]+$/` before passing as environment variables (`execFile` / `spawn` with `env` instead of raw shell string interpolation).
- **Acceptance Criteria**:
  - Invalid `usecase` or `TF_VAR` keys return HTTP `400`.
  - `unprovision` passes valid `TF_VAR_<name>` variables to Terraform.

### 3.4 Fix Concurrency Race Condition in Halstead Metrics Extraction
- **Problem**: [`src/backend/src/utils/metrics.js`](../src/backend/src/utils/metrics.js) stores `let allFilesContent = ''` at module scope, causing concurrent `GET /usecase/:id/getMetrics` calls to corrupt each other's source code buffer.
- **Target Files**:
  - `src/backend/src/utils/metrics.js`
- **Implementation Spec**:
  1. Make `readFilesRecursively(dir)` return a local string or array of chunks rather than mutating a module-level variable.
- **Acceptance Criteria**:
  - Parallel calls to `getMetricsFromSourceCode` for different use cases return independent, deterministic source payloads.

---

## 4. Phase 2 — Security, Hygiene & Validation (`P1`)

### 4.1 Repository Hygiene & Secret Protection
- **Problem**: Runtime data (`src/data/database/`, `src/data/logs/`, `src/gcp.json`) exists in the workspace tree, risking accidental credential or binary state exposure.
- **Target Files**:
  - `.gitignore`
  - `src/.env.example` (create/verify)
- **Implementation Spec**:
  1. Ensure `.gitignore` ignores `src/data/database/`, `src/data/logs/`, `src/data/provisions/`, `src/data/csvs/`, `src/data/jsons/`, `src/data/reports/`, `src/data/benchmarker/`, `*.pem`, `gcp.json`, and `.env`.
  2. Provide `src/gcp.json.example` (alongside the existing `src/.env-example` and `src/.env.worker.example`) with placeholder values.
- **Acceptance Criteria**:
  - `git status` shows no untracked runtime data or credential files when running locally.

### 4.2 API Input Validation & Authentication Layer
- **Problem**: `backend`, `orchestrator`, and `benchmarker` have no active authentication (`makeCallbackList` in [`routes.js`](../src/backend/src/backend/api/v1/routes.js) is an unused stub), allow `cors({ origin: "*" })`, and lack request body/param validation despite `celebrate` being listed in `src/backend/package.json`.
- **Target Files**:
  - `src/backend/src/backend/api/v1/routes.js`
  - `src/backend/src/config/middlewares.js`
  - `src/orchestrator/src/routes.js`
  - `src/benchmarker/src/routes.js`
- **Implementation Spec**:
  1. Add `celebrate`/`joi` validation schemas for all `POST`/`PUT` and `:id` routes in `backend`.
  2. Add optional API-key or JWT/OIDC middleware (configurable via `AUTH_ENABLED=true|false`) to protect mutating endpoints and internal service-to-service calls (`orchestrator`, `benchmarker`).
  3. Restrict CORS origins via `CORS_ORIGIN` environment variable (defaulting to `FRONTEND_URL`).
- **Acceptance Criteria**:
  - Malformed payloads return structured `400` JSON errors.
  - When `AUTH_ENABLED=true`, unauthenticated requests return `401`.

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

## 7. Phase 5 — MLOps, Multi-Cloud Parity & Frontend Modernization (`P2–P3`)

### 7.1 Predictor MLOps & IBM Code Engine Support (`P2`)
- **Problem**: [`src/predictor/src/main.py`](../src/predictor/src/main.py) hardcodes `best_results_path` to `/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/` and lacks `/health` and `/model/info` endpoints; [`src/frontend/src/pages/Prediction/Index.js`](../src/frontend/src/pages/Prediction/Index.js) hardcodes `["lambda", "gcf", "azf", "afc"]`, omitting IBM (`ice`).
- **Target Files**:
  - `src/predictor/src/main.py`
  - `src/frontend/src/pages/Prediction/Index.js`
- **Implementation Spec**:
  1. Parameterize `MODEL_DIR` via environment variable, add `GET /health` and `GET /model/info` (exposing supported providers, input levels, and model version), and return clear `400` errors for unseen categorical labels instead of unhandled `ValueError` from `LabelEncoder`.
  2. Add a dataset export script from PostgreSQL (`tb_benchmark_execution` + Halsteader) to streamline retraining with new providers (e.g., IBM Code Engine `ice`) and runtimes (Python, Go).

### 7.2 Frontend Stack Upgrade & Real-Time Streaming (`P3`)
- **Problem**: `src/frontend` uses `react-scripts` 4.0.0, React 17, `@material-ui/core` v5.0.0-beta.4, `react-router-dom` v6.0.0-beta.4, and `axios` 0.21.4.
- **Target Files**:
  - `src/frontend/package.json`
  - `src/frontend/src/`
- **Implementation Spec**:
  1. Migrate build tooling from `react-scripts` 4 to Vite, upgrade React to 18, MUI to stable `@mui/material` v5/v6, `react-router-dom` to stable v6, and `axios` to v1.x.
  2. Add Server-Sent Events (SSE) or WebSocket streaming for live benchmark progress and Terraform provisioning logs.
