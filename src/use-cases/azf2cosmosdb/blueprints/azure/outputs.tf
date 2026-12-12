output "orama_azure_get_url" {
  value = "https://${azurerm_function_app_flex_consumption.funcdeploy-linux.default_hostname}/api/func"
}
output "orama_azure_post_url" {
  value = "https://${azurerm_function_app_flex_consumption.funcdeploy-linux.default_hostname}/api/func"
}
output "orama_azure_delete_url" {
  value = "https://${azurerm_function_app_flex_consumption.funcdeploy-linux.default_hostname}/api/func"
}