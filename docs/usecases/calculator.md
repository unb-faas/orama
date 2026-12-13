# Calculator Use Cases

The **Calculator** use case provisions a single lightweight, stateless HTTP FaaS function that performs basic arithmetic operations (`addition`, `subtraction`, `multiplication`, `division`). It is designed to measure cold starts, invocation overhead, scaling behavior under high concurrency, and raw FaaS latency without external database or storage I/O.

---

## 1. API Contract & Function Flow

All five cloud implementations expose a single HTTP `GET` endpoint (`activation_url: "get"`):

1. Receive query string parameters: `a`, `b`, and `operation`.
2. Validate that `a`, `b`, and `operation` are present and that `operation` is one of `addition`, `subtraction`, `multiplication`, or `division` (returning HTTP `500` with `{ errors: [...] }` if invalid).
3. Parse `a` and `b` as floating-point numbers (`parseFloat`) and compute the result (for `division`, if `b === 0`, returns `0`).
4. Return HTTP `200` with CORS headers and a JSON payload:
   ```json
   {
     "operation": "multiplication",
     "a": "200",
     "b": "500",
     "result": 100000
   }
   ```

### Example Request
```bash
curl "<GET_URL>?a=200&b=500&operation=multiplication"
```

### Default Benchmark Parameters
Seeded benchmarks run **10 repetitions** with `warm_up: 1`, `timeout: 120`, and concurrences `[1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048]` using `{ "a": 200, "b": 500, "operation": "multiplication" }`.

---

## 2. Provider Implementations

| Use Case | Provider | Runtime | Blueprints | Handler |
| :--- | :--- | :--- | :--- | :--- |
| `lambdacalc` | AWS Lambda + API Gateway | `nodejs24.x` | [`src/use-cases/lambdacalc/blueprints/aws/`](../../src/use-cases/lambdacalc/blueprints/aws/) | [`index.js`](../../src/use-cases/lambdacalc/faas/aws/get/index.js) |
| `gcfcalc` | GCP Cloud Functions 2nd Gen (Cloud Run) | `nodejs24` | [`src/use-cases/gcfcalc/blueprints/gcp/`](../../src/use-cases/gcfcalc/blueprints/gcp/) | [`index.js`](../../src/use-cases/gcfcalc/faas/gcp/get/index.js) |
| `azfcalc` | Azure Functions Flex Consumption (`FC1`) | `node` (`22`) | [`src/use-cases/azfcalc/blueprints/azure/`](../../src/use-cases/azfcalc/blueprints/azure/) | [`func/index.js`](../../src/use-cases/azfcalc/faas/azure/get/Calc/index.js) |
| `afccalc` | Alibaba Function Compute v3 | `nodejs20` | [`src/use-cases/afccalc/blueprints/ali/`](../../src/use-cases/afccalc/blueprints/ali/) | [`index.js`](../../src/use-cases/afccalc/faas/ali/get/index.js) |
| `icecalc` | IBM Cloud Code Engine Functions | `nodejs-24` | [`src/use-cases/icecalc/blueprints/ibm/`](../../src/use-cases/icecalc/blueprints/ibm/) | [`index.js`](../../src/use-cases/icecalc/faas/ibm/get/index.js) |

### 2.1 AWS (`lambdacalc`)
- **Architecture:** API Gateway REST API (`aws_api_gateway_rest_api`) proxying to AWS Lambda (`aws_lambda_function`, handler `index.handler`). Deployment artifact (`get.zip`) is uploaded to an S3 bucket with `force_destroy = true`.
- **Seeded Regions (IDs `0`–`4`):** `us-east-1`, `us-west-1`, `eu-central-1`, `ap-northeast-1`, `ap-southeast-2`.

![lambdacalc](../../diagrams/usecases/lambda-calc.drawio.png)

### 2.2 Google Cloud (`gcfcalc`)
- **Architecture:** Cloud Functions 2nd Gen (`google_cloudfunctions2_function` backed by Cloud Run, entry point `get`, `available_memory = "${var.memory}Mi"`, `max_instance_count = min(var.max_instances, 100)`), made publicly callable via `google_cloud_run_service_iam_member` (`roles/run.invoker` for `allUsers`).
- **Seeded Regions (IDs `100`–`104`):** `us-east4`, `us-west2`, `europe-west1`, `asia-east2`, `australia-southeast1`.

![gcfcalc](../../diagrams/usecases/gcf-calc.drawio.png)

### 2.3 Microsoft Azure (`azfcalc`)
- **Architecture:** Azure Functions Flex Consumption (`azurerm_service_plan` with `sku_name = "FC1"` and `azurerm_function_app_flex_consumption`), Storage Account, Log Analytics Workspace + Workspace-based Application Insights, and zip deployment via OneDeploy (`/api/publish?RemoteBuild=true`) in `terraform_data.deploy-zip`. Exposed route: `/api/calc`.
- **Seeded Regions (IDs `200`–`204`):** `eastus`, `westus`, `francecentral`, `eastasia`, `australiasoutheast`.

![azfcalc](../../diagrams/usecases/azf-calc.drawio.png)

### 2.4 Alibaba Cloud (`afccalc`)
- **Architecture:** Function Compute v3 (`alicloud_fcv3_function`, `nodejs20`, proportional `cpu`, SLS logging enabled) with an anonymous HTTP trigger (`alicloud_fcv3_trigger`) and OSS bucket (`force_destroy = true`) storing `get.zip`. Handler uses the FC v3 event signature `(rawEvent) => { statusCode, headers, body }`.
- **Seeded Regions (IDs `300`–`304`):** `us-east-1`, `us-west-1`, `eu-central-1`, `cn-hongkong`, `ap-southeast-1` (Singapore).

![afccalc](../../diagrams/usecases/afc-calc.drawio.png)

### 2.5 IBM Cloud (`icecalc`)
- **Architecture:** IBM Code Engine Project and Function (`ibm_code_engine_function`, `nodejs-24`, inline JS code, `managed_domain_mappings = "local_public"`).
- **Seeded Regions (IDs `400`–`404`):** `us-east`, `us-south`, `eu-gb`, `jp-tok`, `au-syd`.

![icecalc](../../diagrams/usecases/icecalc.drawio.png)
