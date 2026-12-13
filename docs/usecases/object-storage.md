# API to Object Storage Use Cases

The **API to Object Storage** use cases provision three serverless endpoints (**GET**, **POST**, **DELETE**) that read, create, list, and remove JSON objects inside a cloud object storage bucket provisioned alongside the functions.

---

## 1. General Flow & Operations

- **POST (`post`):** Receives a JSON payload in the request body, generates a unique numeric ID (`process.hrtime()`), and writes `<id>.json` into the provisioned bucket.
- **GET (`get`):**
  - Without `?id=`: lists object keys/IDs stored in the bucket.
  - With `?id=<id>`: downloads and returns the JSON contents of the corresponding object.
- **DELETE (`delete`):** Receives `?id=<id>` and removes the corresponding `<id>.json` object from the bucket.

> **Cleanup Note:** Storage buckets in GCP, AWS, and Alibaba are configured with `force_destroy = true` so `terraform destroy` can remove non-empty buckets during unprovisioning.

---

## 2. Provider Implementations

| Use Case | Provider | Object Storage | Runtime | Blueprints |
| :--- | :--- | :--- | :--- | :--- |
| `lambda2s3` | AWS Lambda + API Gateway | Amazon S3 | `nodejs24.x` | [`src/use-cases/lambda2s3/blueprints/aws/`](../../src/use-cases/lambda2s3/blueprints/aws/) |
| `gcf2gcstorage` | GCP Cloud Functions 2nd Gen | Google Cloud Storage | `nodejs24` | [`src/use-cases/gcf2gcstorage/blueprints/gcp/`](../../src/use-cases/gcf2gcstorage/blueprints/gcp/) |
| `azf2blobstorage` | Azure Functions Flex Consumption | Azure Blob Storage | `node` (`22`) | [`src/use-cases/azf2blobstorage/blueprints/azure/`](../../src/use-cases/azf2blobstorage/blueprints/azure/) |
| `afc2oss` | Alibaba Function Compute v3 | Alibaba OSS | `nodejs20` | [`src/use-cases/afc2oss/blueprints/ali/`](../../src/use-cases/afc2oss/blueprints/ali/) |
| `ice2cos` | IBM Code Engine Functions | IBM Cloud Object Storage | `nodejs-24` | [`src/use-cases/ice2cos/blueprints/ibm/`](../../src/use-cases/ice2cos/blueprints/ibm/) |

### 2.1 AWS (`lambda2s3`)
- **Storage & SDK:** Amazon S3 bucket (`MAIN_BUCKET`) accessed using **AWS SDK v3** (`@aws-sdk/client-s3`: `PutObjectCommand`, `HeadObjectCommand`, `ListObjectsV2Command`, `GetObjectCommand`, `DeleteObjectCommand`).
- **Endpoints:**
  - `POST <POST_URL>`: Writes `<id>.json` to S3 and returns `{ "id": <id> }`.
  - `GET <GET_URL>`: Returns an array of numeric IDs; `GET <GET_URL>?id=<id>` returns the parsed JSON object.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes `<id>.json` (returns `404` if not found).
- **Seeded Regions (IDs `20`–`24`):** `us-east-1`, `us-west-1`, `eu-central-1`, `ap-northeast-1`, `ap-southeast-2`.

![lambda2s3](../../diagrams/usecases/lambda2s3.drawio.png)

### 2.2 Google Cloud (`gcf2gcstorage`)
- **Storage & SDK:** Google Cloud Storage bucket (`MAIN_BUCKET`) accessed via `@google-cloud/storage` with three Cloud Functions 2nd Gen endpoints (`get`, `set`, `del`).
- **Endpoints:**
  - `POST <POST_URL>`: Writes `<id>.json` to GCS and returns `{ "result": "File created with id <id>.json" }`.
  - `GET <GET_URL>`: Lists numeric IDs; `GET <GET_URL>?id=<id>` downloads and returns the JSON object.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes `<id>.json`.
- **Seeded Regions (IDs `120`–`124`):** `us-east4`, `us-west2`, `europe-west1`, `asia-east2`, `australia-southeast1`.

![gcf2gcstorage](../../diagrams/usecases/gcf2gstorage.drawio.png)

### 2.3 Microsoft Azure (`azf2blobstorage`)
- **Storage & SDK:** Azure Storage Account container `items` accessed via `@azure/storage-blob` (`BlobServiceClient`) using `AZURE_STORAGE_CONNECTION_STRING` from a Flex Consumption Function App (`/api/func`).
- **Endpoints:**
  - `POST <POST_URL>`: Uploads `<id>.json` and returns `{ "result": "Created new item: <id>" }`.
  - `GET <GET_URL>`: Downloads and returns all JSON items in the `items` container.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes `<id>.json`.
- **Seeded Regions (IDs `220`–`224`):** `eastus`, `westus`, `francecentral`, `eastasia`, `australiasoutheast`.

![azf2blobstorage](../../diagrams/usecases/azf2blobstorage.drawio.png)

### 2.4 Alibaba Cloud (`afc2oss`)
- **Storage & SDK:** Alibaba OSS bucket (`MAIN_BUCKET`) accessed via `ali-oss` (`oss-<region>-internal`) from three FC v3 functions (`nodejs20`).
- **Endpoints:**
  - `POST <POST_URL>`: Uploads `<id>.json` and returns `{ "result": "File created with id <id>.json" }`.
  - `GET <GET_URL>`: Lists object names; `GET <GET_URL>?id=<id>` accepts either `<id>` or `<id>.json` and returns the file content.
  - `DELETE <DELETE_URL>?id=<id>`: Accepts either `<id>` or `<id>.json` and removes the object.
- **Seeded Regions (IDs `320`–`324`):** `us-east-1`, `us-west-1`, `eu-central-1`, `cn-hongkong`, `ap-southeast-1` (Singapore).

![afc2oss](../../diagrams/usecases/afc2oss.drawio.png)

### 2.5 IBM Cloud (`ice2cos`)
- **Storage & SDK:** IBM Cloud Object Storage (`ibm_cos_bucket`) accessed via `fetch` against the COS S3-compatible REST API using cached IAM Bearer tokens (`ibm_resource_key` with `Writer` role).
- **Endpoints:**
  - `POST <POST_URL>`: Writes `<id>.json` and returns `{ id, key, result }`.
  - `GET <GET_URL>`: Without `id`, lists keys (`{ count, items }`); with `?id=<id>` (with or without `.json`), fetches the object.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes `<id>.json`.
- **Seeded Regions (IDs `420`–`424`):** `us-east`, `us-south`, `eu-gb`, `jp-tok`, `au-syd`.

![ice2cos](../../diagrams/usecases/iceCOS.drawio.png)
