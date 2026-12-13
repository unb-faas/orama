output "orama_aws_get_url" {
  value = aws_api_gateway_stage.get-stage.invoke_url
}