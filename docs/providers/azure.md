# Microsoft Azure Credentials Setup Guide

This guide explains step by step how to create a Microsoft Entra ID (Azure AD) Service Principal and obtain the four credentials required by Orama (`AZURE_SUBSCRIPTION_ID`, `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`) for Azure use cases (`azfcalc`, `azf2cosmosdb`, `azf2blobstorage`, `azfaligner`, `azurealigner`).

---

## 1. Required Resource Providers

Ensure the following Azure Resource Providers are registered on your subscription (especially `Microsoft.App` and `Microsoft.Web` for Azure Functions Flex Consumption `FC1`):

```bash
az provider register --namespace Microsoft.Web
az provider register --namespace Microsoft.Storage
az provider register --namespace Microsoft.DocumentDB
az provider register --namespace Microsoft.OperationalInsights
az provider register --namespace Microsoft.Insights
az provider register --namespace Microsoft.Compute
```

---

## 2. Option A — Create Service Principal via Azure CLI (Fastest)

1. Sign in with Azure CLI:

```bash
az login
```

2. List your subscriptions and copy the target `id` (`AZURE_SUBSCRIPTION_ID`):

```bash
az account list --output table
az account set --subscription "<YOUR_SUBSCRIPTION_ID>"
```

3. Create a Service Principal with `Contributor` role on the subscription:

```bash
az ad sp create-for-rbac \
  --name "orama-terraform" \
  --role Contributor \
  --scopes "/subscriptions/<YOUR_SUBSCRIPTION_ID>"
```

4. Map the JSON output to `src/.env`:
   - `appId` → `AZURE_CLIENT_ID`
   - `password` → `AZURE_CLIENT_SECRET`
   - `tenant` → `AZURE_TENANT_ID`
   - `<YOUR_SUBSCRIPTION_ID>` → `AZURE_SUBSCRIPTION_ID`

---

## 3. Option B — Create Service Principal via Azure Portal

1. Open the [Azure Portal](https://portal.azure.com/).
2. Search for **Subscriptions**, select your subscription, and copy the **Subscription ID** (`AZURE_SUBSCRIPTION_ID`).
3. Search for **Microsoft Entra ID** → **App registrations** → **+ New registration**.
   - Name: `orama-terraform`
   - Supported account types: **Accounts in this organizational directory only**
   - Click **Register**.
4. On the app **Overview** page, copy:
   - **Application (client) ID** (`AZURE_CLIENT_ID`)
   - **Directory (tenant) ID** (`AZURE_TENANT_ID`)
5. Go to **Certificates & secrets** → **+ New client secret**, add a description and expiry, click **Add**, and copy the **Value** immediately (`AZURE_CLIENT_SECRET`).
6. Go back to **Subscriptions** → your subscription → **Access control (IAM)** → **+ Add** → **Add role assignment**:
   - Role: **Contributor**
   - Assign access to: **User, group, or service principal**
   - Select `orama-terraform` → **Review + assign**.

---

## 4. Configure Orama (`src/.env`)

Open `src/.env` and set:

```env
AZURE_SUBSCRIPTION_ID=00000000-0000-0000-0000-000000000000
AZURE_TENANT_ID=00000000-0000-0000-0000-000000000000
AZURE_CLIENT_ID=00000000-0000-0000-0000-000000000000
AZURE_CLIENT_SECRET=your-client-secret-value
```

Restart the orchestrator if it is already running:

```bash
cd src
docker compose up -d orchestrator
```
