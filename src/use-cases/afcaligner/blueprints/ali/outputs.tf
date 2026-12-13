output "orama_ali_put_url" {
  value = alicloud_fcv3_trigger.default-put.http_trigger[0].url_internet
}
