output "orama_ali_get_url" {
  value = alicloud_fcv3_trigger.default-get.http_trigger[0].url_internet
}

output "orama_ali_post_url" {
  value = alicloud_fcv3_trigger.default-post.http_trigger[0].url_internet
}

output "orama_ali_delete_url" {
  value = alicloud_fcv3_trigger.default-delete.http_trigger[0].url_internet
}
