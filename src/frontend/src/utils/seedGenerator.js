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

  return `// Auto-generated Knex seed for Training Run #${run.id} (${run.name || 'Training Run'})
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

  const existingRun = await knex('tb_training_run').where('name', runData.name).first();
  if (existingRun) {
    await knex('tb_training_run').where('id', existingRun.id).update(dbPayload);
  } else {
    await knex('tb_training_run').insert(dbPayload);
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

  if (itemsToInsert.length > 0) {
    await knex('tb_experiment_benchmark').insert(itemsToInsert);
  }
};
`;
};

export const downloadExperimentSeed = (experiment) => {
  const source = buildExperimentSeedSource(experiment);
  const slug = toSlug(experiment.name, `experiment_${experiment.id}`);
  downloadJsFile(`seed_experiment_${slug}_${experiment.id}.js`, source);
};
