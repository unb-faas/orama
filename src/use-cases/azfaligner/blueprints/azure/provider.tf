provider "azurerm" {
  features {
    resource_group {
      prevent_deletion_if_contains_resources = false
    }
  }
  client_id       = var.CLIENT_ID != "" ? var.CLIENT_ID : null
  client_secret   = var.CLIENT_SECRET != "" ? var.CLIENT_SECRET : null
  subscription_id = var.SUBSCRIPTION_ID
  tenant_id       = var.TENANT_ID
}
