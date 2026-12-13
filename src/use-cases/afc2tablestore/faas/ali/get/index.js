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

exports.get = async (rawEvent) => {
  const headers = { 'Content-Type': 'application/json' };
  try {
    const req = parseEvent(rawEvent);
    const queries = req.queryParameters || req.queries || {};
    const id = queries['id'] ?? null;

    if (id) {
      const getRowParams = {
        tableName: TABLE_NAME,
        primaryKey: [{ 'pk': Long.fromString(String(id)) }],
        maxVersions: 1
      };
      const rowData = await new Promise((resolve, reject) => {
        datastore.getRow(getRowParams, function (err, resData) {
          if (err) reject(err);
          else resolve(resData);
        });
      });
      if (!rowData || !rowData.row || !rowData.row.primaryKey) {
        return { statusCode: 404, headers, body: JSON.stringify({ error: `Entity ${id} not found` }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify(rowData.row) };
    }

    const limit = parseInt(queries['limit'] ?? 10, 10);
    const startPK = queries['startPK'] ?? '0';
    var params = {
      tableName: TABLE_NAME,
      direction: TableStore.Direction.FORWARD,
      maxVersions: 10,
      inclusiveStartPrimaryKey: [{ "pk": Long.fromString(String(startPK)) }],
      exclusiveEndPrimaryKey: [{ "pk": TableStore.INF_MAX }],
      limit: limit
    };

    const data = await new Promise((resolve, reject) => {
      datastore.getRange(params, function (err, resData) {
        if (err) reject(err);
        else resolve(resData);
      });
    });

    return { statusCode: 200, headers, body: JSON.stringify(data.rows) || '' };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, headers, body: err.message };
  }
};