variable "USECASE" {
  type    = string
  default = "azfaligner"
}

variable "CLIENT_SECRET" {
  type = string
}

variable "CLIENT_ID" {
  type = string
}

variable "SUBSCRIPTION_ID" {
  type = string
}

variable "TENANT_ID" {
  type = string
}

variable "region" {
  type    = string
  default = "eastus2"
}

variable "memory" {
  type    = number
  default = 2048
}

variable "max_instances" {
  type    = number
  default = 100
}

variable "funcput" {
  type    = string
  default = "../../faas/azure/put/put.zip"
}
