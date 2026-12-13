resource "random_string" "random" {
  length           = 4
  special          = false
  upper            = false
  override_special = "/@£$"
}

resource "alicloud_oss_bucket" "default" {
  bucket        = "${var.funcname}-${random_string.random.result}"
  force_destroy = true
}

resource "alicloud_log_project" "default" {
  project_name = "${var.funcname}-${random_string.random.result}"
  description  = "Orama Framework FC v3 logs"
}

resource "alicloud_log_store" "default" {
  project_name     = alicloud_log_project.default.project_name
  logstore_name    = "${var.funcname}-${random_string.random.result}"
  retention_period = 30
  shard_count      = 1
}

resource "alicloud_log_store_index" "default" {
  project  = alicloud_log_project.default.project_name
  logstore = alicloud_log_store.default.logstore_name
  full_text {
    case_sensitive = false
    token          = " #$%^*\n\r\t"
  }
}
