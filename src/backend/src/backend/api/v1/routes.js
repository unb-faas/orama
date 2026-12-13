
/**
 * Swagger documentation provided by swagger-autogen (https://www.npmjs.com/package/swagger-autogen) 
 */

const config = require("../../../config/environment");
const express = require('express');
const router = express.Router();
function makeCallbackList(list,keycloak,checkRoles){
  if (apiProtected){
    let new_list = [keycloak.protect(checkRoles)]
    return new_list.concat(list) 
  }
  return list
}

module.exports = (app) => {       
    
  /*******************************************
  *                   Auth
  ********************************************/
  router
    .route(`/auth/login`)
    .post(
      app.controllers.AuthController.login
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Auth']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[401] = { description: "Unauthorized" }
        */
    )
  router
    .route(`/auth/me`)
    .get(
      app.controllers.AuthController.me
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Auth']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[401] = { description: "Unauthorized" }
        */
    )

  /*******************************************
  *                   Info
  ********************************************/
  router
    .route(`/info`)
    .get(
      app.controllers.InfoController.info
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Tools']
        #swagger.responses[200] = {
          description: "Successful"
        }
        */
    )   
  
  /*******************************************
  *                   Provider
  ********************************************/
  router
  .route(`/provider`)
    .get(
      app.controllers.ProviderController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         #swagger.parameters['active'] = {
                description: 'active',
                in: 'query',
                required: false
            }
        */
    )
    .post(
      app.controllers.ProviderController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "new object",
             schema: {
                    name:"",
                    acronym: "",
                    active: 0
                   }
           }
      */
    )
  router
  .route(`/provider/:id`)
    .get(
      app.controllers.ProviderController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
      */
    )
    .put(
      app.controllers.ProviderController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
            in: 'body',
            type: "object",
            description: "update object",
            schema: {
                  name:"",
                  acronym: "",
                  active: 0
                  }
          }
       */
    )
    .delete(
      app.controllers.ProviderController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        */
    )


  /*******************************************
  *                   Use Case
  ********************************************/
   router
   .route(`/usecase`)
     .get(
       app.controllers.UseCaseController.list
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         #swagger.parameters['active'] = {
                description: 'active',
                in: 'query',
                required: false
            }
          #swagger.parameters['provider_active'] = {
                description: 'provider_active',
                in: 'query',
                required: false
            }
         */
     )
     .post(
       app.controllers.UseCaseController.create
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
              in: 'body',
              type: "object",
              description: "new object",
              schema: {
                     name:"",
                     acronym: "",
                     active: 0
                    }
            }
       */
     )
   router
   .route(`/usecase/:id`)
     .get(
       app.controllers.UseCaseController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       app.controllers.UseCaseController.update
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "update object",
             schema: {
                   name:"",
                   acronym: "",
                   active: 0
                   }
           }
        */
     )
     .delete(
       app.controllers.UseCaseController.remove
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         */
     )
    router
    .route(`/usecase/:id/getMetrics`)
      .get(
        app.controllers.UseCaseController.getMetrics
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
          #swagger.tags = ['Use Case Metrics']
          #swagger.responses[200] = { description: "Successful"}
          #swagger.responses[404] = { description: "Not Found" }
          #swagger.responses[500] = { description: "Error on server"}
        */
      )



  /*******************************************
  *                   Benchmark
  ********************************************/
  router
   .route(`/benchmark/:id/play`)
     .get(
       app.controllers.BenchmarkController.play
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         */
     )
   router
    .route(`/benchmark/:id/stop`)
     .get(
       app.controllers.BenchmarkController.stop
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         */
     )

  router
   .route(`/benchmark`)
     .get(
       app.controllers.BenchmarkController.list
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
          #swagger.parameters['usecase_active'] = {
                description: 'usecase_active',
                in: 'query',
                required: false
            }
          #swagger.parameters['provider_active'] = {
                description: 'provider_active',
                in: 'query',
                required: false
            }
         */
     )
     .post(
       app.controllers.BenchmarkController.create
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "update object",
             schema: {
              "concurrences": {
                "list": [
                  10,
                  100,
                  1000
                ]
              },
              "repetitions": 10,
              "provision_status": 0,
              "provision_url": "",
              "id_usecase": 2,
              "id_provider": 2
            }
          }
         
       */
     )
   router
   .route(`/benchmark/:id`)
     .get(
       app.controllers.BenchmarkController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       app.controllers.BenchmarkController.update
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "update object",
             schema: {
              "concurrences": {
                "list": [
                  10,
                  100,
                  1000
                ]
              },
              "repetitions": 10,
              "provision_status": 0,
              "provision_url": "",
              "id_usecase": 2,
              "id_provider": 2
            }
          }
        */
     )
     .delete(
       app.controllers.BenchmarkController.remove
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         */
     )

  /*******************************************
  *              Benchmark Execution
  ********************************************/
   router
   .route(`/benchmarkExecution/requestCounter`)
     .get(
       app.controllers.BenchmarkExecutionController.requestCounter
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         */
     )
   router
   .route(`/benchmarkExecution/series`)
     .get(
       app.controllers.BenchmarkExecutionController.series
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         #swagger.parameters['id_benchmark'] = {
                description: 'Benchmark id',
                in: 'query',
                required: false
            }
         */
     )
   router
   .route(`/benchmarkExecution`)
     .get(
       app.controllers.BenchmarkExecutionController.list
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         #swagger.parameters['id_benchmark'] = {
                description: 'Benchmark id',
                in: 'query',
                required: false
            }
         */
     )
     .post(
       app.controllers.BenchmarkExecutionController.create
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "update object",
             schema: {
              "results": {},
              "id_benchmark": 1,
            }
          }
         
       */
     )
  router
    .route(`/benchmarkExecution/:id/downloadFile/:type`)
      .get(
        app.controllers.BenchmarkExecutionController.downloadFile
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
          #swagger.tags = ['Benchmark Execution']
          #swagger.responses[200] = { description: "Successful"}
          #swagger.responses[404] = { description: "Not Found" }
          #swagger.responses[500] = { description: "Error on server"}
        */
      ) 
  router
   .route(`/benchmarkExecution/:id`)
     .get(
       app.controllers.BenchmarkExecutionController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       app.controllers.BenchmarkExecutionController.update
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "update object",
             schema: {
              "results": {},
              "id_benchmark": 1,
            }
          }
        */
     )
     .delete(
       app.controllers.BenchmarkExecutionController.remove
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
         */
     )


    /*******************************************
     *    Benchmark Execution Partial Result
     ********************************************/
    router
    .route(`/benchmarkExecutionPartialResult`)
    .get(
        app.controllers.BenchmarkExecutionPartialResultController.list
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
        #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
        #swagger.parameters['active'] = {
                description: 'active',
                in: 'query',
                required: false
            }
        */
    )
    .post(
        app.controllers.BenchmarkExecutionPartialResultController.create
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
            in: 'body',
            type: "object",
            description: "new object",
            schema: {
                    name:"",
                    acronym: "",
                    active: 0
                    }
            }
        */
    )
    router
    .route(`/benchmarkExecutionPartialResult/:id`)
    .get(
        app.controllers.BenchmarkExecutionPartialResultController.get
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        */
    )
    .put(
        app.controllers.BenchmarkExecutionPartialResultController.update
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
            in: 'body',
            type: "object",
            description: "update object",
            schema: {
                    name:"",
                    acronym: "",
                    active: 0
                    }
            }
        */
    )
    .delete(
        app.controllers.BenchmarkExecutionPartialResultController.remove
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        */
    )


  /*******************************************
  *              Fatorial Design
  ********************************************/
  router
   .route(`/factorialDesign/:id/analysis`)
     .get(
       app.controllers.FactorialDesignController.analysis
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Factorial Design']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[500] = { description: "Error on server"}
         */
     )
  router
  .route(`/factorialDesign`)
    .get(
      app.controllers.FactorialDesignController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Factorial Design']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
        #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
        */
    )
   .post(
     app.controllers.FactorialDesignController.create
     /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
       #swagger.tags = ['Factorial Design']
       #swagger.responses[200] = { description: "Successful"}
       #swagger.responses[500] = { description: "Error on server"}
       #swagger.parameters['type'] = {
           in: 'body',
           type: "object",
           description: "update object",
           schema: {
            "name":"",
            "benchmarks":{},
            "plan":{},
            "results": {}
          }
        }
       
     */
   )
 router
 .route(`/factorialDesign/:id`)
   .get(
     app.controllers.FactorialDesignController.get
     /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
       #swagger.tags = ['Factorial Design']
       #swagger.responses[200] = { description: "Successful"}
       #swagger.responses[404] = { description: "Not Found" }
       #swagger.responses[500] = { description: "Error on server"}
     */
   )
   .put(
     app.controllers.FactorialDesignController.update
     /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
       #swagger.tags = ['Factorial Design']
       #swagger.responses[200] = { description: "Successful"}
       #swagger.responses[404] = { description: "Not Found" }
       #swagger.responses[500] = { description: "Error on server"}
       #swagger.parameters['type'] = {
           in: 'body',
           type: "object",
           description: "update object",
           schema: {
            "name":"",
            "benchmarks":{},
            "plan":{},
            "results": {}
          }
        }
      */
   )
   .delete(
     app.controllers.FactorialDesignController.remove
     /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
       #swagger.tags = ['Factorial Design']
       #swagger.responses[200] = { description: "Successful"}
       #swagger.responses[404] = { description: "Not Found" }
       #swagger.responses[500] = { description: "Error on server"}
       */
   )


  /*******************************************
  *                   Workers
  ********************************************/
  router
  .route(`/worker`)
    .get(
      app.controllers.WorkerController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['page'] = {
                description: 'page',
                in: 'query',
                required: false
            }
         #swagger.parameters['size'] = {
                description: 'size',
                in: 'query',
                required: false
            }
         #swagger.parameters['active'] = {
                description: 'active',
                in: 'query',
                required: false
            }
        */
    )
    .post(
      app.controllers.WorkerController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
             in: 'body',
             type: "object",
             description: "new object",
             schema: {
                    name:"",
                    uuid: "",
                    role: 0,
                    active: 0,
                    last_up_at: ""
                   }
           }
      */
    )
  router
  .route(`/worker/:id`)
    .get(
      app.controllers.WorkerController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
      */
    )
    .put(
      app.controllers.WorkerController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        #swagger.parameters['type'] = {
            in: 'body',
            type: "object",
            description: "update object",
            schema: {
                  name:"",
                  uuid: "",
                  role: 0,
                  active: 0,
                  last_up_at: ""
                  }
          }
       */
    )
    .delete(
      app.controllers.WorkerController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        */
    )
  /*******************************************
  *                   Experiment
  ********************************************/
  router
    .route(`/experiment`)
    .get(
      app.controllers.ExperimentController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )
    .post(
      app.controllers.ExperimentController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/:id`)
    .get(
      app.controllers.ExperimentController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )
    .put(
      app.controllers.ExperimentController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )
    .delete(
      app.controllers.ExperimentController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/:id/play`)
    .post(
      app.controllers.ExperimentController.play
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Started" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/:id/item/:itemId/play`)
    .post(
      app.controllers.ExperimentController.playItem
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Started" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/run/:runId/stop`)
    .post(
      app.controllers.ExperimentController.stopRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Stopped" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/run/:runId`)
    .delete(
      app.controllers.ExperimentController.removeRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Deleted" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  app.use(app.basePath, router);
};
