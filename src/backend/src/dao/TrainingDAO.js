const conn = require('../database/connection');
const paginationUtils = require('../utils/pagination');
const metrics = require('../utils/metrics');

const inferInputLevel = (benchmarkName = '', params = {}) => {
  const name = String(benchmarkName || '').toLowerCase();
  if (name.includes('high')) return 'high';
  if (name.includes('medium')) return 'medium';
  if (name.includes('low')) return 'low';
  if (params && typeof params === 'object') {
    if (params.input_level) return String(params.input_level).toLowerCase();
  }
  return 'medium';
};

// -------------------- ML Models --------------------

const listModels = async (queryParams = {}) => {
  const pagination = paginationUtils.extractPagination(queryParams);
  let query = conn('tb_ml_model as m');

  if (queryParams.active !== undefined && queryParams.active !== '') {
    query = query.andWhere('m.active', '=', Number(queryParams.active));
  }
  if (queryParams.architecture) {
    query = query.andWhere('m.architecture', '=', queryParams.architecture);
  }
  if (queryParams.search) {
    query = query.andWhere((qb) => {
      qb.where('m.name', 'ilike', `%${queryParams.search}%`)
        .orWhere('m.architecture', 'ilike', `%${queryParams.search}%`);
    });
  }

  const totalQuery = await query.clone().count('m.id as total');
  const total = Number(totalQuery[0]?.total || 0);

  const data = await query
    .select('*')
    .orderBy('m.id', 'asc')
    .limit(pagination.size)
    .offset(pagination.offset);

  return { total, count: data.length, data };
};

const getModelById = async (id) => {
  const rows = await conn('tb_ml_model').where('id', id);
  return rows[0] || {};
};

const createModel = async (payload) => {
  const [inserted] = await conn('tb_ml_model')
    .insert({
      name: payload.name,
      architecture: payload.architecture,
      description: payload.description || null,
      hyperparameters: JSON.stringify(payload.hyperparameters || {}),
      active: payload.active !== undefined ? Number(payload.active) : 1
    })
    .returning('*');
  return inserted;
};

const updateModel = async (id, payload) => {
  const updateData = {};
  if (payload.name !== undefined) updateData.name = payload.name;
  if (payload.architecture !== undefined) updateData.architecture = payload.architecture;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.hyperparameters !== undefined) {
    updateData.hyperparameters = JSON.stringify(payload.hyperparameters || {});
  }
  if (payload.active !== undefined) updateData.active = Number(payload.active);

  const [updated] = await conn('tb_ml_model')
    .where('id', id)
    .update(updateData)
    .returning('*');
  return updated || null;
};

const removeModel = async (id) => {
  return conn('tb_ml_model').where('id', id).del();
};

// -------------------- Training Runs --------------------

const formatRunRow = (row) => {
  if (!row || !row.id) return row;
  return {
    ...row,
    source_type: row.dataset_source === 'uploaded_csv' ? 'csv' : 'system',
    dataset_summary: row.dataset_stats || {},
    error_message: row.error || null,
    artifact_dir: row.results?.artifact_dir || `/trained_runs/run_${row.id}`
  };
};

const listRuns = async (queryParams = {}) => {
  const pagination = paginationUtils.extractPagination(queryParams);
  let query = conn('tb_training_run as r');

  if (queryParams.status) {
    query = query.andWhere('r.status', '=', queryParams.status);
  }
  if (queryParams.source_type) {
    const mapped = queryParams.source_type === 'csv' ? 'uploaded_csv' : 'executions';
    query = query.andWhere('r.dataset_source', '=', mapped);
  }
  if (queryParams.search) {
    query = query.andWhere('r.name', 'ilike', `%${queryParams.search}%`);
  }

  const totalQuery = await query.clone().count('r.id as total');
  const total = Number(totalQuery[0]?.total || 0);

  const rows = await query
    .select('*')
    .orderBy('r.id', 'desc')
    .limit(pagination.size)
    .offset(pagination.offset);

  const data = rows.map(formatRunRow);
  return { total, count: data.length, data };
};

const getRunById = async (id) => {
  const rows = await conn('tb_training_run').where('id', id);
  return rows[0] ? formatRunRow(rows[0]) : {};
};

const createRun = async (payload) => {
  const [inserted] = await conn('tb_training_run')
    .insert({
      name: payload.name,
      dataset_source: payload.source_type === 'csv' ? 'uploaded_csv' : 'executions',
      dataset_filename: payload.dataset_filename || null,
      status: payload.status || 'pending',
      current_step: payload.current_step || 'Queued',
      dataset_stats: JSON.stringify(payload.dataset_summary || {}),
      preprocessing_config: JSON.stringify(payload.preprocessing_config || {}),
      model_ids: JSON.stringify(payload.model_ids || []),
      results: payload.results ? JSON.stringify(payload.results) : null,
      logs: payload.logs || null,
      error: payload.error_message || null
    })
    .returning('*');
  return formatRunRow(inserted);
};

