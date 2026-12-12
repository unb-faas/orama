output "orama_azure_put_url" {
  value = "https://${azurerm_function_app_flex_consumption.funcdeploy-linux.default_hostname}/api/put"
}
