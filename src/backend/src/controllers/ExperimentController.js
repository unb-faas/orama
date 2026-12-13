const dao = require('../dao/ExperimentDAO');
const apis = require('../utils/apis');
const summary = require('../utils/summary');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buildQueryParams = (paramsObj) => {
  if (!paramsObj || typeof paramsObj !== 'object') return '';
  const pairs = Object.keys(paramsObj)
    .filter((k) => k !== 'null' && paramsObj[k] !== undefined && paramsObj[k] !== null && paramsObj[k] !== '')
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(paramsObj[k])}`);
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
};

const normalizeConcurrences = (val) => {
  if (Array.isArray(val)) return { list: val.map((n) => Number(n)) };
  if (val && Array.isArray(val.list)) return { list: val.list.map((n) => Number(n)) };
  return { list: [1] };
};

const mergeBenchmarkConfig = (benchmark, itemOverrides, experiment) => {
  const globalOv = (experiment && experiment.default_overrides) || {};
  const itemOv = itemOverrides || {};
  const ov = { ...globalOv, ...itemOv };

  const concurrences = normalizeConcurrences(
    ov.concurrences !== undefined ? ov.concurrences : benchmark.concurrences
  );

  const mergedParameters =
    ov.parameters !== undefined
      ? ov.parameters
      : benchmark.parameters
        ? { ...benchmark.parameters }
        : {};

  return {
    id: benchmark.id,
    id_usecase: benchmark.id_usecase,
    name: benchmark.name,
    concurrences,
    repetitions: ov.repetitions !== undefined ? Number(ov.repetitions) : Number(benchmark.repetitions),
    parameters: mergedParameters,
    activation_url:
      ov.activation_url !== undefined ? ov.activation_url : benchmark.activation_url,
    warm_up: ov.warm_up !== undefined ? Number(ov.warm_up) : Number(benchmark.warm_up),
    seconds_between_concurrences:
      ov.seconds_between_concurrences !== undefined
        ? Number(ov.seconds_between_concurrences)
        : Number(benchmark.seconds_between_concurrences || 0),
    seconds_between_concurrences_majored_by_concurrence:
      ov.seconds_between_concurrences_majored_by_concurrence !== undefined
        ? Number(ov.seconds_between_concurrences_majored_by_concurrence)
        : Number(benchmark.seconds_between_concurrences_majored_by_concurrence || 0),
    seconds_between_repetitions:
      ov.seconds_between_repetitions !== undefined
        ? Number(ov.seconds_between_repetitions)
        : Number(benchmark.seconds_between_repetitions || 0),
    timeout: ov.timeout !== undefined ? Number(ov.timeout) : Number(benchmark.timeout || 0),
    reprovision_between_repetitions:
      itemOv.reprovision_between_repetitions !== undefined
        ? Boolean(Number(itemOv.reprovision_between_repetitions))
        : Boolean(Number(experiment.reprovision_between_repetitions))
  };
};

module.exports = (app) => {
  const isRunStopped = async (runId) => {
    const run = await dao.getRunById(runId);
    return !run || run.status === 'stopped';
  };

  const getOrchestratorStatus = async (usecase) => {
    try {
      const resp = await apis.get(`status/${usecase.id}/${usecase.acronym}`, 'orchestrator');
      if (!resp || resp.status === 204 || !resp.data) {
        return { status: 0, status_desc: 'Not provisioned' };
      }
      return resp.data;
    } catch (err) {
      return { status: 0, status_desc: 'Not provisioned' };
    }
  };

  const getCredentialsStatusMap = async () => {
    const resp = await apis.get('credentials/status', 'orchestrator');
    return resp && resp.data ? resp.data : null;
  };

  const mapProviderToCredKey = (acronym) => {
    const k = String(acronym || '').trim().toLowerCase();
    if (k === 'alibaba') return 'ali';
    return k;
  };

  const validateItemsCredentials = async (items) => {
    const credStatus = await getCredentialsStatusMap();
    if (!credStatus) return null;

    const missingProblems = [];
    const checkedProviders = new Set();
    for (const item of items) {
      if (parseInt(item.usecase_provisionable, 10) !== 1) continue;
      const key = mapProviderToCredKey(item.provider_acronym);
      if (checkedProviders.has(key)) continue;
      checkedProviders.add(key);

      const info = credStatus[key];
      if (info && !info.configured) {
        missingProblems.push(`${info.label}: ${(info.missing || []).join(', ')}`);
      }
    }

    if (missingProblems.length > 0) {
      return `Missing credentials — ${missingProblems.join(' | ')}. Configure them in src/.env before running.`;
    }
    return null;
  };

  const provisionUseCase = async (usecase, runId) => {
    if (parseInt(usecase.provisionable, 10) !== 1) {
      return usecase;
    }

    const qs = buildQueryParams(usecase.parameters);
    const provResp = await apis.get(`provision/${usecase.id}/${usecase.acronym}${qs}`, 'orchestrator');
    if (!provResp || provResp.status >= 400) {
      throw new Error(provResp?.data?.error || `Provision request failed for ${usecase.acronym} (check provider credentials and orchestrator logs)`);
    }

    const maxPolls = 540; // up to 45 minutes
    for (let i = 0; i < maxPolls; i++) {
      if (await isRunStopped(runId)) {
        throw new Error('Experiment run stopped by user during provisioning');
      }
      await sleep(5000);
      const st = await getOrchestratorStatus(usecase);
      if (Number(st.status) === 5) {
        throw new Error(st.provision_error || 'Terraform provision failed');
      }
      if (Number(st.status) === 2) {
        // Wait briefly if orchestrator is still persisting URLs to backend
        for (let u = 0; u < 6; u++) {
          const fresh = await app.controllers.UseCaseController.get({ params: { id: usecase.id } });
          if (fresh && fresh.urls && Object.keys(fresh.urls).length > 0) {
            return fresh;
          }
          await sleep(1500);
        }
        return app.controllers.UseCaseController.get({ params: { id: usecase.id } });
      }
    }
    throw new Error(`Timed out waiting for provision of ${usecase.acronym}`);
  };

  const unprovisionUseCase = async (usecase) => {
    if (parseInt(usecase.provisionable, 10) !== 1) {
      return;
    }

    const qs = buildQueryParams(usecase.parameters);
    await apis.get(`unprovision/${usecase.id}/${usecase.acronym}${qs}`, 'orchestrator');

    const maxPolls = 540; // up to 45 minutes
    for (let i = 0; i < maxPolls; i++) {
      await sleep(5000);
      const st = await getOrchestratorStatus(usecase);
      if (Number(st.status) === 6) {
        throw new Error(st.unprovision_error || 'Terraform unprovision failed');
      }
      if (Number(st.status) === 4 || Number(st.status) === 0) {
        return;
      }
    }
    throw new Error(`Timed out waiting for unprovision of ${usecase.acronym}`);
  };

  const buildScheduleParameters = (usecase, config, executionId) => {
    const usecaseProviders = Object.keys(usecase.urls || {});
    const provider = usecaseProviders[0];
    if (!provider || !usecase.urls[provider]) {
      throw new Error(`No provisioned URLs found for usecase ${usecase.acronym}`);
    }
    const fullUrl = usecase.urls[provider][config.activation_url];
    if (!fullUrl) {
      throw new Error(
        `Activation URL "${config.activation_url}" not found in provisioned URLs for ${usecase.acronym}`
      );
    }

    const url = fullUrl.split('//')[1].split('/')[0];
    const protocol = fullUrl.split('://')[0];
    let urlPath = fullUrl.replace(protocol, '').replace('://', '').replace(url, '');
    urlPath = urlPath || 'default';

    const body = Object.assign({}, config.parameters || {});
    return {
      ...body,
      activation_url: config.activation_url,
      url_path: urlPath,
      provider,
      protocol,
      id: executionId,
      url,
      wait: 1,
      body
    };
  };

  const runWarmupIfEnabled = async (config, scheduleParams, executionId) => {
    if (parseInt(config.warm_up, 10) !== 1) return;
    const warmupParams = {
      ...scheduleParams,
      repetition: 'warmup',
      concurrence: 1
    };
    await app.controllers.WorkerSchedulerController.schedule(warmupParams).catch(async () => {
      await app.controllers.BenchmarkExecutionController.update({
        params: { id: executionId },
        body: { finished: -1 }
      });
    });
  };

  const runSingleRepetition = async (config, scheduleParams, executionId, repetition, runId) => {
    for (const rawConc of config.concurrences.list) {
      if (await isRunStopped(runId)) return;
      const concurrence = Number(rawConc);
      const be = await app.controllers.BenchmarkExecutionController.get({
        params: { id: executionId }
      });
      if (parseInt(be.finished, 10) !== 0) return;

      const stepParams = {
        ...scheduleParams,
        repetition,
        concurrence,
        timeout: config.timeout * 1000
      };

      await app.controllers.WorkerSchedulerController.schedule(stepParams).catch(async () => {
        await app.controllers.BenchmarkExecutionController.update({
          params: { id: executionId },
          body: { finished: -1 }
        });
      });

      if (config.seconds_between_concurrences) {
        let waitTime = config.seconds_between_concurrences;
        if (parseInt(config.seconds_between_concurrences_majored_by_concurrence, 10) === 1) {
          waitTime *= concurrence;
        }
        await sleep(waitTime * 1000);
      }
    }
  };

  const executeExperimentItem = async ({
    experiment,
    item,
    runId,
    runItemId,
    itemIndex,
    totalItems
  }) => {
    const benchmark = await app.controllers.BenchmarkController.get({
      params: { id: item.id_benchmark }
    });
    let usecase = await app.controllers.UseCaseController.get({
      params: { id: benchmark.id_usecase }
    });
    const config = mergeBenchmarkConfig(benchmark, item.overrides, experiment);

    await dao.updateRunItem(runItemId, {
      status: 'running',
      started_at: new Date().toISOString(),
      message: null
    });

    const createExec = await app.controllers.BenchmarkExecutionController.create({
      body: {
        id_benchmark: benchmark.id,
        results: {},
        started_at: new Date().toISOString()
      }
    });
    const executionId = createExec[0];
    await dao.updateRunItem(runItemId, { id_benchmark_execution: executionId });

    let provisioned = false;

    try {
      if (config.reprovision_between_repetitions) {
        for (let rep = 1; rep <= config.repetitions; rep++) {
          if (await isRunStopped(runId)) break;

          await dao.updateRun(runId, {
            current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Provisioning (rep ${rep}/${config.repetitions})`
          });
          await dao.updateRunItem(runItemId, {
            status: rep === 1 ? 'provisioning' : 'reprovisioning'
          });
          usecase = await provisionUseCase(usecase, runId);
          provisioned = true;

          const scheduleParams = buildScheduleParameters(usecase, config, executionId);

          await dao.updateRun(runId, {
            current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Running rep ${rep}/${config.repetitions}`
          });
          await dao.updateRunItem(runItemId, { status: 'running' });
          await runWarmupIfEnabled(config, scheduleParams, executionId);
          await runSingleRepetition(config, scheduleParams, executionId, rep, runId);

          await dao.updateRun(runId, {
            current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Unprovisioning (rep ${rep}/${config.repetitions})`
          });
          await dao.updateRunItem(runItemId, { status: 'unprovisioning' });
          await unprovisionUseCase(usecase);
          provisioned = false;

          if (config.seconds_between_repetitions && rep < config.repetitions) {
            await sleep(config.seconds_between_repetitions * 1000);
          }
        }
      } else {
        await dao.updateRun(runId, {
          current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Provisioning ${usecase.acronym}`
        });
        await dao.updateRunItem(runItemId, { status: 'provisioning' });
        usecase = await provisionUseCase(usecase, runId);
        provisioned = true;

        const scheduleParams = buildScheduleParameters(usecase, config, executionId);

        await dao.updateRun(runId, {
          current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Running (${config.repetitions} reps)`
        });
        await dao.updateRunItem(runItemId, { status: 'running' });
        await runWarmupIfEnabled(config, scheduleParams, executionId);

        for (let rep = 1; rep <= config.repetitions; rep++) {
          if (await isRunStopped(runId)) break;
          await dao.updateRun(runId, {
            current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Running rep ${rep}/${config.repetitions}`
          });
          await runSingleRepetition(config, scheduleParams, executionId, rep, runId);
          if (config.seconds_between_repetitions && rep < config.repetitions) {
            await sleep(config.seconds_between_repetitions * 1000);
          }
        }

        await dao.updateRun(runId, {
          current_step: `[${itemIndex}/${totalItems}] ${benchmark.name}: Unprovisioning ${usecase.acronym}`
        });
        await dao.updateRunItem(runItemId, { status: 'unprovisioning' });
        await unprovisionUseCase(usecase);
        provisioned = false;
      }

      // Consolidate benchmark execution summary
      const benchmarkExecution = await app.controllers.BenchmarkExecutionController.get({
        params: { id: executionId }
      });
      if (benchmarkExecution && benchmarkExecution.results) {
        benchmarkExecution.results.summary = summary.generate(benchmarkExecution.results);
        if (parseInt(benchmarkExecution.finished, 10) === 0) {
          await app.controllers.BenchmarkExecutionController.update({
            params: { id: executionId },
            body: {
              id_benchmark: benchmark.id,
              results: benchmarkExecution.results,
              finished_at: new Date().toISOString(),
              finished: 1
            }
          });
        }
      }

      const stopped = await isRunStopped(runId);
      await dao.updateRunItem(runItemId, {
        status: stopped ? 'stopped' : 'finished',
        finished_at: new Date().toISOString()
      });
    } catch (err) {
      if (provisioned) {
        try {
          await unprovisionUseCase(usecase);
        } catch (cleanupErr) {
          console.error('Experiment cleanup unprovision error:', cleanupErr.message);
        }
      }
      await app.controllers.BenchmarkExecutionController.update({
        params: { id: executionId },
        body: { finished: -1, finished_at: new Date().toISOString() }
      }).catch(() => {});
      await dao.updateRunItem(runItemId, {
        status: 'error',
        message: err.message,
        finished_at: new Date().toISOString()
      });
      throw err;
    }
  };

  const get = async (req, res) => {
    try {
      const { id } = req.params;
      const result = await dao.getById(id);
      const statusCode = Object.keys(result).length === 0 ? 404 : 200;
      return res ? res.status(statusCode).json(result) : result;
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const list = async (req, res) => {
    try {
      const result = await dao.getPage(req.query);
      return res ? res.json(result) : result;
    } catch (error) {
      return res ? res.status(500).json(`Error: ${error}`) : `Error: ${error}`;
    }
  };

  const create = async (req, res) => {
    try {
      const result = await dao.create(req.body);
      return res.json(result);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const update = async (req, res) => {
    try {
      const { id } = req.params;
      const result = await dao.update(id, req.body);
      const statusCode = !result ? 404 : 200;
      return res ? res.status(statusCode).json(result) : result;
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const remove = async (req, res) => {
    try {
      const { id } = req.params;
      const result = await dao.remove(id);
      const statusCode = !result ? 404 : 200;
      return res ? res.status(statusCode).json(result) : result;
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const play = async (req, res) => {
    try {
      const { id } = req.params;
      const experiment = await dao.getById(id);
      if (!experiment || !experiment.id) {
        return res.status(404).json({ error: 'Experiment not found' });
      }
      if (!experiment.items || experiment.items.length === 0) {
        return res.status(400).json({ error: 'Experiment has no benchmarks configured' });
      }

      const credError = await validateItemsCredentials(experiment.items);
      if (credError) {
        return res.status(400).json({ error: credError });
      }

      const { runId, roundNumber, runItems } = await dao.createRun(experiment.id, experiment.items);

      // Run sequentially in background
      (async () => {
        try {
          for (let idx = 0; idx < experiment.items.length; idx++) {
            if (await isRunStopped(runId)) break;
            const item = experiment.items[idx];
            const runItem = runItems[idx];
            await executeExperimentItem({
              experiment,
              item,
              runId,
              runItemId: runItem.id,
              itemIndex: idx + 1,
              totalItems: experiment.items.length
            });
          }
          const stopped = await isRunStopped(runId);
          await dao.updateRun(runId, {
            status: stopped ? 'stopped' : 'finished',
            current_step: stopped ? 'Stopped' : 'Completed',
            finished_at: new Date().toISOString()
          });
        } catch (err) {
          await dao.updateRun(runId, {
            status: 'error',
            error: err.message,
            current_step: `Error: ${err.message}`,
            finished_at: new Date().toISOString()
          });
        }
      })();

      return res.status(200).json({ ok: 'Started', runId, roundNumber });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const playItem = async (req, res) => {
    try {
      const { id, itemId } = req.params;
      const experiment = await dao.getById(id);
      if (!experiment || !experiment.id) {
        return res.status(404).json({ error: 'Experiment not found' });
      }
      const item = (experiment.items || []).find((it) => String(it.id) === String(itemId));
      if (!item) {
        return res.status(404).json({ error: 'Experiment benchmark item not found' });
      }

      const credError = await validateItemsCredentials([item]);
      if (credError) {
        return res.status(400).json({ error: credError });
      }

      const { runId, roundNumber, runItems } = await dao.createRun(experiment.id, [item]);
      const runItem = runItems[0];

      (async () => {
        try {
          await executeExperimentItem({
            experiment,
            item,
            runId,
            runItemId: runItem.id,
            itemIndex: 1,
            totalItems: 1
          });
          const stopped = await isRunStopped(runId);
          await dao.updateRun(runId, {
            status: stopped ? 'stopped' : 'finished',
            current_step: stopped ? 'Stopped' : 'Completed',
            finished_at: new Date().toISOString()
          });
        } catch (err) {
          await dao.updateRun(runId, {
            status: 'error',
            error: err.message,
            current_step: `Error: ${err.message}`,
            finished_at: new Date().toISOString()
          });
        }
      })();

      return res.status(200).json({ ok: 'Started', runId, roundNumber });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const stopRun = async (req, res) => {
    try {
      const { runId } = req.params;
      const run = await dao.getRunById(runId);
      if (!run) {
        return res.status(404).json({ error: 'Experiment run not found' });
      }
      await dao.updateRun(runId, {
        status: 'stopped',
        current_step: 'Stopped by user',
        finished_at: new Date().toISOString()
      });
      return res.status(200).json({ ok: 'Stopped' });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const removeRun = async (req, res) => {
    try {
      const { runId } = req.params;
      const result = await dao.deleteRun(runId);
      const statusCode = !result ? 404 : 200;
      return res.status(statusCode).json(result);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const exportRun = async (req, res) => {
    try {
      const { runId } = req.params;
      const data = await dao.getRunExportData(runId);
      if (!data) {
        return res.status(404).json({ error: 'Experiment run not found' });
      }
      return res.status(200).json(data);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  return {
    get,
    list,
    create,
    update,
    remove,
    play,
    playItem,
    stopRun,
    removeRun,
    exportRun
  };
};
