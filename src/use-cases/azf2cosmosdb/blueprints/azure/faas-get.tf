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

resource "azurerm_storage_container" "storage_container" {
 name = "orama-${var.USECASE}-${random_string.random.result}"
 storage_account_id    = azurerm_storage_account.funcdeploy.id
 container_access_type = "private"
}

resource "azurerm_storage_blob" "storage_blob" {
  name                 = "orama-${var.USECASE}-${random_string.random.result}.zip"
  storage_container_id = azurerm_storage_container.storage_container.id
  type                 = "Block"
  source               = var.funcget
}

data "azurerm_storage_account_sas" "storage_sas" {
  connection_string = "${azurerm_storage_account.funcdeploy.primary_connection_string}"
  https_only        = true

  resource_types {
    service   = false
    container = false
    object    = true
  }

  services {
    blob  = true
    queue = false
    table = false
    file  = false
  }

  start  = "2019-09-01"
  expiry = "2029-09-01"

  permissions {
    read    = true
    write   = false
    delete  = false
    list    = false
    add     = false
    create  = false
    update  = false
    process = false
    filter  = false
    tag     = false
  }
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

  # https://github.com/terraform-providers/terraform-provider-azurerm/issues/1303
  tags = {
    "hidden-link:${azurerm_resource_group.funcdeploy.id}/providers/Microsoft.Web/sites/orama-${var.USECASE}-${random_string.random.result}-func" = "Resource"
  }

}

###
### Dedicated
###
#resource "azurerm_app_service_plan" "funcdeploy-dedicated" {
#  name                = "orama-${var.USECASE}-${random_string.random.result}-functions-consumption-asp-dedicated"
#  location            = azurerm_resource_group.funcdeploy.location
#  resource_group_name = azurerm_resource_group.funcdeploy.name
  
#  sku {
#    tier = "Standard"
#    size = "S1"
#  }
#}

###
### Plan Shared
###
#resource "azurerm_app_service_plan" "funcdeploy-shared" {
#  name                = "orama-${var.USECASE}-${random_string.random.result}-functions-consumption-asp-shared"
#  location            = azurerm_resource_group.funcdeploy.location
#  resource_group_name = azurerm_resource_group.funcdeploy.name
#  kind                = "FunctionApp"
#  reserved            = true

#  sku {
#    tier = "Dynamic"
#    size = "Y1"
#  }
#}

###
### Plan Linux
###
resource "azurerm_service_plan" "funcdeploy-linux" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-functions-consumption-asp-linux"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  os_type             = "Linux"
  sku_name            = "FC1"
}

###
### Plan Windows Container
###
#resource "azurerm_app_service_plan" "funcdeploy-windows-container" {
#  name                = "orama-${var.USECASE}-${random_string.random.result}-functions-consumption-asp-win"
#  location            = azurerm_resource_group.funcdeploy.location
#  resource_group_name = azurerm_resource_group.funcdeploy.name
#  kind                = "xenon"
#  is_xenon            = true

#  sku {
#    tier = "PremiumContainer"
#    size = "PC2"
#  }
#}

###
### Func Shared
###
#resource "azurerm_function_app" "funcdeploy-shared" {
#  name                       = "orama-${var.USECASE}-${random_string.random.result}-func-shared"
#  location                   = azurerm_resource_group.funcdeploy.location
#  resource_group_name        = azurerm_resource_group.funcdeploy.name
#  app_service_plan_id        = azurerm_app_service_plan.funcdeploy-shared.id
#  storage_account_name       = azurerm_storage_account.funcdeploy.name
#  storage_account_access_key = azurerm_storage_account.funcdeploy.primary_access_key
#  https_only                 = true
#  version                    = "~4"
#  os_type                    = "linux"
#  app_settings = {
#      "SCM_DO_BUILD_DURING_DEPLOYMENT" = true
#      "ENABLE_ORYX_BUILD" = true
#      "WEBSITE_RUN_FROM_PACKAGE" = "1"
#      "FUNCTIONS_WORKER_RUNTIME" = "python"
#      "APPINSIGHTS_INSTRUMENTATIONKEY" = "${azurerm_application_insights.funcdeploy.instrumentation_key}"
#      "APPLICATIONINSIGHTS_CONNECTION_STRING" = "InstrumentationKey=${azurerm_application_insights.funcdeploy.instrumentation_key};IngestionEndpoint=https://japaneast-0.in.applicationinsights.azure.com/"
#      "HASH" = "${filebase64sha256("${var.funcget}")}"
#      "WEBSITE_USE_ZIP" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#      "WEBSITE_RUN_FROM_PACKAGE" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#  }

#  site_config {
#        linux_fx_version= "Python|3.8"        
#        ftps_state = "Disabled"
#    }

  # Enable if you need Managed Identity
  # identity {
  #   type = "SystemAssigned"
  # }
#}