const updateRun = async (id, payload) => {
  const updateData = {};
  if (payload.status !== undefined) updateData.status = payload.status;
  if (payload.current_step !== undefined) updateData.current_step = payload.current_step;
  if (payload.dataset_summary !== undefined) {
    updateData.dataset_stats = JSON.stringify(payload.dataset_summary);
  }
  if (payload.results !== undefined) {
    updateData.results = payload.results ? JSON.stringify(payload.results) : null;
  }
  if (payload.error_message !== undefined) updateData.error = payload.error_message;
  if (payload.logs !== undefined) updateData.logs = payload.logs;
  if (payload.finished_at !== undefined) updateData.finished_at = payload.finished_at;

  const [updated] = await conn('tb_training_run')
    .where('id', id)
    .update(updateData)
    .returning('*');
  return updated ? formatRunRow(updated) : null;
};

const removeRun = async (id) => {
  return conn('tb_training_run').where('id', id).del();
};

// -------------------- Predictor Config --------------------

const getPredictorConfig = async () => {
  const rows = await conn('tb_predictor_config as c')
    .leftJoin('tb_training_run as r', 'c.id_training_run', '=', 'r.id')
    .leftJoin('tb_ml_model as m', 'c.id_ml_model', '=', 'm.id')
    .select(
      'c.*',
      'r.name as training_run_name',
      'm.name as registered_model_name'
    )
    .orderBy('c.id', 'asc')
    .limit(1);
  if (!rows[0]) return null;
  return {
    ...rows[0],
    model_label: rows[0].model_name
  };
};

const setPredictorConfig = async (payload) => {
  const existing = await conn('tb_predictor_config').orderBy('id', 'asc').limit(1);
  const inferredArch = payload.architecture ||
    (String(payload.model_file || '').includes('BLSTM')
      ? 'BLSTM'
      : String(payload.model_file || '').includes('LSTM')
        ? 'LSTM'
        : 'Dense');
  const data = {
    id_training_run: payload.id_training_run || null,
    id_ml_model: payload.id_ml_model || null,
    model_name: payload.model_label || payload.model_name,
    architecture: inferredArch,
    artifact_dir: payload.artifact_dir,
    model_file: payload.model_file,
    updated_at: conn.fn.now()
  };

  if (existing.length > 0) {
    await conn('tb_predictor_config').where('id', existing[0].id).update(data);
  } else {
    await conn('tb_predictor_config').insert(data);
  }
  return getPredictorConfig();
};

// -------------------- System Dataset Builder --------------------

