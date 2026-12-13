const toSlug = (text, fallback) =>
  String(text || fallback || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'item';

const downloadJsFile = (filename, content) => {
  const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const buildTrainingRunSeedSource = (run, fallbackModels = []) => {
  const modelIds = Array.isArray(run.model_ids) ? run.model_ids.map(Number) : [];
  const modelsConfig =
    Array.isArray(run.models_config) && run.models_config.length > 0
      ? run.models_config
      : fallbackModels
          .filter((m) => modelIds.includes(Number(m.id)))
          .map((m) => ({
            id: m.id,
            name: m.name,
            architecture: m.architecture,
            description: m.description || null,
            hyperparameters: m.hyperparameters || {}
          }));

  const modelsPayload = modelsConfig.map((m) => ({
    name: m.name,
    architecture: m.architecture,
    description: m.description || null,
    hyperparameters: m.hyperparameters || {},
    active: 1
  }));

  const runPayload = {
    name: run.name,
    dataset_source: run.dataset_source || (run.source_type === 'csv' ? 'uploaded_csv' : 'executions'),
    dataset_filename: run.dataset_filename || null,
    status: run.status || 'finished',
    current_step: run.current_step || 'Training completed',
    dataset_stats: run.dataset_summary || run.dataset_stats || {},
    preprocessing_config: run.preprocessing_config || {},
    results: run.results || null,
    logs: run.logs || null,
    error: run.error_message || run.error || null,
    started_at: run.started_at || null,
    finished_at: run.finished_at || null
  };

  const artifactsPayload = run.artifacts && typeof run.artifacts === 'object' ? run.artifacts : {};

  return `// Auto-generated Knex seed for Training Run #${run.id} (${run.name || 'Training Run'})
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

exports.seed = async function (knex) {
  const models = ${JSON.stringify(modelsPayload, null, 2)};
  const resolvedModelIds = [];

  for (const m of models) {
    const existingModel = await knex('tb_ml_model').where('name', m.name).first();
    const rowData = {
      name: m.name,
      architecture: m.architecture,
      description: m.description,
      hyperparameters: JSON.stringify(m.hyperparameters || {}),
      active: m.active
    };
    if (existingModel) {
      await knex('tb_ml_model').where('id', existingModel.id).update(rowData);
      resolvedModelIds.push(existingModel.id);
    } else {
      const [inserted] = await knex('tb_ml_model').insert(rowData).returning('id');
      resolvedModelIds.push(typeof inserted === 'object' ? inserted.id : inserted);
    }
  }

  const runData = ${JSON.stringify(runPayload, null, 2)};
  const artifacts = ${JSON.stringify(artifactsPayload)};

  const dbPayload = {
    name: runData.name,
    dataset_source: runData.dataset_source,
    dataset_filename: runData.dataset_filename,
    status: runData.status,
    current_step: runData.current_step,
    dataset_stats: JSON.stringify(runData.dataset_stats || {}),
    preprocessing_config: JSON.stringify(runData.preprocessing_config || {}),
    model_ids: JSON.stringify(resolvedModelIds),
    results: runData.results ? JSON.stringify(runData.results) : null,
    logs: runData.logs,
    error: runData.error,
    started_at: runData.started_at,
    finished_at: runData.finished_at
  };

  let newRunId;
  const existingRun = await knex('tb_training_run').where('name', runData.name).first();
  if (existingRun) {
    await knex('tb_training_run').where('id', existingRun.id).update(dbPayload);
    newRunId = existingRun.id;
  } else {
    const [insertedRun] = await knex('tb_training_run').insert(dbPayload).returning('id');
    newRunId = typeof insertedRun === 'object' ? insertedRun.id : insertedRun;
  }

  const baseTrainedRunsDir = process.env.TRAINED_RUNS_DIR || '/trained_runs';
  const targetArtifactDir = path.posix.join('/trained_runs', \`run_\${newRunId}\`);
  const targetFsDir = path.join(baseTrainedRunsDir, \`run_\${newRunId}\`);

  if (Object.keys(artifacts).length > 0) {
    fs.mkdirSync(targetFsDir, { recursive: true });
    for (const [relPath, b64] of Object.entries(artifacts)) {
      const safeRel = relPath.replace(/^(\\.\\.(\\/|\\\\|$))+/, '');
      const destPath = path.join(targetFsDir, safeRel);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const rawBuf = zlib.gunzipSync(Buffer.from(b64, 'base64'));
      fs.writeFileSync(destPath, rawBuf);
    }
  }

  // Remap artifact_dir inside results to match the newly seeded run ID
  if (runData.results && typeof runData.results === 'object') {
    const updatedResults = { ...runData.results, artifact_dir: targetArtifactDir };
    if (updatedResults.models && typeof updatedResults.models === 'object') {
      const remappedModels = {};
      for (const [mKey, mVal] of Object.entries(updatedResults.models)) {
        remappedModels[mKey] = mVal && typeof mVal === 'object'
          ? { ...mVal, artifact_dir: targetArtifactDir }
          : mVal;
      }
      updatedResults.models = remappedModels;
    }
    await knex('tb_training_run')
      .where('id', newRunId)
      .update({ results: JSON.stringify(updatedResults) });
  }
};
`;
};

export const downloadTrainingRunSeed = (run, fallbackModels = []) => {
  const source = buildTrainingRunSeedSource(run, fallbackModels);
  const slug = toSlug(run.name, `run_${run.id}`);
  downloadJsFile(`seed_training_${slug}_${run.id}.js`, source);
};

export const buildExperimentSeedSource = (experiment) => {
  const items = Array.isArray(experiment.items) ? experiment.items : [];
  const expPayload = {
    name: experiment.name,
    description: experiment.description || null,
    reprovision_between_repetitions: experiment.reprovision_between_repetitions ? 1 : 0,
    default_overrides: experiment.default_overrides || null,
    items: items.map((it, idx) => ({
      id_benchmark: Number(it.id_benchmark),
      position: it.position !== undefined ? Number(it.position) : idx,
      overrides: it.overrides || null
    }))
  };

  return `// Auto-generated Knex seed for Experiment #${experiment.id} (${experiment.name || 'Experiment'})
exports.seed = async function (knex) {
  const exp = ${JSON.stringify(expPayload, null, 2)};

  const expRow = {
    name: exp.name,
    description: exp.description,
    reprovision_between_repetitions: exp.reprovision_between_repetitions,
    default_overrides: exp.default_overrides ? JSON.stringify(exp.default_overrides) : null
  };

  let expId;
  const existing = await knex('tb_experiment').where('name', exp.name).first();
  if (existing) {
    await knex('tb_experiment').where('id', existing.id).update(expRow);
    expId = existing.id;
    await knex('tb_experiment_benchmark').where('id_experiment', expId).del();
  } else {
    const [inserted] = await knex('tb_experiment').insert(expRow).returning('id');
    expId = typeof inserted === 'object' ? inserted.id : inserted;
  }

  const benchmarkIds = exp.items.map((it) => it.id_benchmark);
  const existingBenchmarks = benchmarkIds.length
    ? await knex('tb_benchmark').whereIn('id', benchmarkIds).select('id')
    : [];
  const validIds = new Set(existingBenchmarks.map((b) => Number(b.id)));

  const itemsToInsert = exp.items
    .filter((it) => validIds.has(Number(it.id_benchmark)))
    .map((it, idx) => ({
      id_experiment: expId,
      id_benchmark: Number(it.id_benchmark),
      position: it.position !== undefined ? it.position : idx,
      overrides: it.overrides ? JSON.stringify(it.overrides) : null
    }));

  const expBenchmarkIdByBenchmarkId = {};
  if (itemsToInsert.length > 0) {
    const insertedExpBenchmarks = await knex('tb_experiment_benchmark')
      .insert(itemsToInsert)
      .returning(['id', 'id_benchmark']);
    for (const eb of insertedExpBenchmarks) {
      expBenchmarkIdByBenchmarkId[Number(eb.id_benchmark)] = eb.id;
    }
  }
};
`;
};

export const downloadExperimentSeed = (experiment) => {
  const source = buildExperimentSeedSource(experiment);
  const slug = toSlug(experiment.name, `experiment_${experiment.id}`);
  downloadJsFile(`seed_experiment_${slug}_${experiment.id}.js`, source);
};

export const buildExperimentRoundSeedSource = (exportData) => {
  const { experiment = {}, run = {}, executions = [] } = exportData || {};
  const expItems = Array.isArray(experiment.items) ? experiment.items : [];
  const runItems = Array.isArray(run.items) ? run.items : [];

  const expPayload = {
    name: experiment.name,
    description: experiment.description || null,
    reprovision_between_repetitions: experiment.reprovision_between_repetitions ? 1 : 0,
    default_overrides: experiment.default_overrides || null,
    items: expItems.map((it, idx) => ({
      id_benchmark: Number(it.id_benchmark),
      position: it.position !== undefined ? Number(it.position) : idx,
      overrides: it.overrides || null
    }))
  };

  const executionsPayload = executions.map((ex) => ({
    old_id: ex.id,
    id_benchmark: Number(ex.id_benchmark),
    date: ex.date || null,
    started_at: ex.started_at || null,
    finished_at: ex.finished_at || null,
    finished: ex.finished !== undefined ? Number(ex.finished) : 1,
    results: ex.results || null,
    partial_results: (ex.partial_results || []).map((pr) => ({
      concurrence: pr.concurrence !== undefined && pr.concurrence !== null && !Number.isNaN(Number(pr.concurrence)) ? Number(pr.concurrence) : 0,
      repetition: pr.repetition !== undefined && pr.repetition !== null ? String(pr.repetition) : '1',
      requests: pr.requests !== undefined && pr.requests !== null && !Number.isNaN(Number(pr.requests)) ? Number(pr.requests) : 0,
      worker_uuid: pr.worker_uuid || null,
      created_at: pr.created_at || new Date().toISOString(),
      results: pr.results || null
    }))
  }));

  const runPayload = {
    round_number: Number(run.round_number || 1),
    status: run.status || 'finished',
    current_step: run.current_step || null,
    error: run.error || null,
    started_at: run.started_at || null,
    finished_at: run.finished_at || null,
    items: runItems.map((ri) => ({
      id_benchmark: Number(ri.id_benchmark),
      old_execution_id: ri.id_benchmark_execution || null,
      status: ri.status || 'finished',
      message: ri.message || null,
      started_at: ri.started_at || null,
      finished_at: ri.finished_at || null
    }))
  };

  return `// Auto-generated Knex seed for Experiment #${experiment.id} (${experiment.name || 'Experiment'}) — Round #${runPayload.round_number}
exports.seed = async function (knex) {
  const exp = ${JSON.stringify(expPayload, null, 2)};
  const executionsData = ${JSON.stringify(executionsPayload, null, 2)};
  const runData = ${JSON.stringify(runPayload, null, 2)};

  const expRow = {
    name: exp.name,
    description: exp.description,
    reprovision_between_repetitions: exp.reprovision_between_repetitions,
    default_overrides: exp.default_overrides ? JSON.stringify(exp.default_overrides) : null
  };

  let expId;
  const existingExp = await knex('tb_experiment').where('name', exp.name).first();
  if (existingExp) {
    await knex('tb_experiment').where('id', existingExp.id).update(expRow);
    expId = existingExp.id;
    await knex('tb_experiment_benchmark').where('id_experiment', expId).del();
  } else {
    const [inserted] = await knex('tb_experiment').insert(expRow).returning('id');
    expId = typeof inserted === 'object' ? inserted.id : inserted;
  }

  const benchmarkIds = exp.items.map((it) => it.id_benchmark);
  const existingBenchmarks = benchmarkIds.length
    ? await knex('tb_benchmark').whereIn('id', benchmarkIds).select('id')
    : [];
  const validBmIds = new Set(existingBenchmarks.map((b) => Number(b.id)));

  const itemsToInsert = exp.items
    .filter((it) => validBmIds.has(Number(it.id_benchmark)))
    .map((it, idx) => ({
      id_experiment: expId,
      id_benchmark: Number(it.id_benchmark),
      position: it.position !== undefined ? it.position : idx,
      overrides: it.overrides ? JSON.stringify(it.overrides) : null
    }));

  const expBenchmarkIdByBenchmarkId = {};
  if (itemsToInsert.length > 0) {
    const insertedExpBenchmarks = await knex('tb_experiment_benchmark')
      .insert(itemsToInsert)
      .returning(['id', 'id_benchmark']);
    for (const eb of insertedExpBenchmarks) {
      expBenchmarkIdByBenchmarkId[Number(eb.id_benchmark)] = eb.id;
    }
  }

  // Insert linked benchmark executions and partial results
  const execIdMap = {};
  for (const ex of executionsData) {
    if (!validBmIds.has(Number(ex.id_benchmark))) continue;
    const [insertedEx] = await knex('tb_benchmark_execution')
      .insert({
        id_benchmark: Number(ex.id_benchmark),
        date: ex.date,
        started_at: ex.started_at,
        finished_at: ex.finished_at,
        finished: ex.finished,
        results: ex.results ? JSON.stringify(ex.results) : null
      })
      .returning('id');
    const newExecId = typeof insertedEx === 'object' ? insertedEx.id : insertedEx;
    execIdMap[ex.old_id] = newExecId;

    if (Array.isArray(ex.partial_results) && ex.partial_results.length > 0) {
      await knex('tb_benchmark_execution_partial_result').insert(
        ex.partial_results.map((pr) => ({
          id_benchmark_execution: newExecId,
          concurrence: pr.concurrence,
          repetition: pr.repetition,
          requests: pr.requests,
          worker_uuid: pr.worker_uuid,
          created_at: pr.created_at,
          results: pr.results ? JSON.stringify(pr.results) : null
        }))
      );
    }
  }

  // Upsert the experiment round and its items
  const existingRun = await knex('tb_experiment_run')
    .where({ id_experiment: expId, round_number: runData.round_number })
    .first();

  const runRow = {
    id_experiment: expId,
    round_number: runData.round_number,
    status: runData.status,
    current_step: runData.current_step,
    error: runData.error,
    started_at: runData.started_at,
    finished_at: runData.finished_at
  };

  let newRunId;
  if (existingRun) {
    await knex('tb_experiment_run').where('id', existingRun.id).update(runRow);
    newRunId = existingRun.id;
    await knex('tb_experiment_run_item').where('id_experiment_run', newRunId).del();
  } else {
    const [insertedRun] = await knex('tb_experiment_run').insert(runRow).returning('id');
    newRunId = typeof insertedRun === 'object' ? insertedRun.id : insertedRun;
  }

  const runItemsToInsert = runData.items
    .filter((ri) => validBmIds.has(Number(ri.id_benchmark)) && expBenchmarkIdByBenchmarkId[Number(ri.id_benchmark)])
    .map((ri) => ({
      id_experiment_run: newRunId,
      id_experiment_benchmark: expBenchmarkIdByBenchmarkId[Number(ri.id_benchmark)],
      id_benchmark: Number(ri.id_benchmark),
      id_benchmark_execution: ri.old_execution_id ? execIdMap[ri.old_execution_id] || null : null,
      status: ri.status,
      message: ri.message || null,
      started_at: ri.started_at,
      finished_at: ri.finished_at
    }));

  if (runItemsToInsert.length > 0) {
    await knex('tb_experiment_run_item').insert(runItemsToInsert);
  }
};
`;
};

export const downloadExperimentRoundSeed = (exportData) => {
  const source = buildExperimentRoundSeedSource(exportData);
  const exp = exportData?.experiment || {};
  const run = exportData?.run || {};
  const slug = toSlug(exp.name, `experiment_${exp.id || 'exp'}`);
  downloadJsFile(`seed_experiment_${slug}_round_${run.round_number || run.id}.js`, source);
};
