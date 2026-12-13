/*
*   ___                            
*  / _ \ _ __ __ _ _ __ ___   __ _ 
* | | | | '__/ _` | '_ ` _ \ / _` |
* | |_| | | | (_| | | | | | | (_| |
*  \___/|_|  \__,_|_| |_| |_|\__,_|
*                        Framework
*/

const processResponse = require('./process-response.js');
const IS_CORS = true;

function parseEvent(rawEvent) {
  if (Buffer.isBuffer(rawEvent)) {
    return JSON.parse(rawEvent.toString('utf8'));
  }
  if (typeof rawEvent === 'string') {
    return JSON.parse(rawEvent);
  }
  return rawEvent || {};
}

exports.handler = async (rawEvent) => {
  const req = parseEvent(rawEvent);
  const queries = req.queryParameters || req.queries || {};
  let a = queries['a'] ?? null;
  let b = queries['b'] ?? null;
  let operation = queries['operation'] ?? null;
  let errorResponse = []
  if (a == null) {
    errorResponse.push("Error: parameter a is missing")
  }

  if (b == null) {
    errorResponse.push("Error: parameter b is missing")
  }

  if (operation == null) {
    errorResponse.push("Error: parameter operation is missing")
  } else {
    if (operation !== "addition" && operation !== "subtraction" && operation !== "multiplication" && operation !== "division") {
      errorResponse.push(`Error: operation ${operation} is not permited`)
    }
  }

  if (errorResponse.length) {
    return processResponse(IS_CORS, { errors: errorResponse }, 500);
  }

  try {
    let result = null
    switch (operation) {
      case "addition":
        result = parseFloat(a) + parseFloat(b)
        break;

      case "subtraction":
        result = parseFloat(a) - parseFloat(b)
        break;

      case "multiplication":
        result = parseFloat(a) * parseFloat(b)
        break;

      case "division":
        result = (parseFloat(b) !== 0) ? parseFloat(a) / parseFloat(b) : 0
        break;

      default:
        break;
    }
    return processResponse(true, { operation: operation, a: a, b: b, result: result }, null);
  } catch (error) {
    let errorResponse = `Error: ${error}`
    console.log(error);
    return processResponse(IS_CORS, errorResponse, 500);
  }
};