const getDatasetPreviewAndRecords = async (options = {}) => {
  const {
    providerAcronyms = [],
    usecaseTypes = [],
    benchmarkIds = [],
    includeRecords = false
  } = options;

  let query = conn('tb_benchmark_execution as e')
    .join('tb_benchmark as b', 'e.id_benchmark', '=', 'b.id')
    .leftJoin('tb_input_level as il', 'b.id_input_level', '=', 'il.id')
    .join('tb_usecase as u', 'b.id_usecase', '=', 'u.id')
    .leftJoin('tb_usecase_type as ut', 'u.id_usecase_type', '=', 'ut.id')
    .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
    .where('e.finished', '=', 1)
    .select(
      'e.id as execution_id',
      'e.results',
      'e.finished_at',
      'e.date',
      'b.id as benchmark_id',
      'b.name as benchmark_name',
      'b.input_level as benchmark_input_level',
      'il.slug as benchmark_input_level_slug',
      'b.parameters as benchmark_parameters',
      'u.id as usecase_id',
      'u.acronym as usecase_acronym',
      'u.name as usecase_name',
      'u.type as usecase_type',
      'ut.slug as usecase_type_slug',
      'ut.name as usecase_type_name',
      'p.id as provider_id',
      'p.acronym as provider_acronym',
      'p.name as provider_name'
    )
    .orderBy('e.id', 'asc');

  if (Array.isArray(providerAcronyms) && providerAcronyms.length > 0) {
    query = query.whereIn(
      conn.raw('LOWER(p.acronym)'),
      providerAcronyms.map((x) => String(x).toLowerCase())
    );
  }
  if (Array.isArray(usecaseTypes) && usecaseTypes.length > 0) {
    query = query.whereIn(
      conn.raw('LOWER(COALESCE(ut.slug, u.type))'),
      usecaseTypes.map((x) => String(x).toLowerCase())
    );
  }
  if (Array.isArray(benchmarkIds) && benchmarkIds.length > 0) {
    query = query.whereIn('b.id', benchmarkIds.map(Number));
  }

  const executions = await query;

  // Check last training run timestamp to compute dataset evolution delta
  const lastRunRows = await conn('tb_training_run')
    .select('started_at')
    .orderBy('id', 'desc')
    .limit(1);
  const lastRunAt = lastRunRows[0]?.started_at ? new Date(lastRunRows[0].started_at) : null;

  const byProvider = {};
  const byUsecaseType = {};
  const halsteadCache = {};
  const records = [];
  let totalRecords = 0;
  let newExecutionsSinceLastRun = 0;
  let newRecordsSinceLastRun = 0;

  for (const exec of executions) {
    const raw = exec.results?.raw;
    if (!raw || typeof raw !== 'object') continue;

    const execDate = exec.finished_at || exec.date ? new Date(exec.finished_at || exec.date) : null;
    const isNewExec = lastRunAt ? (execDate && execDate > lastRunAt) : true;
    if (isNewExec) newExecutionsSinceLastRun += 1;

    let halstead = null;
    if (includeRecords) {
      if (!halsteadCache[exec.usecase_acronym]) {
        try {
          halsteadCache[exec.usecase_acronym] =
            await metrics.getMetricsFromSourceCode(exec.usecase_acronym);
        } catch (err) {
          halsteadCache[exec.usecase_acronym] = {};
        }
      }
      halstead = halsteadCache[exec.usecase_acronym];
    }

    const providerKey = String(exec.provider_acronym || 'unknown').toLowerCase();
    const typeKey = String(exec.usecase_type_slug || exec.usecase_type || 'other').toLowerCase();
    const inputLevel = (exec.benchmark_input_level_slug || exec.benchmark_input_level)
      ? String(exec.benchmark_input_level_slug || exec.benchmark_input_level).toLowerCase()
      : inferInputLevel(exec.benchmark_name, exec.benchmark_parameters);

    if (!byProvider[providerKey]) {
      byProvider[providerKey] = { provider: providerKey, records: 0, executions: 0 };
    }
    if (!byUsecaseType[typeKey]) {
      byUsecaseType[typeKey] = { type: typeKey, records: 0, executions: 0 };
    }
    byProvider[providerKey].executions += 1;
    byUsecaseType[typeKey].executions += 1;

    for (const repetition of Object.keys(raw)) {
      const repObj = raw[repetition];
      if (!repObj || typeof repObj !== 'object') continue;
      for (const concurrence of Object.keys(repObj)) {
        const reqMap = repObj[concurrence];
        if (!reqMap || typeof reqMap !== 'object') continue;
        const items = Array.isArray(reqMap) ? reqMap : Object.values(reqMap);

        for (const item of items) {
          if (!item || typeof item !== 'object') continue;
          totalRecords += 1;
          byProvider[providerKey].records += 1;
          byUsecaseType[typeKey].records += 1;
          if (isNewExec) newRecordsSinceLastRun += 1;

          if (includeRecords) {
            records.push({
              concurrency: Number(concurrence) || 1,
              provider: providerKey,
              input_level: inputLevel,
              usecase_type: typeKey,
              usecase_acronym: exec.usecase_acronym,
              elapsed: Number(item.elapsed ?? item.Latency ?? 0),
              Connect: Number(item.Connect ?? 0),
              success:
                item.success === true || item.success === 'true' || item.success === 1 ? 1 : 0,
              total_operands: Number(halstead?.total_operands ?? 0),
              distinct_operands: Number(halstead?.distinct_operands ?? 0),
              total_operators: Number(halstead?.total_operators ?? 0),
              distinct_operators: Number(halstead?.distinct_operators ?? 0),
              time: Number(halstead?.time ?? 0),
              bugs: Number(halstead?.bugs ?? 0),
              effort: Number(halstead?.effort ?? 0),
              volume: Number(halstead?.volume ?? 0),
              difficulty: Number(halstead?.difficulty ?? 0),
              vocabulary: Number(halstead?.vocabulary ?? 0),
              length: Number(halstead?.length ?? 0)
            });
          }
        }
      }
    }
  }

  return {
    summary: {
      total_records: totalRecords,
      total_executions: executions.length,
      by_provider: Object.values(byProvider),
      by_usecase_type: Object.values(byUsecaseType),
      last_run_at: lastRunAt ? lastRunAt.toISOString() : null,
      new_executions_since_last_run: newExecutionsSinceLastRun,
      new_records_since_last_run: newRecordsSinceLastRun
    },
    records
  };
};

module.exports = {
  listModels,
  getModelById,
  createModel,
  updateModel,
  removeModel,
  listRuns,
  getRunById,
  createRun,
  updateRun,
  removeRun,
  getPredictorConfig,
  setPredictorConfig,
  getDatasetPreviewAndRecords
};
