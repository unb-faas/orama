module.exports = (isCors, body, statusCode) => {
  const status = statusCode || (body ? 200 : 204);
  const headers = {
    'Content-Type': 'application/json'
  };
  if (isCors) {
    headers['Access-Control-Allow-Headers'] = 'Content-Type,Authorization';
    headers['Access-Control-Allow-Methods'] = 'OPTIONS,GET';
    headers['Access-Control-Allow-Origin'] = '*';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return {
    statusCode: status,
    headers,
    body: JSON.stringify(body) || ''
  };
};
