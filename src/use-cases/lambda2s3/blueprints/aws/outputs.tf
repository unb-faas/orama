
output "orama_aws_delete_url" {
  value = aws_api_gateway_stage.delete-stage.invoke_url
}

output "orama_aws_get_url" {
  value = aws_api_gateway_stage.get-stage.invoke_url
}

output "orama_aws_post_url" {
  value = aws_api_gateway_stage.post-stage.invoke_url
}