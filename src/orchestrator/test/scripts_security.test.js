const assert = require('assert');
const execShell = require('../src/utils/execShell');
const scriptsFactory = require('../src/controllers/ScriptsController');

const makeRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
  return res;
};

async function run() {
  const calls = [];
  const origCmd = execShell.command;
  execShell.command = async (cmd, params, bool, extraEnv) => {
    calls.push({ cmd, params, bool, extraEnv });
    return true;
  };

  const controller = scriptsFactory({});

  // 1. Invalid usecase returns 400
  const r1 = makeRes();
  await controller.provision({ params: { id: '1', usecase: '../etc' }, query: {} }, r1);
  assert.strictEqual(r1.statusCode, 400);

  // 2. Invalid id returns 400
  const r2 = makeRes();
  await controller.unprovision({ params: { id: '1;rm', usecase: 'lambdacalc' }, query: {} }, r2);
  assert.strictEqual(r2.statusCode, 400);

  // 3. Invalid TF_VAR query key returns 400
  const r3 = makeRes();
  await controller.provision(
    { params: { id: '1', usecase: 'lambdacalc' }, query: { 'bad;key': '1' } },
    r3
  );
  assert.strictEqual(r3.statusCode, 400);

  // 4. Valid query key passes TF_VAR_<name> via env (not shell string)
  calls.length = 0;
  const r4 = makeRes();
  await controller.unprovision(
    { params: { id: '1', usecase: 'lambdacalc' }, query: { region: 'us-east-1' } },
    r4
  );
  assert.strictEqual(r4.statusCode, 200);
  const unprovCall = calls.find((c) => c.cmd.endsWith('/unprovision.sh'));
  assert.ok(unprovCall, 'expected unprovision.sh call');
  assert.deepStrictEqual(unprovCall.params, ['1', 'lambdacalc']);
  assert.deepStrictEqual(unprovCall.extraEnv, { TF_VAR_region: 'us-east-1' });

  execShell.command = origCmd;
  console.log('All orchestrator security checks passed.');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
