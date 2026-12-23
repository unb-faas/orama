resource "random_string" "random" {
  length           = 4
  special          = false
  upper            = false
  override_special = "/@£$"
}

resource "azurerm_resource_group" "main" {
  name     = "orama-${var.USECASE}-${random_string.random.result}"
  location = var.location
}

resource "azurerm_virtual_network" "main" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-network"
  address_space       = ["10.0.0.0/16"]
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
}

resource "azurerm_subnet" "internal" {
  name                 = "orama-${var.USECASE}-${random_string.random.result}-internal"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = ["10.0.2.0/24"]
}

resource "azurerm_public_ip" "public_ip" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-publicIP"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  allocation_method   = "Static"
  sku                 = "Standard"
}

resource "azurerm_network_interface" "main" {
  name                = "orama-${var.USECASE}-${random_string.random.result}-nic-internal"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name

  ip_configuration {
    name                          = "orama-${var.USECASE}-${random_string.random.result}-ipconfig-internal"
    subnet_id                     = azurerm_subnet.internal.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.public_ip.id
  }
}

resource "azurerm_virtual_machine" "main" {
  name                  = "orama-${var.USECASE}-${random_string.random.result}-vm"
  location              = azurerm_resource_group.main.location
  resource_group_name   = azurerm_resource_group.main.name
  network_interface_ids = [azurerm_network_interface.main.id]
  vm_size               = var.instancetype

  delete_os_disk_on_termination    = true
  delete_data_disks_on_termination = true

  storage_image_reference {
    publisher = var.image_publisher
    offer     = var.image_offer
    sku       = var.image_sku
    version   = var.image_version
  }

  storage_os_disk {
    name              = "orama-${var.USECASE}-${random_string.random.result}-disc"
    caching           = "ReadWrite"
    create_option     = "FromImage"
    managed_disk_type = "Standard_LRS"
  }

  os_profile {
    computer_name  = "orama-${var.USECASE}-${random_string.random.result}"
    admin_username = "orama-${var.USECASE}-${random_string.random.result}"
    admin_password = "orama-${var.USECASE}-${random_string.random.result}PAssWD"
    custom_data    = <<-EOF
              #!/bin/bash
              exec > /var/log/cloud-init-aligner.log 2>&1
              sleep 10
              apt-get update
              apt-get install -y git python3-pip python3-venv
              mkdir -p /app
              cd /app
              python3 -m venv /app/.venv
              source /app/.venv/bin/activate
              git clone https://github.com/unb-faas/sequence_comparison_app.git
              cd /app/sequence_comparison_app/algorithms/hirschberg/Python/iaas/azure/
              sed -i "s/\/localhost/\/${var.instancetype}/" main.py
              sed -i 's/event\["storageConnection"\]/event.get("storageConnection") or __import__("os").environ.get("AZURE_STORAGE_CONNECTION_STRING", "")/' main.py
              /app/.venv/bin/pip install -r ./requirements.txt six
              ln -sf /app/.venv/bin/uvicorn /usr/bin/uvicorn
              chmod +x ./start.sh
              export AZURE_STORAGE_CONNECTION_STRING='${azurerm_storage_account.main.primary_connection_string}'
              nohup ./start.sh > /var/log/aligner.log 2>&1 &
            EOF
  }

  os_profile_linux_config {
    disable_password_authentication = false
  }

  tags = {
    environment = "staging"
  }
}