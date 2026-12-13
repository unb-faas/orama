resource "alicloud_oss_bucket_object" "default-delete" {
  bucket = alicloud_oss_bucket.default.id
  key    = "delete.zip"
  source = var.funcdelete
}

resource "alicloud_fcv3_function" "function-delete" {
  function_name = "${var.funcname}-delete-${random_string.random.result}"
  description   = "Orama Framework delete function"
  runtime       = "nodejs20"
  handler       = "index.delete"
  memory_size   = var.memory
  cpu           = max(0.05, floor((var.memory / 1024) / 0.05) * 0.05)
  disk_size     = 512

  code {
    oss_bucket_name = alicloud_oss_bucket.default.id
    oss_object_name = alicloud_oss_bucket_object.default-delete.key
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

resource "alicloud_fcv3_trigger" "default-delete" {
  function_name = alicloud_fcv3_function.function-delete.function_name
  trigger_type  = "http"
  trigger_name  = "${var.funcname}-delete-${random_string.random.result}"
  qualifier     = "LATEST"

  trigger_config = jsonencode({
    authType = "anonymous"
    methods  = ["GET", "DELETE"]
  })
}
