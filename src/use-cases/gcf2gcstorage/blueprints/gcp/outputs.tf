output "orama_gcp_get_url" {
  value = google_cloudfunctions2_function.function-get.service_config[0].uri
}

output "orama_gcp_post_url" {
  value = google_cloudfunctions2_function.function-post.service_config[0].uri
}

output "orama_gcp_delete_url" {
  value = google_cloudfunctions2_function.function-delete.service_config[0].uri
}