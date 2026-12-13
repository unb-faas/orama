resource "alicloud_oss_bucket_object" "default-put" {
  bucket = alicloud_oss_bucket.default.id
  key    = "put.zip"
  source = var.funcput
}

resource "alicloud_fcv3_function" "function-put" {
  function_name = "${var.funcname}-put-${random_string.random.result}"
  description   = "Orama Framework sequence aligner function"
  runtime       = "python3.12"
  handler       = "index.put"
  memory_size   = var.memory
  cpu           = max(0.05, floor((var.memory / 1024) / 0.05) * 0.05)
  disk_size     = 512
  timeout       = 540

  code {
    oss_bucket_name = alicloud_oss_bucket.default.id
    oss_object_name = alicloud_oss_bucket_object.default-put.key
  }

  environment_variables = {
    MAIN_BUCKET         = alicloud_oss_bucket.default.id
    ALICLOUD_ACCESS_KEY = var.ALICLOUD_ACCESS_KEY
    ALICLOUD_SECRET_KEY = var.ALICLOUD_SECRET_KEY
    REGION              = var.region
  }

  log_config {
    project                 = alicloud_log_project.default.project_name
    logstore                = alicloud_log_store.default.logstore_name
    enable_instance_metrics = true
    enable_request_metrics  = true
    log_begin_rule          = "DefaultRegex"
  }
}

resource "alicloud_fcv3_trigger" "default-put" {
  function_name = alicloud_fcv3_function.function-put.function_name
  trigger_type  = "http"
  trigger_name  = "${var.funcname}-put-${random_string.random.result}"
  qualifier     = "LATEST"

  trigger_config = jsonencode({
    authType = "anonymous"
    methods  = ["GET", "POST", "PUT"]
  })
}
