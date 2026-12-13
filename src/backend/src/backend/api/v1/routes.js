
/**
 * Swagger documentation provided by swagger-autogen (https://www.npmjs.com/package/swagger-autogen) 
 */

const config = require("../../../config/environment");
const express = require('express');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const v = require('./validators');

const uploadDir = '/datasets/uploads';
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeName = `${Date.now()}_${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    cb(null, safeName);
  }
});
const uploadCsv = multer({ storage });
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
      v.providerCreate,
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
      v.idParam,
      app.controllers.ProviderController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Provider']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
      */
    )
    .put(
      v.providerUpdate,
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
      v.idParam,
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
       v.usecaseCreate,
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
       v.idParam,
       app.controllers.UseCaseController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Use Case']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       v.usecaseUpdate,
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
       v.idParam,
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
        v.idParam,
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
       v.idParam,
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
       v.idParam,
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
       v.benchmarkCreate,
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
       v.idParam,
       app.controllers.BenchmarkController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       v.benchmarkUpdate,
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
       v.idParam,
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
       v.benchmarkExecutionCreate,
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
        v.downloadFileParams,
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
       v.idParam,
       app.controllers.BenchmarkExecutionController.get
       /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
         #swagger.tags = ['Benchmark Execution']
         #swagger.responses[200] = { description: "Successful"}
         #swagger.responses[404] = { description: "Not Found" }
         #swagger.responses[500] = { description: "Error on server"}
       */
     )
     .put(
       v.benchmarkExecutionUpdate,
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
       v.idParam,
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
        v.idParam,
        app.controllers.BenchmarkExecutionPartialResultController.get
        /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark Execution Partial Result']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
        */
    )
    .put(
        v.benchmarkExecutionUpdate,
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
        v.idParam,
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
       v.idParam,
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
     v.factorialDesignCreate,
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
     v.idParam,
     app.controllers.FactorialDesignController.get
     /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
       #swagger.tags = ['Factorial Design']
       #swagger.responses[200] = { description: "Successful"}
       #swagger.responses[404] = { description: "Not Found" }
       #swagger.responses[500] = { description: "Error on server"}
     */
   )
   .put(
     v.factorialDesignUpdate,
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
     v.idParam,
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
      v.workerCreate,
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
      v.idParam,
      app.controllers.WorkerController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Worker']
        #swagger.responses[200] = { description: "Successful"}
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server"}
      */
    )
    .put(
      v.workerUpdate,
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
      v.idParam,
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
      v.experimentCreate,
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
      v.idParam,
      app.controllers.ExperimentController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )
    .put(
      v.experimentUpdate,
      app.controllers.ExperimentController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Successful" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )
    .delete(
      v.idParam,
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
      v.idParam,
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
      v.experimentItemParams,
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
      v.runIdParam,
      app.controllers.ExperimentController.stopRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Stopped" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/run/:runId/export`)
    .get(
      v.runIdParam,
      app.controllers.ExperimentController.exportRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Exported" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  router
    .route(`/experiment/run/:runId`)
    .delete(
      v.runIdParam,
      app.controllers.ExperimentController.removeRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Experiment']
        #swagger.responses[200] = { description: "Deleted" }
        #swagger.responses[404] = { description: "Not Found" }
        #swagger.responses[500] = { description: "Error on server" }
      */
    )

  /*******************************************
  *                   Training & ML Models
  ********************************************/
  router
    .route(`/mlModel`)
    .get(
      app.controllers.TrainingController.listModels
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      v.mlModelCreate,
      app.controllers.TrainingController.createModel
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Created" }
      */
    );

  router
    .route(`/mlModel/:id`)
    .put(
      v.mlModelUpdate,
      app.controllers.TrainingController.updateModel
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Updated" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.TrainingController.removeModel
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  router
    .route(`/training/dataset-preview`)
    .get(
      app.controllers.TrainingController.getDatasetPreview
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Successful" }
      */
    );

  router
    .route(`/training/run`)
    .get(
      app.controllers.TrainingController.listRuns
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      uploadCsv.single('file'),
      app.controllers.TrainingController.startRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Started" }
      */
    );

  router
    .route(`/training/run/:id/export`)
    .get(
      v.idParam,
      app.controllers.TrainingController.exportRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Exported with artifacts" }
      */
    );

  router
    .route(`/training/run/:id`)
    .get(
      v.idParam,
      app.controllers.TrainingController.getRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.TrainingController.removeRun
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  router
    .route(`/predictorConfig`)
    .get(
      app.controllers.TrainingController.getPredictorConfig
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .put(
      v.predictorConfigUpdate,
      app.controllers.TrainingController.setPredictorConfig
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Training']
        #swagger.responses[200] = { description: "Updated" }
      */
    );

  /*******************************************
  *                   UseCase Types
  ********************************************/
  router
    .route(`/usecaseType`)
    .get(
      app.controllers.UseCaseTypeController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      v.usecaseTypeCreate,
      app.controllers.UseCaseTypeController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Created" }
      */
    );

  router
    .route(`/usecaseType/:id`)
    .get(
      v.idParam,
      app.controllers.UseCaseTypeController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .put(
      v.usecaseTypeUpdate,
      app.controllers.UseCaseTypeController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Updated" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.UseCaseTypeController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  /*******************************************
  *                   Input Levels
  ********************************************/
  router
    .route(`/inputLevel`)
    .get(
      app.controllers.InputLevelController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      v.inputLevelCreate,
      app.controllers.InputLevelController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Created" }
      */
    );

  router
    .route(`/inputLevel/:id`)
    .get(
      v.idParam,
      app.controllers.InputLevelController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .put(
      v.inputLevelUpdate,
      app.controllers.InputLevelController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Updated" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.InputLevelController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  /*******************************************
  *                   UseCase Types
  ********************************************/
  router
    .route(`/usecaseType`)
    .get(
      app.controllers.UseCaseTypeController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      v.usecaseTypeCreate,
      app.controllers.UseCaseTypeController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Created" }
      */
    );

  router
    .route(`/usecaseType/:id`)
    .get(
      v.idParam,
      app.controllers.UseCaseTypeController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .put(
      v.usecaseTypeUpdate,
      app.controllers.UseCaseTypeController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Updated" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.UseCaseTypeController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['UseCase']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  /*******************************************
  *                   Input Levels
  ********************************************/
  router
    .route(`/inputLevel`)
    .get(
      app.controllers.InputLevelController.list
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .post(
      v.inputLevelCreate,
      app.controllers.InputLevelController.create
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Created" }
      */
    );

  router
    .route(`/inputLevel/:id`)
    .get(
      v.idParam,
      app.controllers.InputLevelController.get
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Successful" }
      */
    )
    .put(
      v.inputLevelUpdate,
      app.controllers.InputLevelController.update
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Updated" }
      */
    )
    .delete(
      v.idParam,
      app.controllers.InputLevelController.remove
      /* >>> SWAGGER DOCUMENTATION (DONT DELETE) <<<
        #swagger.tags = ['Benchmark']
        #swagger.responses[200] = { description: "Deleted" }
      */
    );

  app.use(app.basePath, router);
};
