![logo](diagrams/logo.png)


## Description

Orama framework is a support tool for evaluating Function-as-a-Service (FaaS) environments. It assists in the tasks of **provisioning** and **deprovisioning** use-case environments, configuring and **running benchmarks**, and **analyzing** the results through **factorial design** and t-tests. It enables controlled, reproducible, and scalable performance evaluation of functions deployed across different cloud providers.

Its architecture is composed of distinct modules that handle various stages of the experimental workflow, including function deployment, execution orchestration, metric collection, statistical analysis, and automated report generation. Orama supports major FaaS platforms such as AWS Lambda, Google Cloud Functions (GCF), Azure Functions (AZF), Alibaba Function Compute (AFC), and IBM Code Engine (ICE). It offers configurable parameters such as memory allocation, invocation rate, concurrency level, geographic region, and function input data.

The results from several benchmarks conducted using major FaaS providers were used to train a machine learning model capable of estimating the execution time of a Node.js-based FaaS function across different providers, under configurable concurrency levels. This prediction also enables cost estimation for each execution, based on the pricing configuration of each provider, which is also integrated into the framework alongside the runtime predictor.

This project is the result of **Leonardo Rebouças de Carvalho**'s PhD, under the supervision of **Aleteia Araujo**, at the University of Brasília.

## Architecture

The Orama framework is composed by the following components running in Docker:
 - Gateway: an Nginx reverse proxy that exposes the Frontend and all service APIs under a single unified entrypoint (`FRONTEND_PORT`, default `3000`) with HTTP Basic Authentication validated against `AUTH_USERS` (direct backend API ports are disabled);
 - Frontend: a Node.js + React (Vite, Material-UI v5, ApexCharts) web application with `AUTH_USERS` authentication, interactive execution/comparison analytics (Mean, Median, Percentiles, One-Way ANOVA, Failures, Warmup), $2^k$ factorial design analysis, and ML code/cost prediction (see [`docs/features.md`](docs/features.md) for details);
 - Backend: a Node.js + Express + Swagger application that receives and process requests from other services;
 - Database: a Postgres standalone instance;
 - Orchestrator: a Node.js + Express + Swagger + Terraform application that process provisioning and deprovisiong requests;
 - Benchmarker: a Node.js + Express + Swagger + JMeter application that process benchmark requests and can be installed in the same host where the other services are installed or be installed isolated in remove machines;
 - Kafka: a Apache Kafka messages manager that distributes the benchmarks jobs to remote workers, such as Benchmarkers;
 - Halsteader: a complexity metrics extractor that uses halstead;
 - Predictor: a machine learning predictor pré-trained, encapsulated in a Flask (python) API.

![arch](diagrams/arch.png)

### Workflow

The main workflow of the framework is shown in the follow diagram.

![workflow](diagrams/workflow.png)


## Requisites

- Docker
- Docker Compose

### Providers Requirements

