resource "alicloud_oss_bucket_object" "default-get" {
  bucket = alicloud_oss_bucket.default.id
  key    = "get.zip"
  source = var.funcget
}

resource "alicloud_fcv3_function" "function-get" {
  function_name = "${var.funcname}-get-${random_string.random.result}"
  runtime       = "nodejs20"
  handler       = "index.get"
  memory_size   = var.memory
  cpu           = max(0.05, floor((var.memory / 1024) / 0.05) * 0.05)
  disk_size     = 512

  code {
    oss_bucket_name = alicloud_oss_bucket.default.id
    oss_object_name = alicloud_oss_bucket_object.default-get.key
  }

  environment_variables = {
    ALICLOUD_ACCESS_KEY = var.ALICLOUD_ACCESS_KEY
    ALICLOUD_SECRET_KEY = var.ALICLOUD_SECRET_KEY
    TABLE_NAME          = alicloud_ots_table.default.table_name
    ENDPOINT            = "https://${alicloud_ots_table.default.instance_name}.${var.region}.${var.tablestore_host}"
    INSTANCENAME        = alicloud_ots_table.default.instance_name
  }

  log_config {
    project                 = alicloud_log_project.default.project_name
    logstore                = alicloud_log_store.default.logstore_name
    enable_instance_metrics = true
    enable_request_metrics  = true
    log_begin_rule          = "DefaultRegex"
  }
}

resource "alicloud_fcv3_trigger" "default-get" {
  function_name = alicloud_fcv3_function.function-get.function_name
  trigger_type  = "http"
  trigger_name  = "${var.funcname}-get-${random_string.random.result}"
  qualifier     = "LATEST"

  trigger_config = jsonencode({
    authType = "anonymous"
    methods  = ["GET"]
  })
}
