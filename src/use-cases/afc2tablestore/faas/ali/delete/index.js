/*
*   ___                            
*  / _ \ _ __ __ _ _ __ ___   __ _ 
* | | | | '__/ _` | '_ ` _ \ / _` |
* | |_| | | | (_| | | | | | | (_| |
*  \___/|_|  \__,_|_| |_| |_|\__,_|
*                        Framework
*/
'use strict';

const TableStore = require('tablestore');

// Instantiates a client
const ALICLOUD_ACCESS_KEY = process.env.ALICLOUD_ACCESS_KEY
const ALICLOUD_SECRET_KEY = process.env.ALICLOUD_SECRET_KEY
const ENDPOINT = process.env.ENDPOINT;
const INSTANCENAME = process.env.INSTANCENAME;
const TABLE_NAME = process.env.TABLE_NAME;
const Long = TableStore.Long;
var datastore = new TableStore.Client({
  accessKeyId: ALICLOUD_ACCESS_KEY,
  secretAccessKey: ALICLOUD_SECRET_KEY,
  endpoint: ENDPOINT,
  instancename: INSTANCENAME
});


const makeErrorObj = prop => {
  return new Error(
    `${prop} not provided. Make sure you have a "${prop.toLowerCase()}" property in your request`
  );
};


/**
 * Retrieves a record.
 *
 * @param {object} req request context.
 * @param {object} res response context.
 */
function parseEvent(rawEvent) {
  if (Buffer.isBuffer(rawEvent)) return JSON.parse(rawEvent.toString('utf8'));
  if (typeof rawEvent === 'string') return JSON.parse(rawEvent);
  return rawEvent || {};
}

exports.delete = async (rawEvent) => {
  const headers = { 'Content-Type': 'text/plain' };
  try {
    const req = parseEvent(rawEvent);
    const queries = req.queryParameters || req.queries || {};
    const id = queries['id'] ?? null;

    if (!id) {
      const err = makeErrorObj('id');
      console.error(err);
      return { statusCode: 400, headers, body: err.message };
    }

    var params = {
      tableName: TABLE_NAME,
      condition: new TableStore.Condition(TableStore.RowExistenceExpectation.IGNORE, null),
      primaryKey: [{ 'pk': Long.fromNumber(id) }]
    };

    await new Promise((resolve, reject) => {
      datastore.deleteRow(params, function (err, resData) {
        if (err) reject(err);
        else resolve(resData);
      });
    });

    return { statusCode: 200, headers, body: `Entity ${id} deleted.` };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: err.message };
  }
};