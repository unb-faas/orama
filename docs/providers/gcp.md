# Google Cloud (GCP) Credentials Setup Guide

This guide explains step by step how to create a Google Cloud Service Account, enable the required APIs, and configure the JSON key file (`GCP_JSON_FILE`) and project ID (`GCP_PROJECT_ID`) required by Orama (`gcfcalc`, `gcf2firestore`, `gcf2gcstorage`, `gcfaligner`, `gcaligner`).

---

## 1. Required APIs

Before provisioning GCP use cases, enable the following APIs in your Google Cloud project:
- **Cloud Functions API** (`cloudfunctions.googleapis.com`)
- **Cloud Run Admin API** (`run.googleapis.com`) — required for Cloud Functions 2nd Gen
- **Cloud Build API** (`cloudbuild.googleapis.com`)
- **Artifact Registry API** (`artifactregistry.googleapis.com`)
- **Cloud Firestore API** (`firestore.googleapis.com`)
- **Cloud Resource Manager API** (`cloudresourcemanager.googleapis.com`)
- **Compute Engine API** (`compute.googleapis.com`) — only needed for IaaS use cases (`gcaligner`)

You can enable them via `gcloud`:

```bash
gcloud services enable \
  cloudfunctions.googleapis.com \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  cloudresourcemanager.googleapis.com \
  compute.googleapis.com \
  --project YOUR_PROJECT_ID
```

---

## 2. Step-by-Step: Creating a Service Account & JSON Key (GCP Console)

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and select your target project (or create a new one).
2. Note your **Project ID** from the project selector or Dashboard (this will be `GCP_PROJECT_ID`).
3. Go to **IAM & Admin** → **Service Accounts**.
4. Click **+ CREATE SERVICE ACCOUNT**.
5. Enter a name (e.g., `orama-terraform`) and click **Create and Continue**.
6. Under **Grant this service account access to project**, add the following roles:
   - **Cloud Functions Admin** (`roles/cloudfunctions.admin`)
   - **Cloud Run Admin** (`roles/run.admin`)
   - **Storage Admin** (`roles/storage.admin`)
   - **Cloud Datastore Owner** (`roles/datastore.owner`)
   - **Service Account User** (`roles/iam.serviceAccountUser`)
   - **Compute Admin** (`roles/compute.admin`) — if running `gcaligner` IaaS benchmarks
   - **Project IAM Admin** / **Security Admin** (`roles/resourcemanager.projectIamAdmin`) — if Terraform binds public invoker IAM policies (`allUsers`)
7. Click **Continue** → **Done**.
8. Click on the newly created Service Account, open the **Keys** tab, click **Add Key** → **Create new key**.
9. Choose **JSON** and click **Create**. Your browser will download the `.json` key file.

---

## 3. Configure Orama (`src/gcp.json` and `src/.env`)

1. Move/rename the downloaded JSON key file to `src/gcp.json`:

```bash
mv ~/Downloads/your-project-*.json src/gcp.json
```

> **Important:** `src/docker-compose.yaml` mounts `.${GCP_JSON_FILE}:${GCP_JSON_FILE}` into the `orchestrator` container. Keeping `GCP_JSON_FILE=/gcp.json` expects the file to exist at `src/gcp.json`.

2. In `src/.env`, set:

```env
GCP_JSON_FILE=/gcp.json
GCP_PROJECT_ID=your-gcp-project-id
```

3. Restart the orchestrator if it is already running:

```bash
cd src
docker compose up -d orchestrator
```
