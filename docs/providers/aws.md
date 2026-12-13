# AWS Credentials Setup Guide

This guide explains step by step how to create an IAM user and obtain the AWS credentials required by Orama (`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`) to provision and unprovision AWS use cases (`lambdacalc`, `lambda2dynamodb`, `lambda2s3`, `lambdaaligner`, `ec2aligner`).

---

## 1. Required Permissions

The IAM user must have permissions to manage **AWS Lambda**, **API Gateway**, **Amazon S3**, **Amazon DynamoDB**, **IAM roles/policies** (created by Terraform for Lambda execution), and **Amazon EC2** (if running IaaS benchmarks such as `ec2aligner`).

Recommended AWS managed policies (for a dedicated experimentation account):
- `AWSLambda_FullAccess`
- `AmazonAPIGatewayAdministrator`
- `AmazonAPIGatewayInvokeFullAccess`
- `AmazonS3FullAccess`
- `AmazonDynamoDBFullAccess`
- `AmazonEC2FullAccess` (only needed for EC2 IaaS use cases)
- `IAMFullAccess` (or scoped IAM permissions to create/attach Lambda execution roles)

> **Tip:** For rapid lab/research setups, `AdministratorAccess` is also commonly used in a dedicated sandbox AWS account, though scoping to the policies above is safer.

---

## 2. Step-by-Step: Creating the IAM User & Access Keys (AWS Console)

1. Sign in to the [AWS Management Console](https://console.aws.amazon.com/) and open the **IAM** service.
2. In the left navigation pane, click **Users** → **Create user**.
3. Enter a username (e.g., `orama-terraform`) and click **Next**.
4. Under **Permissions options**, select **Attach policies directly**, check the required policies listed in Section 1, and click **Next**.
5. Review the summary and click **Create user**.
6. Open the newly created user from the **Users** list and go to the **Security credentials** tab.
7. Scroll to **Access keys** and click **Create access key**.
8. Select **Command Line Interface (CLI)** (or **Third-party service**), acknowledge the confirmation checkbox, and click **Next** → **Create access key**.
9. Copy both values immediately (or click **Download .csv file**):
   - **Access key ID** (`AWS_ACCESS_KEY_ID`)
   - **Secret access key** (`AWS_SECRET_ACCESS_KEY`)

---

## 3. Configure Orama (`src/.env`)

Open `src/.env` (created from `src/.env-example`) and set:

```env
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=your-secret-access-key
```

Restart the orchestrator if it is already running:

```bash
cd src
docker compose up -d orchestrator
```
