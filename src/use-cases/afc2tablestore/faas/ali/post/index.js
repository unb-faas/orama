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
 * Creates and/or updates a record.
 *
 * @param {object} req request context.
 * @param {object} req.body The request body to save to cloud datastore, e.g. {"description":"Buy milk"}
 * @param {object} res response context.
 */
function parseEvent(rawEvent) {
  if (Buffer.isBuffer(rawEvent)) return JSON.parse(rawEvent.toString('utf8'));
  if (typeof rawEvent === 'string') return JSON.parse(rawEvent);
  return rawEvent || {};
}

exports.post = async (rawEvent) => {
  const headers = { 'Content-Type': 'text/plain' };
  const req = parseEvent(rawEvent);
  const rawBody = req.isBase64Encoded && req.body
    ? Buffer.from(req.body, 'base64').toString('utf8')
    : req.body;

  // The value contains a JSON document representing the entity we want to save
  if (!rawBody) {
    const err = makeErrorObj('body');
    console.error(err);
    return { statusCode: 400, headers, body: err.message };
  }

  try {
    var key = getID();
    var params = {
      tableName: TABLE_NAME,
      condition: new TableStore.Condition(TableStore.RowExistenceExpectation.EXPECT_NOT_EXIST, null),
      primaryKey: [{ 'pk': Long.fromNumber(key) }],
      attributeColumns: [
        { 'data': JSON.stringify(JSON.parse(rawBody)) }
      ],
      returnContent: { returnType: TableStore.ReturnType.Primarykey }
    };

    const data = await new Promise((resolve, reject) => {
      datastore.putRow(params, function (err, resData) {
        if (err) reject(err);
        else resolve(resData);
      });
    });

    return { statusCode: 200, headers, body: `Entity ${data.row.primaryKey[0].value.toNumber()} saved.` };
  } catch (err) {
    console.error(new Error(err.message));
    return { statusCode: 500, headers, body: err.message };
  }

  function getID() {
    const hrTime = process.hrtime();
    const microTime = Long.fromNumber(hrTime[0] * 1000000 + hrTime[1] / 1000);
    return parseInt(microTime);
  }
};
