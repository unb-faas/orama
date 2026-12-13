resource "google_storage_bucket" "bucket-delete" {
  name          = "orama-${var.USECASE}-delete-${random_string.random.result}"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "archive-delete" {
  name   = "delete.zip"
  bucket = google_storage_bucket.bucket-delete.name
  source = var.funcdelete
}

resource "google_cloudfunctions2_function" "function-delete" {
  name        = "orama-${var.USECASE}-delete-${random_string.random.result}"
  location    = var.region
  description = "Orama Framework delete function"

  build_config {
    runtime     = "nodejs24"
    entry_point = "del"
    source {
      storage_source {
        bucket = google_storage_bucket.bucket-delete.name
        object = google_storage_bucket_object.archive-delete.name
      }
    }
  }

  service_config {
    max_instance_count = min(var.max_instances, 100)
    available_memory   = "${var.memory}Mi"
    timeout_seconds    = 60
    environment_variables = {
      TABLE_NAME = "orama${var.USECASE}tb${random_string.random.result}"
    }
  }
}

resource "google_cloud_run_service_iam_member" "invoker-delete" {
  project  = google_cloudfunctions2_function.function-delete.project
  location = google_cloudfunctions2_function.function-delete.location
  service  = google_cloudfunctions2_function.function-delete.name

  role   = "roles/run.invoker"
  member = "allUsers"
}
