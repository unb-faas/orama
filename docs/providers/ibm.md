# IBM Cloud Credentials Setup Guide

This guide explains step by step how to obtain an IBM Cloud IAM API Key (`IBMCLOUD_API_KEY`) and configure the permissions required by Orama (`icecalc`, `ice2cos`, `ice2cloudant`, `icealigner`).

---

## 1. Required Account & IAM Permissions

Your IBM Cloud account/user must have permission to create and manage:
- **Resource Groups** (`ibm_resource_group` — **Administrator** or **Editor** on Account Management / Resource Group service)
- **IBM Cloud Code Engine** (`ibm_code_engine_project`, `ibm_code_engine_function`)
- **IBM Cloud Object Storage (COS)** (`ibm_resource_instance`, `ibm_cos_bucket`, `ibm_resource_key`)
- **IBM Cloudant** (`ibm_cloudant`, `ibm_cloudant_database`, `ibm_resource_key`)

> **Important:** Make sure `IBMCLOUD_API_KEY` is a valid **IAM API key** (not a classic infrastructure key or an empty/truncated string). An invalid format causes Terraform to fail with `"token contains an invalid number of segments"`.

---

## 2. Option A — Create an API Key via IBM Cloud Console

1. Sign in to the [IBM Cloud Console](https://cloud.ibm.com/).
2. In the top navigation bar, go to **Manage** → **Access (IAM)**.
3. In the left menu, click **API keys**.
4. Click **Create +**.
5. Enter a name (e.g., `orama-terraform`) and optional description, then click **Create**.
6. Click **Copy** or **Download** to save the API key (`IBMCLOUD_API_KEY`) immediately—it cannot be viewed again after closing the dialog.

---

## 3. Option B — Create an API Key via IBM Cloud CLI

1. Install and log in with `ibmcloud`:

```bash
ibmcloud login
```

2. Create an API key and save it to a file:

```bash
ibmcloud iam api-key-create orama-key -d "Orama Terraform key" --file ~/orama-ibm-key.json
```

3. Copy the `apikey` value from `~/orama-ibm-key.json`.

---

## 4. Configure Orama (`src/.env`)

Open `src/.env` and set:

```env
IBMCLOUD_API_KEY=your-ibmcloud-iam-api-key
```

Restart the orchestrator if it is already running:

```bash
cd src
docker compose up -d orchestrator
```
