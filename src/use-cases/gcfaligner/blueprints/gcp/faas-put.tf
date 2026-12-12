resource "google_storage_bucket" "bucket-put" {
  name          = "orama-${var.USECASE}-put-${random_string.random.result}"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "archive-put" {
  name   = "put.zip"
  bucket = google_storage_bucket.bucket-put.name
  source = var.funcput
}

resource "google_cloudfunctions2_function" "function-put" {
  name        = "orama-${var.USECASE}-put-${random_string.random.result}"
  location    = var.region
  description = "Orama Framework put function"

  build_config {
    runtime     = "python313"
    entry_point = "align"
    source {
      storage_source {
        bucket = google_storage_bucket.bucket-put.name
        object = google_storage_bucket_object.archive-put.name
      }
    }
  }

  service_config {
    max_instance_count = min(var.max_instances, 100)
    available_memory   = "${max(var.memory, 256)}Mi"
    timeout_seconds    = 540
  }
}

resource "google_cloud_run_service_iam_member" "invoker-put" {
  project  = google_cloudfunctions2_function.function-put.project
  location = google_cloudfunctions2_function.function-put.location
  service  = google_cloudfunctions2_function.function-put.name

  role   = "roles/run.invoker"
  member = "allUsers"
}