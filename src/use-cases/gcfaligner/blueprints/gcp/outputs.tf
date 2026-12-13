output "orama_gcp_put_url" {
  value = google_cloudfunctions2_function.function-put.service_config[0].uri
}