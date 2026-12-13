# Alibaba Cloud Credentials Setup Guide

This guide explains step by step how to create a RAM user, attach the required permissions, and obtain the AccessKey pair (`ALICLOUD_ACCESS_KEY` and `ALICLOUD_SECRET_KEY`) for Alibaba Cloud use cases (`afccalc`, `afc2oss`, `afc2tablestore`, `afcaligner`).

---

## 1. Required RAM Permissions

Attach the following system policies to the RAM user:
- **`AliyunFCFullAccess`** — Function Compute v3 (`alicloud_fcv3_function`, `alicloud_fcv3_trigger`)
- **`AliyunOSSFullAccess`** — Object Storage Service (`alicloud_oss_bucket`, `alicloud_oss_bucket_object`)
- **`AliyunLogFullAccess`** — Simple Log Service (`alicloud_log_project`, `alicloud_log_store`) for Function Compute v3 logging
- **`AliyunOTSFullAccess`** — TableStore (`alicloud_ots_instance`, `alicloud_ots_table`) for `afc2tablestore`
- **`AliyunVPCFullAccess`** — VPC & VSwitch (`alicloud_vpc`, `alicloud_vswitch`, `alicloud_ots_instance_attachment`) for `afc2tablestore`

> **Security Note:** **`AliyunRAMFullAccess` is NOT required.** Orama's Alibaba Cloud FaaS blueprints do not create RAM roles (`alicloud_ram_role`), so you do not need to grant high-risk `ram:CreateRole` permissions.

---

## 2. Step-by-Step: Creating the RAM User & AccessKey (Alibaba Cloud Console)

1. Sign in to the [Alibaba Cloud Console](https://home.console.aliyun.com/).
2. Open **RAM** (Resource Access Management).
3. In the left menu, go to **Identities** → **Users** and click **Create User**.
4. Fill in:
   - **Logon Name**: e.g. `orama-terraform`
   - **Display Name**: e.g. `Orama Terraform`
   - **Access Mode**: check **OpenAPI Access** (this generates an AccessKey pair)
5. Click **OK** and complete any MFA verification if prompted.
6. **Copy and save immediately** (or download the CSV):
   - **AccessKey ID** (`ALICLOUD_ACCESS_KEY`)
   - **AccessKey Secret** (`ALICLOUD_SECRET_KEY`)
7. Back in **Identities** → **Users**, click **Add Permissions** on the `orama-terraform` row.
8. Under **System Policy**, search for and select:
   - `AliyunFCFullAccess`
   - `AliyunOSSFullAccess`
   - `AliyunLogFullAccess`
   - `AliyunOTSFullAccess`
   - `AliyunVPCFullAccess`
9. Click **Grant permissions** → **Complete**.

> **Service Activation:** Make sure **Function Compute (FC)**, **Object Storage Service (OSS)**, **Simple Log Service (SLS)**, and **Tablestore (OTS)** are activated in your Alibaba Cloud account before provisioning.

---

## 3. Configure Orama (`src/.env`)

Open `src/.env` and set:

```env
ALICLOUD_ACCESS_KEY=LTAI...
ALICLOUD_SECRET_KEY=your-alicloud-accesskey-secret
```

Restart the orchestrator if it is already running:

```bash
cd src
docker compose up -d orchestrator
```
