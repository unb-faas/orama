resource "azurerm_resource_group" "funcdeploy" {
  name     = "orama-${var.USECASE}-${random_string.random.result}-rg"
  location = var.region
}

resource "azurerm_storage_account" "funcdeploy" {
  name                     = "orama${var.USECASE}${random_string.random.result}stg"
  resource_group_name      = azurerm_resource_group.funcdeploy.name
  location                 = azurerm_resource_group.funcdeploy.location
  account_tier             = "Standard"
  account_replication_type = "LRS"
}

resource "azurerm_storage_container" "funcdeploy" {
  name                  = "contents"
  storage_account_id    = azurerm_storage_account.funcdeploy.id
  container_access_type = "private"
}

resource "azurerm_log_analytics_workspace" "funcdeploy" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-law"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
}

resource "azurerm_application_insights" "funcdeploy" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-appinsights"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  workspace_id        = azurerm_log_analytics_workspace.funcdeploy.id
  application_type    = "web"

  tags = {
    "hidden-link:${azurerm_resource_group.funcdeploy.id}/providers/Microsoft.Web/sites/orama-${var.USECASE}-${random_string.random.result}-func" = "Resource"
  }
}

resource "azurerm_service_plan" "funcdeploy-linux" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-functions-consumption-asp-linux"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  os_type             = "Linux"
  sku_name            = "FC1"
}

resource "azurerm_function_app_flex_consumption" "funcdeploy-linux" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-func-linux"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  service_plan_id     = azurerm_service_plan.funcdeploy-linux.id

  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.funcdeploy.primary_blob_endpoint}${azurerm_storage_container.funcdeploy.name}"
  storage_authentication_type = "StorageAccountConnectionString"
  storage_access_key          = azurerm_storage_account.funcdeploy.primary_access_key

  runtime_name           = "python"
  runtime_version        = "3.12"
  maximum_instance_count = min(var.max_instances, 100)
  instance_memory_in_mb  = contains([512, 2048, 4096], var.memory) ? var.memory : 2048
  https_only             = true

  app_settings = {
    "AZURE_STORAGE_CONNECTION_STRING"       = azurerm_storage_account.funcdeploy.primary_connection_string
    "APPINSIGHTS_INSTRUMENTATIONKEY"        = "${azurerm_application_insights.funcdeploy.instrumentation_key}"
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.funcdeploy.connection_string
    "HASH"                                  = "${filebase64sha256("${var.funcput}")}"
  }

  site_config {}
}

resource "terraform_data" "deploy-zip" {
  triggers_replace = [
    filebase64sha256(var.funcput),
    azurerm_function_app_flex_consumption.funcdeploy-linux.id
  ]

  provisioner "local-exec" {
    environment = {
      DEPLOY_USER   = azurerm_function_app_flex_consumption.funcdeploy-linux.site_credential[0].name
      DEPLOY_PASS   = azurerm_function_app_flex_consumption.funcdeploy-linux.site_credential[0].password
      CLIENT_ID     = var.CLIENT_ID
      CLIENT_SECRET = var.CLIENT_SECRET
      TENANT_ID     = var.TENANT_ID
      APP_NAME      = azurerm_function_app_flex_consumption.funcdeploy-linux.name
      ZIP_PATH      = var.funcput
    }
    command = <<-EOT
      for i in 1 2 3 4 5 6; do
        STATUS=$(curl -sS -o /tmp/az_deploy.out -w "%%{http_code}" -X POST \
          -u "$DEPLOY_USER:$DEPLOY_PASS" \
          -H "Content-Type: application/zip" \
          --data-binary "@$ZIP_PATH" \
          "https://$APP_NAME.scm.azurewebsites.net/api/publish?RemoteBuild=true")
        echo "OneDeploy basic-auth attempt $i: HTTP $STATUS"
        if [ "$STATUS" -ge 200 ] && [ "$STATUS" -lt 300 ]; then
          cat /tmp/az_deploy.out
          exit 0
        fi
        if [ "$STATUS" = "401" ] || [ "$STATUS" = "403" ]; then
          TOKEN=$(curl -sS -X POST "https://login.microsoftonline.com/$TENANT_ID/oauth2/v2.0/token" \
            -d "grant_type=client_credentials" \
            -d "client_id=$CLIENT_ID" \
            -d "client_secret=$CLIENT_SECRET" \
            -d "scope=https://management.azure.com/.default" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(d.access_token || '')")
          if [ -n "$TOKEN" ]; then
            STATUS=$(curl -sS -o /tmp/az_deploy.out -w "%%{http_code}" -X POST \
              -H "Authorization: Bearer $TOKEN" \
              -H "Content-Type: application/zip" \
              --data-binary "@$ZIP_PATH" \
              "https://$APP_NAME.scm.azurewebsites.net/api/publish?RemoteBuild=true")
            echo "OneDeploy bearer attempt $i: HTTP $STATUS"
            if [ "$STATUS" -ge 200 ] && [ "$STATUS" -lt 300 ]; then
              cat /tmp/az_deploy.out
              exit 0
            fi
          fi
        fi
        cat /tmp/az_deploy.out
        sleep 10
      done
      exit 1
    EOT
  }

  depends_on = [azurerm_function_app_flex_consumption.funcdeploy-linux]
}
