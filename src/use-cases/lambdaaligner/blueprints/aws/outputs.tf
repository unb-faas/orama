output "orama_aws_put_url" {
  value = aws_api_gateway_stage.put-stage.invoke_url
}