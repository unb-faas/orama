output "orama_gcp_get_url" {
  value = google_cloudfunctions2_function.function-get.service_config[0].uri
}