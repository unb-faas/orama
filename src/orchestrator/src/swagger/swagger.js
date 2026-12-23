const fs = require('fs')
const hasha = require('hasha');
const swaggerUi = require("swagger-ui-express")
const swaggerOutput = "swagger.json"
const swaggerOutputTemp = "swagger_temp.json"
const outputFile = `./swagger/${swaggerOutput}`
const outputTempFile = `./swagger/${swaggerOutputTemp}`
const endpointsFiles = [`./routes.js`]
const outputInitialSettings = {
  basePath: '/orchestrator/',
  schemes: ['http', 'https'],
  info: {
    title: "Orama Orchestrator API"
  },
  securityDefinitions: {
    basicAuth: { type: 'basic' }
  },
  security: [{ basicAuth: [] }]
}
async function generateOutput () {
  let swaggerAutogen;
  try {
    swaggerAutogen = require('swagger-autogen')();
  } catch (err) {
    return;
  }
  await swaggerAutogen(outputTempFile, endpointsFiles, outputInitialSettings)  
    
  if (!fs.existsSync(outputTempFile)) {    
    throw `Swagger temp file was not created [${outputTempFile}]`
  }
    
  if (fs.existsSync(outputFile)) {      
    const hashOld = await hasha.fromFile(outputFile, {algorithm: 'md5'});
    const hashNew = await hasha.fromFile(outputTempFile, {algorithm: 'md5'});    
    if(hashOld === hashNew) {
        return
    }          
  }  
  fs.renameSync(outputTempFile, outputFile) 
}

async function readOutput (app) {
  if (!fs.existsSync(outputFile)) return;
  const swaggerFile = require(`./${swaggerOutput}`)
  delete swaggerFile.host
  swaggerFile.basePath = '/orchestrator/'
  swaggerFile.schemes = ['http', 'https']
  swaggerFile.securityDefinitions = { basicAuth: { type: 'basic' } }
  swaggerFile.security = [{ basicAuth: [] }]
  app.use(['/api-doc', '/orchestrator/api-doc'], swaggerUi.serve, swaggerUi.setup(swaggerFile))
}

module.exports = async (app) => {        
  await generateOutput()
  await readOutput(app)
};