resource "google_storage_bucket" "bucket-post" {
  name          = "faas-${var.USECASE}-post-bucket-${random_string.random.result}"
  location      = "US"
  force_destroy = true
}

resource "google_storage_bucket_object" "archive-post" {
  name   = "post.zip"
  bucket = google_storage_bucket.bucket-post.name
  source = "${var.funcpost}"
}

resource "google_cloudfunctions2_function" "function-post" {
  name        = "orama-${var.USECASE}-post-${random_string.random.result}"
  location    = var.region
  description = "Orama Framework post function"

  build_config {
    runtime     = "nodejs24"
    entry_point = "set"
    source {
      storage_source {
        bucket = google_storage_bucket.bucket-post.name
        object = google_storage_bucket_object.archive-post.name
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

# IAM entry for all users to invoke the function
resource "google_cloud_run_service_iam_member" "invoker-post" {
  project  = google_cloudfunctions2_function.function-post.project
  location = google_cloudfunctions2_function.function-post.location
  service  = google_cloudfunctions2_function.function-post.name

  role   = "roles/run.invoker"
  member = "allUsers"
}