To use this framework it is necessary to have accounts in the providers that you want to provision use cases. In addition, it is necessary to ensure that the user has the following permissions:

  - AWS
    - **Permisions:**  
      -  AmazonS3OutpostsFullAccess
      -  AmazonS3ObjectLambdaExecutionRolePolicy
      -  AmazonS3FullAccess
      -  AmazonAPIGatewayInvokeFullAccess
      -  AmazonDynamoDBFullAccess
      -  AdministratorAccess
      -  AmazonAPIGatewayAdministrator
      -  AWSLambdaBasicExecutionRole
      -  AmazonS3OutpostsFullAccess  
    - **Credentials:**
      - Obtain the ACCESS_KEY_ID and SECRET_ACCESS_KEY

  - GCP
    - **Permisions** 
      - Cloud Datastore Owner
      - Cloud Functions Admin
      - Cloud Storage for Firebase Admin
      - Compute Admin
      - Role Administrator
      - Security Admin
      - Service Account User
      - Storage Admin 
     
    - **Activate APIs**
      - Cloud Build (https://console.developers.google.com/apis/api/cloudbuild.googleapis.com/overview?project=`YOUPROJECTNUMBER`)
      - Cloud Functions (https://console.developers.google.com/apis/api/cloudfunctions.googleapis.com/overview?project=`YOUPROJECTNUMBER`)
      - Cloud Firestore (https://console.developers.google.com/apis/api/cloudresourcemanager.googleapis.com/overview?project=`YOUPROJECTNUMBER`)
    
    - **Credentials:**
      - Create a service account and get the .json file with the credentials keys

  - Azure
    
    - **Credentials:**
      - Obtain SUBSCRIPTION_ID, TENANT_ID, CLIENT_ID and CLIENT_SECRET keys

  - Alibaba
    - **Permisions:**  
      - AliyunRAMFullAccess, AliyunLogFullAccess, AliyunFCFullAccess, AliyunOSSFullAccess, AliyunVPCFullAccess, AliyunOTSFullAccess
    - **Credentials:**
      - Obtain the ALICLOUD_ACCESS_KEY and ALICLOUD_SECRET_KEY

  - IBM Cloud
    - **Permissions:**
      - Access to IBM Cloud Code Engine
      - Access to IBM Cloudant
      - Access to IBM Cloud Object Storage
      - IAM permissions to create and manage the required resources
    - **Credentials:**
      - Obtain the IBM Cloud API key


## How to use

- Clone this project
- Enter `src` folder
- Create a `.env` file and fill with (check `.env-example` file):

  - (required) COMPOSE_PROJECT_NAME=dev
  - (required) WORKER_NAME=`[a name for your worker, for example: default]`
  - (required) ENVIRONMENT=`[your environment name, for example: dev]`
  - (required) FRONTEND_PORT=3000 (HTTP entrypoint when `ENABLE_SSL=false`; redirects to HTTPS when `ENABLE_SSL=true`)
  - (optional) ACME_PORT=80 (used by Let's Encrypt HTTP-01 challenge and automatic renewals when `ENABLE_SSL=true`)
  - (optional) HTTPS_PORT=443 (HTTPS entrypoint when `ENABLE_SSL=true`)
  - (required) BACKEND_PORT=3001
  - (required) BENCHMARKER_PORT=3100
  - (required) ORCHESTRATOR_PORT=3200
  - (required) HALSTEADER_PORT=5001
  - (required) PREDICTOR_PORT=5002
  - (required) DATABASE_PORT=5432
  - (required) KAFKA_BROKER_PORT=9092
  - (required) KAFKA_CONTROLLER_PORT=9093
  - (required) KAFKA_EXTERNAL_PORT=9094
  - (optional) TERRAFORM_VERSION=1.3.7
  - (optional) AUTH_USERS=`[comma-separated user:pass pairs, e.g. admin:orama,user2:secret]`
  - (optional) ENABLE_SSL=`false` (set to `true` to enable automatic Let's Encrypt HTTPS and auto-renewal)
  - (conditional) DOMAIN=`[required when ENABLE_SSL=true, external domain/URL pointing to this server]`
  - (optional) SSL_EMAIL=`[email for Let's Encrypt notifications]`
  - (optional) EXTERNAL_KAFKA_HOST=`[public/LAN IP or DNS, required only for remote benchmarker-worker instances]`
  - (required) POSTGRES_DB=`[database]`
  - (required) POSTGRES_USER=`[database user]`
  - (required) POSTGRES_PASSWORD=`[database password]`
  - (optional) AWS_ACCESS_KEY_ID=`[your AWS access key id]`
  - (optional) AWS_SECRET_ACCESS_KEY=`[your AWS access key]`
  - (optional) GCP_JSON_FILE=`[path to your GCP access json file]`
  - (optional) GCP_PROJECT_ID=`[your GCP project_id]`
  - (optional) AZURE_SUBSCRIPTION_ID=`[your Azure subscription_id]`
  - (optional) AZURE_TENANT_ID=`[your Azure tenant_id]`
  - (optional) AZURE_CLIENT_ID=`[your Azure client_id]`
  - (optional) AZURE_CLIENT_SECRET=`[your Azure client_secret]`
  - (optional) ALICLOUD_ACCESS_KEY=`[your Alibaba AccessKeyId]`
  - (optional) ALICLOUD_SECRET_KEY=`[your Alibaba AccessKeySecret]`
  - (optional) IBMCLOUD_API_KEY=`[your IBM Cloud API key]`
- Execute: `docker compose up -d`
- Execute: `docker compose exec backend knex seed:run`
- Open your Browser and type: `http://localhost:3000` (or `https://<DOMAIN>` when `ENABLE_SSL=true`; if `HTTPS_PORT` is customized, use `https://<DOMAIN>:<HTTPS_PORT>`)

## How to configure a remote benchmark worker

- On the main Orama host, set `EXTERNAL_KAFKA_HOST` in `src/.env` to the host's reachable IP or DNS name and restart Kafka (`docker compose up -d kafka`).
- On the remote worker machine, clone this project
- Enter `src` folder
- Create a `.env` file and fill with (check `.env.worker.example` file):
  - (required) ENVIRONMENT=`[your environment name, for example: dev]`
  - (required) BACKEND_URL=http://`[USER]`:`[PASS]`@`[IP ADDRESS]`:3000/backend/api/v1
  - (required) KAFKA_URL=`[IP ADDRESS]`:9094
  - (required) WORKER_NAME=`[a name for your worker, for example: default]`
- Execute: `docker compose -f docker-compose-worker.yaml up -d`

* The worker should appears in the workers list in the Orama interface.

## APIs

All APIs are exposed exclusively through the Nginx gateway (default `http://localhost:3000`) and protected by HTTP Basic Authentication using the credentials configured in `AUTH_USERS` (`src/.env`):

 - **Backend API**: http://localhost:3000/backend/api/v1 (Swagger: http://localhost:3000/backend/api-doc)
 - **Orchestrator API**: http://localhost:3000/orchestrator/ (Swagger: http://localhost:3000/orchestrator/api-doc)
 - **Benchmarker API**: http://localhost:3000/benchmarker/ (Swagger: http://localhost:3000/benchmarker/api-doc)
 - **Halsteader API**: http://localhost:3000/halsteader/
 - **Predictor API**: http://localhost:3000/predictor/
 - **Predictor**: http://localhost:5002
 
## Use cases

### 1. Calculators

In this use case one function is provisioned that receives parameters: `a` ,`b` and `operation` and return the result.

#### 1.1 Lambda calculator
![lambdacalc](diagrams/usecases/lambda-calc.drawio.png)

#### 1.2 Google Cloud Function calculator
![lambdagcfcalc](diagrams/usecases/gcf-calc.drawio.png)

#### 1.3 Microsoft Azure Function calculator
![lambdagcfcalc](diagrams/usecases/azf-calc.drawio.png)

#### 1.4 Alibaba Function Cloud calculator
![lambdagcfcalc](diagrams/usecases/afc-calc.drawio.png)

#### 1.5 IBM Code Engine calculator
![icecalc](diagrams/usecases/icecalc.drawio.png)

### 2. API for Database

In this use case 3 functions are provisioned to interact with a noSQL table that is also provisioned together.

 - **POST Function:** 
   - Performs the inclusion of a JSON sent in the body.

 - **GET function:** 
   - Returns all items in the table.

 - **DELETE function:** 
   - Receives the `id` parameter and removes the respective item in the table.

#### 2.1 Lambda as API to DynamoDB
![lambda2dynamodb](diagrams/usecases/lambda2dynamodb.drawio.png)

DynamoDB Accepts `segment` and `totalSegments` parameters to move the segment pointer in the DynamoDB table.

#### 2.2 GCF as API to Firestore
![gcf2firestore](diagrams/usecases/gcf2firestore.drawio.png)

#### 2.3 AZF as API to CosmosDB
![azf2cosmosdb](diagrams/usecases/azf2cosmosdb.drawio.png)

#### 2.4 AFC as API to TableStore (under construction)

#### 2.5 IBM Code Engine as API to Cloudant
![icecloudant](diagrams/usecases/iceCloudant.drawio.png)

### 3. API for Object Storage

In this use case 3 functions are provisioned to interact with files inside a object storage bucket that is also provisioned together.

 - **POST Function:** 
   - Performs the creation of a JSON file inside the bucket whose content is the body sent. Creates aleatory Ids for each create file.

 - **GET function:** 
   - Returns a list Ids for each file present in the bucket. If parameter `id` is passed, them the content of respective file is returned.

 - **DELETE function:** 
   - Receives the `id` parameter and removes the respective file in the bucket.

#### 3.1 Lambda as API to S3

![lambda2s3](diagrams/usecases/lambda2s3.drawio.png)

#### 3.2 GCF as API to Google Cloud Storage
![gcf2gstorage](diagrams/usecases/gcf2gstorage.drawio.png)

#### 3.3 AZF as API to Azure Blob Storage
![azf2blobstorage](diagrams/usecases/azf2blobstorage.drawio.png)

#### 3.4 AFC as API to Alibaba Object Storage Service
![afc2oss](diagrams/usecases/afc2oss.drawio.png)

#### 3.5 IBM Code Engine as API to IBM Cloud Object Storage
![ice2cos](diagrams/usecases/iceCOS.drawio.png)

### 4. Genetic Sequence Aligner

This use case is distributed in many others use cases. It can be deployed on IaaS and FaaS services of AWS EC2 and Lambda, Azure VM and Function, and GCP Cloud Compute and Function. This use case is compose by an application to align two genetic sequences using Hirshberg Algorithm. It is written in Python. There are many flavors of VMs and FaaS configurations as follow:

- AWS:
  - t3a.xlarge (x86)
  - c5a.2xlarge (x86)
  - c5a.4xlarge (x86)
  - c5a.8xlarge (x86)
  - t4g.xlarge (arm)
  - c6g.2xlarge (arm)
  - c6g.4xlarge (arm)
  - c6g.8xlarge (arm)
  - lambda-1.0GB
  - lambda-1.5GB
  - lambda-2.0GB
  - lambda-2.5GB
  - lambda-3.0GB
- Azure\*:
  - standard-d4s-v3 (x86)
  - standard-d8s-v3 (x86)
  - standard-d16s-v4 (x86)
  - standard-d32s-v4 (x86)
  - function
  
  \* For Azure is necessary to create a storage account, get the respective connection string and fill the parameter storageConnection in the benchmarks parameters.
  
- GCP:
  - e2-standard-4  (x86)
  - e2-highcpu-8  (x86)
  - e2-highcpu-16 (x86)
  - e2-highcpu-32 (x86)
  - gcf-0.5GB
  - gcf-1.0GB
  - gcf-2.0GB
  - gcf-4.0GB
- IBM\*\*:
  - ice-1vcpu-4GB (Code Engine Function)

  \*\* The IBM flavor (`icealigner`) runs on IBM Code Engine Functions (not Lambda) and is written in Node.js, since `nodejs-24` is the only managed function runtime available. It currently runs with a reduced volume (same sequences, 3 repetitions, concurrences 1/5/10). See [src/use-cases/icealigner/README.md](src/use-cases/icealigner/README.md).

## Predictor

The construction of the runtime predictor for FaaS functions within the Orama Framework started with the definition and normalization of a set of cross-platform use cases. These use cases were implemented in a standardized manner across multiple cloud providers (AWS, Google Cloud, Microsoft Azure, and Alibaba Cloud) to enable fair comparison and reduce inconsistencies caused by provider-specific APIs or naming conventions. The use cases include simple computation functions (e.g., calculator), APIs for object storage, and APIs for database operations.

To characterize each function implementation, static code complexity metrics were extracted using Halstead's methodology. This extraction was automated by Halsteader, a component integrated into Orama. Metrics such as length, vocabulary, difficulty, volume, and estimated effort were collected to represent the structural complexity of each function.

However, static code metrics alone are not sufficient to capture dynamic behavior introduced by infrastructure aspects such as cold starts, autoscaling mechanisms, or region-specific latency. To address this, Orama reused empirical benchmarking data collected from controlled experiments executed across supported cloud platforms. These experiments varied concurrency levels, payload sizes, and regional deployments, allowing for a rich dataset that reflects realistic performance variations.

The dataset generation process involved multiple steps: orchestrating benchmark executions, aggregating contextual metadata and execution times, injecting Halstead metrics, and harmonizing all attributes into a unified dataset. The final dataset was used to train machine learning models capable of predicting function execution time under different configurations and providers.

![datasetgeneration](diagrams/dataset-composition.png)

The Machine Learning pipeline used for building the predictor consists of several stages: data preprocessing, model selection, hyperparameter optimization, training, evaluation, and model selection. Preprocessing includes tasks such as handling outliers, imputing missing values, encoding categorical variables, and scaling numerical attributes. Multiple model families were tested, including dense neural networks, LSTMs, and bidirectional LSTMs. A multi-objective optimization process guided model selection, balancing accuracy and cross-provider generalization. Once a candidate model meets the predefined performance criteria, it is frozen and versioned for integration into the framework.

![trainingprocess](diagrams/training-process.png)

The predictor, along with the provider-specific cost configurations, is embedded in Orama to enable not only runtime estimation but also cost prediction for a given function and deployment scenario. This feature supports informed decision-making and provider comparison for developers working with serverless architectures.

## Predictor Infrastructure

The Predictor operates inside a container, just like the other components of the framework. In addition to the source code directory (`src`), there are two key directories:

- **`dataset/`** – Contains all scripts required to process and generate the dataset used for training and evaluation.
- **`model/`** – Contains the script `main.py`, which orchestrates the training process. This script leverages additional helper modules to preprocess data, build the model, train it, and evaluate the results.

## Model Training Modules

- **`division`** – Splits the dataset into 80% for training and 20% for evaluation.
- **`evaluation`** – Generates visualizations after model training to assess performance.
- **`modeling`** – Builds the model for both optimization and main training.
- **`optimization`** – Uses Hyperopt to train intermediate scenarios with different hyperparameter values.
- **`preprocessing`** – Processes the dataset, including cleaning, outlier handling, and skip smoothing.
- **`train`** – Executes the main training process.

Each of these modules produces output files for every training run, stored in the `results` directory. When the results are satisfactory, these files are moved to the `best_results` directory and can be committed to the repository.

---

#### Running the Training Process

To execute a training run, follow the steps below **after the framework is already up and running**:

1. **Access the predictor container**:
   ```bash
   docker exec -it orama-predictor-dev /bin/bash
   ```

2. **Navigate to the model directory**:
   ```bash
   cd /model
   ```

3. **Run the training script**:
   ```bash
   python3 main.py
   ```

4. **Follow the interactive prompts** provided by the script to configure and start the training process. It is possible to play the training without optimization or using this tools. 


## Publications

  - 2026 - CLOSER - [**Orama++: Extending Serverless Benchmarking with Tiobe and Halstead Metrics for Improved Performance Prediction**](https://www.scitepress.org/PublicationsDetail.aspx?ID=S4BZqPND7z8=&t=1)

  - 2025 - SBC/ERI-GO - [**Aplicação de Machine Learning à Predição de Tempo de Execução em FaaS com o Framework Orama**](https://sol.sbc.org.br/index.php/erigo/article/view/40358)

  - 2025 - SBC/SSCAD - [**Predicting FaaS Runtime with the Orama Framework Using Machine Learning**](https://sol.sbc.org.br/index.php/sscad/article/view/37886)

  - 2025 - SBC/SSCAD - [**Predição de Custo de Execução de FaaS em Provedor Público de Nuvem por meio do Framework Orama**](https://sol.sbc.org.br/index.php/sscad_estendido/article/view/37927)

  - 2024 - Springer/CCSS - [**Empowering Statistical Analysis in FaaS Environments Through the Orama Framework**](https://link.springer.com/chapter/10.1007/978-3-031-68165-3_2)
  
  - 2024 - Springer/SNCS - [**Main FaaS Providers Behavior Under High Concurrency: An Evaluation with Orama Framework Distributed Architecture**](https://link.springer.com/epdf/10.1007/s42979-024-02895-1?sharing_token=nko_pQIxhxG-p2QilaYdn_e4RwlQNchNByi7wbcMAY48SEGmQXP3vsc5oonK2_vvlL78LqPDX3qPwv8GkjYu4i3cDON2fSIYH7_TOIdzmUd3XA-u_pCkQov9zDR_BZ5O-XQ3yVMXcaltffgF6VI8Ojq-XJNPcyE6j01hPNcCJmE%3D)

  - 2024 - WSCAD - [**How FaaS with DBaaS performs in different regions: an evaluation by the Orama Framework**](https://sol.sbc.org.br/index.php/sscad/article/view/26524)

   - 2023 - CLOSER - [**FaaS Benchmarking over Orama Framework's Distributed Architecture**](https://www.scitepress.org/Papers/2023/119484/119484.pdf)
   
   - 2023 - CISTI - [**How leading public cloud providers deliver FaaS environments: a comparative study**](https://ieeexplore.ieee.org/document/10211560)
   
   - 2023 - Springer/SNCS - [**Insights into the Performance of Function‑as‑a‑Service Oriented Environments Using the Orama Framework**](https://rdcu.be/c8ZRH)
     
   - 2022 - CLOSER - [**Orama: A Benchmark Framework for Function-as-a-Service**](https://www.scitepress.org/Papers/2022/111139/)

## Test results data

For access the data generated in tests using the Orama Framework, please go to this project: https://github.com/unb-faas/orama-results

## Contact and Support

Please send me a message to leouesb@gmail.com
