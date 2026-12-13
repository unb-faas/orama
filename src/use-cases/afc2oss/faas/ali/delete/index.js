/*
*   ___                            
*  / _ \ _ __ __ _ _ __ ___   __ _ 
* | | | | '__/ _` | '_ ` _ \ / _` |
* | |_| | | | (_| | | | | | | (_| |
*  \___/|_|  \__,_|_| |_| |_|\__,_|
*                        Framework
*/

'use strict'

const OSS = require('ali-oss')
const fs = require('fs')
const BUCKET_NAME = process.env.MAIN_BUCKET
const ALICLOUD_ACCESS_KEY = process.env.ALICLOUD_ACCESS_KEY
const ALICLOUD_SECRET_KEY = process.env.ALICLOUD_SECRET_KEY
const REGION = process.env.REGION
const MAX_ATTEMPTS = 1000

function parseEvent(rawEvent) {
  if (Buffer.isBuffer(rawEvent)) return JSON.parse(rawEvent.toString('utf8'));
  if (typeof rawEvent === 'string') return JSON.parse(rawEvent);
  return rawEvent || {};
}

exports.delete = async (rawEvent) => {
  const jsonHeaders = { 'Content-Type': 'application/json' };
  try {
    const request = parseEvent(rawEvent);
    const queries = request.queryParameters || request.queries || {};
    const id = queries['id'] ?? null;
    if (id) {
      const objectKey = String(id).endsWith('.json') ? String(id) : `${id}.json`;
      const fileDeletationResult = await deleteFileFromCloudStorage(objectKey);
      if (fileDeletationResult.result) {
        return { statusCode: 200, headers: jsonHeaders, body: `{"result":"id ${id} was removed"}` };
      } else {
        return { statusCode: 500, headers: jsonHeaders, body: String(fileDeletationResult.message) };
      }
    } else {
      return { statusCode: 400, headers: jsonHeaders, body: `{"error":"missing id on your request"}` };
    }
  } catch (err) {
    console.error(new Error(err.message));
    return { statusCode: 500, headers: jsonHeaders, body: err.message };
  }
  
  function deleteFileFromCloudStorage(fileName) {
    return new Promise((resolve, reject) => { 
      const storage = new OSS({
        accessKeyId: ALICLOUD_ACCESS_KEY,
        accessKeySecret: ALICLOUD_SECRET_KEY,
        bucket: BUCKET_NAME,
        region: "oss-" + REGION + "-internal",
        dir: "/",
      })
      async function deleteFile() {
        return await storage.delete(fileName)
      }
      deleteFile().catch(e=>reject({result:false,message:e}))
                  .then(response=>resolve({result:true,message:response}))
    })
  }

}