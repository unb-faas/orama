# Zip archive block
data "archive_file" "function_zip" {
  type        = "zip"
  source_file = "${path.module}/../../faas/ibm/get/index.js"
  output_path = var.funcget
}

# Serverless Function with zip upload
resource "ibm_code_engine_function" "get-faas" {
  project_id = ibm_code_engine_project.orama_proj.id
  name      = "orama-${var.USECASE}-get-${random_string.random.result}"
  runtime   = "nodejs-24"

  code_main = "main" 
  managed_domain_mappings = "local_public"

  # Binary code upload to IBM
  #code_reference = "data:application/zip;base64,${filebase64(data.archive_file.function_zip.output_path)}"
  #code_binary    = true
  
  code_reference = "data:text/javascript;base64,${filebase64("${path.module}/../../faas/ibm/get/index.js")}"
  code_binary    = false

  # Memory and CPU limit configuration
  scale_cpu_limit    = "0.25"
  scale_memory_limit = "${var.memory}G"

  scale_max_execution_time = 60
}