###
### Func Dedicated
###
#resource "azurerm_function_app" "funcdeploy-dedicated" {
#  name                       = "orama-${var.USECASE}-${random_string.random.result}-func-dedicated"
#  location                   = azurerm_resource_group.funcdeploy.location
#  resource_group_name        = azurerm_resource_group.funcdeploy.name
#  app_service_plan_id        = azurerm_app_service_plan.funcdeploy-dedicated.id
#  storage_account_name       = azurerm_storage_account.funcdeploy.name
#  storage_account_access_key = azurerm_storage_account.funcdeploy.primary_access_key
#  https_only                 = true
#  version                    = "~4"
#  #os_type                    = "linux"
#  app_settings = {
#      "SCM_DO_BUILD_DURING_DEPLOYMENT" = true
#      "ENABLE_ORYX_BUILD" = true
#      "WEBSITE_RUN_FROM_PACKAGE" = "1"
#      "FUNCTIONS_WORKER_RUNTIME" = "python"
#      "APPINSIGHTS_INSTRUMENTATIONKEY" = "${azurerm_application_insights.funcdeploy.instrumentation_key}"
#      "APPLICATIONINSIGHTS_CONNECTION_STRING" = "InstrumentationKey=${azurerm_application_insights.funcdeploy.instrumentation_key};IngestionEndpoint=https://japaneast-0.in.applicationinsights.azure.com/"
#      "HASH" = "${filebase64sha256("${var.funcget}")}"
#      "WEBSITE_USE_ZIP" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#      "WEBSITE_RUN_FROM_PACKAGE" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#  }

# site_config {
#        #linux_fx_version= "Python|3.8"        
#        ftps_state = "Disabled"
#    }

  # Enable if you need Managed Identity
  # identity {
  #   type = "SystemAssigned"
  # }
#}

###
### Func Linux
###
resource "azurerm_function_app_flex_consumption" "funcdeploy-linux" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-func-linux"
  location            = azurerm_resource_group.funcdeploy.location
  resource_group_name = azurerm_resource_group.funcdeploy.name
  service_plan_id     = azurerm_service_plan.funcdeploy-linux.id

  storage_container_type      = "blobContainer"
  storage_container_endpoint  = "${azurerm_storage_account.funcdeploy.primary_blob_endpoint}${azurerm_storage_container.funcdeploy.name}"
  storage_authentication_type = "StorageAccountConnectionString"
  storage_access_key          = azurerm_storage_account.funcdeploy.primary_access_key

  runtime_name           = "node"
  runtime_version        = "22"
  maximum_instance_count = 100
  instance_memory_in_mb  = 2048
  https_only             = true

  app_settings = {
    "COSMOSDB_ENDPOINT"                     = azurerm_cosmosdb_account.db.endpoint
    "COSMOSDB_PRIMARY_KEY"                  = azurerm_cosmosdb_account.db.primary_key
    "APPINSIGHTS_INSTRUMENTATIONKEY"        = "${azurerm_application_insights.funcdeploy.instrumentation_key}"
    "APPLICATIONINSIGHTS_CONNECTION_STRING" = azurerm_application_insights.funcdeploy.connection_string
    "HASH"                                  = "${filebase64sha256("${var.funcget}")}"
  }

  site_config {}
}

resource "terraform_data" "deploy-zip" {
  triggers_replace = [
    filebase64sha256(var.funcget),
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
      ZIP_PATH      = var.funcget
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

###
### Func Windows Container
###
#resource "azurerm_function_app" "funcdeploy-windows" {
#  name                       = "orama-${var.USECASE}-${random_string.random.result}-func-windows"
#  location                   = azurerm_resource_group.funcdeploy.location
#  resource_group_name        = azurerm_resource_group.funcdeploy.name
#  app_service_plan_id        = azurerm_app_service_plan.funcdeploy-windows-container.id
#  storage_account_name       = azurerm_storage_account.funcdeploy.name
#  storage_account_access_key = azurerm_storage_account.funcdeploy.primary_access_key
#  https_only                 = true
#  version                    = "~4"
#  app_settings = {
#      "SCM_DO_BUILD_DURING_DEPLOYMENT" = true
#      "ENABLE_ORYX_BUILD" = true
#      "WEBSITE_RUN_FROM_PACKAGE" = "1"
#      "FUNCTIONS_WORKER_RUNTIME" = "python"
#      "APPINSIGHTS_INSTRUMENTATIONKEY" = "${azurerm_application_insights.funcdeploy.instrumentation_key}"
#      "APPLICATIONINSIGHTS_CONNECTION_STRING" = "InstrumentationKey=${azurerm_application_insights.funcdeploy.instrumentation_key};IngestionEndpoint=https://japaneast-0.in.applicationinsights.azure.com/"
#      "HASH" = "${filebase64sha256("${var.funcget}")}"
#      "WEBSITE_USE_ZIP" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#      "WEBSITE_RUN_FROM_PACKAGE" = "https://${azurerm_storage_account.funcdeploy.name}.blob.core.windows.net/${azurerm_storage_container.storage_container.name}/${azurerm_storage_blob.storage_blob.name}${data.azurerm_storage_account_sas.storage_sas.sas}"
#  }

#  site_config {
#        linux_fx_version= "Python|3.8"        
#        ftps_state = "Disabled"
#    }

  # Enable if you need Managed Identity
  # identity {
  #   type = "SystemAssigned"
  # }
#}

# resource "azurerm_function_app_slot" "funcdeploy" {
#   name                       = "orama-${var.USECASE}-${random_string.random.result}-func-slot"
#   location                   = azurerm_resource_group.funcdeploy.location
#   resource_group_name        = azurerm_resource_group.funcdeploy.name
#   app_service_plan_id        = azurerm_app_service_plan.funcdeploy.id
#   function_app_name          = azurerm_function_app.funcdeploy.name
#   storage_account_name       = azurerm_storage_account.funcdeploy.name
#   storage_account_access_key = azurerm_storage_account.funcdeploy.primary_access_key
# }