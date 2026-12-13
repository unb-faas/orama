variable "USECASE" {
  type    = string
  default = "afcaligner"
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "short_name" {
  default = "ali"
}

variable "ALICLOUD_ACCESS_KEY" {
  type = string
}

variable "ALICLOUD_SECRET_KEY" {
  type = string
}

variable "memory" {
  type    = number
  default = 512
}

variable "funcname" {
  default = "orama-afcaligner"
}

variable "funcput" {
  type    = string
  default = "../../faas/ali/put/put.zip"
}
