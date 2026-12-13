# API to DBaaS Use Cases

The **API to DBaaS** use cases provision three serverless CRUD operations (**GET**, **POST**, **DELETE**) backed by each cloud provider's managed NoSQL database. They evaluate FaaS-to-database integration latency, connection/client initialization overhead, and throughput under concurrency.

---

## 1. General Flow & Operations

- **POST (`post`):** Receives a JSON payload in the request body, generates a unique ID (or lets the database assign one), and inserts a record into the provisioned NoSQL table/collection.
- **GET (`get`):** Queries/scans items from the database (with provider-specific pagination or optional `?id=` single-item lookup).
- **DELETE (`delete`):** Removes a record by its identifier.

> **Important:** Because each cloud NoSQL database has its own key model, payload expectations differ slightly by provider. Check the provider sections below when testing endpoints manually.

---

## 2. Provider Implementations

| Use Case | Provider | Database | Runtime | Blueprints |
| :--- | :--- | :--- | :--- | :--- |
| `lambda2dynamodb` | AWS Lambda + API Gateway | DynamoDB | `nodejs24.x` | [`src/use-cases/lambda2dynamodb/blueprints/aws/`](../../src/use-cases/lambda2dynamodb/blueprints/aws/) |
| `gcf2firestore` | GCP Cloud Functions 2nd Gen | Cloud Datastore / Firestore | `nodejs24` | [`src/use-cases/gcf2firestore/blueprints/gcp/`](../../src/use-cases/gcf2firestore/blueprints/gcp/) |
| `azf2cosmosdb` | Azure Functions Flex Consumption | Azure Cosmos DB (NoSQL) | `node` (`22`) | [`src/use-cases/azf2cosmosdb/blueprints/azure/`](../../src/use-cases/azf2cosmosdb/blueprints/azure/) |
| `afc2tablestore` | Alibaba Function Compute v3 | Alibaba TableStore (OTS) | `nodejs20` | [`src/use-cases/afc2tablestore/blueprints/ali/`](../../src/use-cases/afc2tablestore/blueprints/ali/) |
| `ice2cloudant` | IBM Code Engine Functions | IBM Cloudant | `nodejs-24` | [`src/use-cases/ice2cloudant/blueprints/ibm/`](../../src/use-cases/ice2cloudant/blueprints/ibm/) |

### 2.1 AWS (`lambda2dynamodb`)
- **Database:** DynamoDB table (`aws_dynamodb_table`) with partition key `id` (`N`), provisioned alongside 3 Lambda functions (`@aws-sdk/client-dynamodb` + `@aws-sdk/lib-dynamodb`).
- **Endpoints:**
  - `POST <POST_URL>`: Expects a JSON object in the body (auto-generates numeric `id` from `process.hrtime()`).
  - `GET <GET_URL>?segment=0&totalSegment=1`: Performs a parallel `ScanCommand` using `segment` and `totalSegment` query parameters.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes the item with numeric `id`.
- **Seeded Regions (IDs `10`–`14`):** `us-east-1`, `us-west-1`, `eu-central-1`, `ap-northeast-1`, `ap-southeast-2`.

![lambda2dynamodb](../../diagrams/usecases/lambda2dynamodb.drawio.png)

### 2.2 Google Cloud (`gcf2firestore`)
- **Database:** Google Cloud Datastore (`@google-cloud/datastore`), using `TABLE_NAME` environment variable as the Datastore `kind`.
- **Endpoints:**
  - `POST <POST_URL>` (`Content-Type: application/json`): Expects **`{"value": { ... }}`** in the JSON body (`key` and `kind` are assigned automatically). Returns `Entity <kind>/<key> saved.`.
  - `GET <GET_URL>?limit=10&offset=0`: Lists entities of `kind = TABLE_NAME`.
  - `DELETE <DELETE_URL>` (`Content-Type: application/json`): Expects **`{"kind": "<TABLE_NAME>", "key": <id>}`** in the JSON body (not query string).
- **Seeded Regions (IDs `110`–`114`):** `us-east4`, `us-west2`, `europe-west1`, `asia-east2`, `australia-southeast1`.

![gcf2firestore](../../diagrams/usecases/gcf2firestore.drawio.png)

### 2.3 Microsoft Azure (`azf2cosmosdb`)
- **Database:** Azure Cosmos DB account, SQL database, and container (`azurerm_cosmosdb_account`, `azurerm_cosmosdb_sql_database`, `azurerm_cosmosdb_sql_container`) with a single Flex Consumption Function App (`/api/func`) routing by HTTP verb.
- **Endpoints:**
  - `POST <POST_URL>`: Inserts `req.body` JSON into the Cosmos DB container.
  - `GET <GET_URL>`: Runs `SELECT * from c` and returns all items.
  - `DELETE <DELETE_URL>?id=<id>`: Deletes the item by `id` query parameter.
- **Seeded Regions (IDs `210`–`214`):** `eastus`, `westus`, `francecentral`, `eastasia`, `australiasoutheast`.

![azf2cosmosdb](../../diagrams/usecases/azf2cosmosdb.drawio.png)

### 2.4 Alibaba Cloud (`afc2tablestore`)
- **Database:** Alibaba TableStore instance + table (`alicloud_ots_instance`, `alicloud_ots_table`, primary key `pk` integer) attached to a provisioned VPC/VSwitch (`alicloud_vpc`, `alicloud_vswitch`, `alicloud_ots_instance_attachment`), plus three FC v3 functions (`nodejs20`).
- **Endpoints:**
  - `POST <POST_URL>`: Expects a JSON body; saves it under a generated `pk` and returns `Entity <id> saved.`.
  - `GET <GET_URL>`: Supports `?id=<id>` (single-row lookup via `datastore.getRow`) or `?startPK=0&limit=10` (range scan via `datastore.getRange`).
  - `DELETE <DELETE_URL>?id=<id>`: Deletes the row with primary key `pk = id`.
- **Permissions & Destroy Note:** Requires `AliyunOTSFullAccess` and `AliyunVPCFullAccess` (plus FC, OSS, and Log). Unprovisioning TableStore instances in Alibaba Cloud can take 5–15 minutes due to VPC detachment.
- **Seeded Regions (IDs `310`–`314`):** `us-east-1`, `us-west-1`, `eu-central-1`, `cn-hongkong`, `ap-southeast-1` (Singapore).

![afc2tablestore](../../diagrams/usecases/afc2tablestore.jpg)

### 2.5 IBM Cloud (`ice2cloudant`)
- **Database:** IBM Cloudant Lite instance (`ibm_cloudant`), database `orama-db` (`ibm_cloudant_database`), and IAM credentials (`ibm_resource_key`), accessed via Cloudant HTTP API with cached IAM Bearer tokens.
- **Endpoints:**
  - `POST <POST_URL>`: Inserts a JSON document (supports `{ value: ... }` or direct JSON body). Returns `{ id, rev, ok }`.
  - `GET <GET_URL>`: Without `id`, lists all documents via `/_all_docs?include_docs=true` (`{ count, items }`). With `?id=<id>`, retrieves the single document (`/{db}/{id}`).
  - `DELETE <DELETE_URL>?id=<id>`: Fetches current `_rev` and deletes the document.
- **Seeded Regions (IDs `410`–`414`):** `us-east`, `us-south`, `eu-gb`, `jp-tok`, `au-syd`.

![ice2cloudant](../../diagrams/usecases/iceCloudant.drawio.png)
