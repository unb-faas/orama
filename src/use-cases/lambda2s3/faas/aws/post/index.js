/*
*   ___                            
*  / _ \ _ __ __ _ _ __ ___   __ _ 
* | | | | '__/ _` | '_ ` _ \ / _` |
* | |_| | | | (_| | | | | | | (_| |
*  \___/|_|  \__,_|_| |_| |_|\__,_|
*                        Framework
*/

const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const s3 = new S3Client({});
const processResponse = require('./process-response.js');
const MAIN_BUCKET = process.env.MAIN_BUCKET;
const IS_CORS = true;
const FILE_TYPE = ".json"
exports.handler = async event => {
  if (event.httpMethod === 'OPTIONS') {
    return processResponse(IS_CORS);
  }
  if (!event.body) {
    return processResponse(IS_CORS, 'invalid', 400);
  }
  try {
    const item = JSON.parse(event.body);
    let id = getID()
    let filename = `${id}${FILE_TYPE}`
    while (await checkObjectExists(MAIN_BUCKET,filename)){
      id = getID()
      filename = `${id}${FILE_TYPE}`
    }
    await putObjectToS3(MAIN_BUCKET,`${filename}`,JSON.stringify(item))
    return processResponse(IS_CORS, {id:id});
  } catch (error) {
    let errorResponse = `Error: Execution save, caused a error, please look at your logs.`;
    if (error.code === 'ValidationException') {
      if (error.message.includes('reserved keyword')) errorResponse = `Error: You're using AWS reserved keywords as attributes`;
    }
    console.log(error);
    return processResponse(IS_CORS, errorResponse, 500);
  }
};

async function putObjectToS3(bucket, key, data){
  return s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: data
  }));
}

async function checkObjectExists(bucket, objectKey) {
  try {
    await s3.send(new HeadObjectCommand({
      Bucket: bucket,
      Key: objectKey
    }));
    return true;
  } catch (e) {
    return false;
  }
}

function getID(){
  const hrTime = process.hrtime()
  const microTime = hrTime[0] * 1000000 + hrTime[1] / 1000
  return parseInt(microTime)
}