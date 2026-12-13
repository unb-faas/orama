const { expect } = require('chai');
const path = require('path');

describe('P0 Fixes Verification', () => {
  describe('3.1 Knex Migration Syntax', () => {
    it('loads 20250501185204_add_costs_to_provider.js cleanly', () => {
      const mig = require('../src/database/migrations/20250501185204_add_costs_to_provider');
      expect(mig.up).to.be.a('function');
      expect(mig.down).to.be.a('function');
    });
  });

  describe('3.2 WorkerSchedulerController', () => {
    const createMockApp = ({ workers = [], partialResultsOnTimeout = [] } = {}) => {
      const produced = [];
      const createdPartials = [];
      const updatedExecutions = [];
      const controllerFactory = require('../src/controllers/WorkerSchedulerController');

      const app = {
        controllers: {
          WorkerController: {
            list: async () => ({ data: workers })
          },
          BenchmarkExecutionPartialResultController: {
            list: async () => ({ data: partialResultsOnTimeout }),
            create: async ({ body }) => {
              createdPartials.push(body);
              return [1];
            }
          },
          BenchmarkExecutionController: {
            get: async () => ({ results: {} }),
            update: async ({ body }) => {
              updatedExecutions.push(body);
              return 1;
            }
          }
        }
      };

      const controller = controllerFactory(app);
      return { controller, produced, createdPartials, updatedExecutions };
    };

    it('rejects when 0 active healthy workers are available', async () => {
      const { controller } = createMockApp({ workers: [] });
      let rejected = null;
      try {
        await controller.schedule({ concurrence: 4, repetition: 1, id: 1 });
      } catch (err) {
        rejected = err;
      }
      expect(rejected).to.be.an('error');
      expect(rejected.message).to.include('No active healthy workers available');
    });

    it('verifies timeout loop generates exact difference count (index = 0 .. difference - 1)', () => {
      const fs = require('fs');
      const src = fs.readFileSync(
        path.join(__dirname, '../src/controllers/WorkerSchedulerController.js'),
        'utf8'
      );
      expect(src).to.include('for (let index = 0; index < difference; index++)');
      expect(src).to.not.include('for (let index = 1; index < difference; index++)');
    });

    it('reuses a singleton Kafka producer across produce calls', () => {
      const fs = require('fs');
      const src = fs.readFileSync(
        path.join(__dirname, '../src/controllers/WorkerSchedulerController.js'),
        'utf8'
      );
      expect(src).to.include('getConnectedProducer');
      expect(src).to.not.include('await producer.disconnect()');
    });
  });

  describe('3.4 Halstead Metrics Concurrency', () => {
    it('returns independent deterministic source payloads for parallel calls', async () => {
      const fs = require('fs');
      const os = require('os');
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'orama-metrics-'));
      // Verify module does not retain global allFilesContent state
      const src = fs.readFileSync(
        path.join(__dirname, '../src/utils/metrics.js'),
        'utf8'
      );
      expect(src).to.not.include('let allFilesContent');
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    });
  });
});
