const conn = require('../database/connection');
const paginationUtils = require('../utils/pagination');

const getItemsByExperiment = async (experimentId) => {
  return conn('tb_experiment_benchmark as eb')
    .join('tb_benchmark as b', 'eb.id_benchmark', '=', 'b.id')
    .join('tb_usecase as u', 'b.id_usecase', '=', 'u.id')
    .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
    .select([
      'eb.id',
      'eb.id_experiment',
      'eb.id_benchmark',
      'eb.position',
      'eb.overrides',
      'b.name as benchmark_name',
      'b.description as benchmark_description',
      'b.concurrences as benchmark_concurrences',
      'b.repetitions as benchmark_repetitions',
      'b.parameters as benchmark_parameters',
      'b.activation_url as benchmark_activation_url',
      'b.warm_up as benchmark_warm_up',
      'b.seconds_between_concurrences as benchmark_seconds_between_concurrences',
      'b.seconds_between_concurrences_majored_by_concurrence as benchmark_seconds_between_concurrences_majored_by_concurrence',
      'b.seconds_between_repetitions as benchmark_seconds_between_repetitions',
      'b.timeout as benchmark_timeout',
      'b.id_usecase',
      'u.name as usecase_name',
      'u.acronym as usecase_acronym',
      'u.provisionable as usecase_provisionable',
      'u.parameters as usecase_parameters',
      'p.id as id_provider',
      'p.name as provider_name',
      'p.acronym as provider_acronym',
      'p.costs as provider_costs'
    ])
    .where('eb.id_experiment', experimentId)
    .orderBy('eb.position', 'asc')
    .orderBy('eb.id', 'asc');
};

const getRunsByExperiment = async (experimentId) => {
  const runs = await conn('tb_experiment_run')
    .where('id_experiment', experimentId)
    .orderBy('round_number', 'desc')
    .orderBy('id', 'desc');

  if (!runs.length) return [];

  const runIds = runs.map((r) => r.id);
  const runItems = await conn('tb_experiment_run_item as ri')
    .join('tb_benchmark as b', 'ri.id_benchmark', '=', 'b.id')
    .join('tb_usecase as u', 'b.id_usecase', '=', 'u.id')
    .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
    .leftJoin('tb_benchmark_execution as be', 'ri.id_benchmark_execution', '=', 'be.id')
    .select([
      'ri.*',
      'b.name as benchmark_name',
      'u.acronym as usecase_acronym',
      'p.acronym as provider_acronym',
      'be.finished as execution_finished',
      'be.started_at as execution_started_at',
      'be.finished_at as execution_finished_at'
    ])
    .whereIn('ri.id_experiment_run', runIds)
    .orderBy('ri.id', 'asc');

  const itemsByRun = {};
  for (const item of runItems) {
    if (!itemsByRun[item.id_experiment_run]) {
      itemsByRun[item.id_experiment_run] = [];
    }
    itemsByRun[item.id_experiment_run].push(item);
  }

  return runs.map((run) => ({
    ...run,
    items: itemsByRun[run.id] || []
  }));
};

const getById = async (id) => {
  const rows = await conn('tb_experiment').where('id', id);
  if (!rows.length) return {};

  const experiment = rows[0];
  const [items, runs] = await Promise.all([
    getItemsByExperiment(id),
    getRunsByExperiment(id)
  ]);

  return {
    ...experiment,
    items,
    runs
  };
};

const getPage = async (queryParams = {}) => {
  const pagination = paginationUtils.extractPagination(queryParams);
  const result = {
    total: 0,
    count: 0,
    data: []
  };

  let query = conn('tb_experiment as e');

  if (queryParams.filterName) {
    const term = `%${queryParams.filterName.toLowerCase()}%`;
    query = query.whereRaw('(LOWER(e.name) LIKE ? OR LOWER(COALESCE(e.description, \'\')) LIKE ?)', [
      term,
      term
    ]);
  }

  const totalRows = await query.clone().count('e.id as count');
  result.total = totalRows && totalRows[0] ? parseInt(totalRows[0].count, 10) : 0;

  if (queryParams.orderBy && queryParams.order) {
    query = query.orderBy(queryParams.orderBy, queryParams.order);
  }
  pagination.sort.forEach((s) => {
    query = query.orderBy(s.column, s.order);
  });
  query = query.orderBy('e.id', 'asc');

  const rows = await query
    .select([
      'e.*',
      conn.raw('(SELECT COUNT(*)::int FROM tb_experiment_benchmark eb WHERE eb.id_experiment = e.id) as benchmark_count'),
      conn.raw('(SELECT COUNT(*)::int FROM tb_experiment_run er WHERE er.id_experiment = e.id) as rounds_count'),
      conn.raw("(SELECT COUNT(*)::int FROM tb_experiment_run er WHERE er.id_experiment = e.id AND er.status = 'running') as running_count")
    ])
    .offset(pagination.page * pagination.size)
    .limit(pagination.size);

  if (rows.length > 0) {
    const expIds = rows.map((r) => r.id);
    const items = await conn('tb_experiment_benchmark as eb')
      .join('tb_benchmark as b', 'eb.id_benchmark', '=', 'b.id')
      .join('tb_usecase as u', 'b.id_usecase', '=', 'u.id')
      .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
      .select([
        'eb.id',
        'eb.id_experiment',
        'eb.id_benchmark',
        'eb.position',
        'eb.overrides',
        'b.name as benchmark_name',
        'b.concurrences as benchmark_concurrences',
        'b.repetitions as benchmark_repetitions',
        'b.warm_up as benchmark_warm_up',
        'b.parameters as benchmark_parameters',
        'u.parameters as usecase_parameters',
        'p.acronym as provider_acronym',
        'p.costs as provider_costs'
      ])
      .whereIn('eb.id_experiment', expIds)
      .orderBy('eb.position', 'asc')
      .orderBy('eb.id', 'asc');

    const latestRuns = await conn('tb_experiment_run')
      .whereIn('id_experiment', expIds)
      .orderBy('round_number', 'desc')
      .orderBy('id', 'desc');

    const itemsMap = {};
    for (const item of items) {
      if (!itemsMap[item.id_experiment]) itemsMap[item.id_experiment] = [];
      itemsMap[item.id_experiment].push(item);
    }

    const latestRunMap = {};
    for (const run of latestRuns) {
      if (!latestRunMap[run.id_experiment]) latestRunMap[run.id_experiment] = run;
    }

    rows.forEach((row) => {
      row.items = itemsMap[row.id] || [];
      row.latest_run = latestRunMap[row.id] || null;
    });
  }

  result.data = rows;
  result.count = rows.length;
  return result;
};

const create = async (payload) => {
  const {
    name,
    description = null,
    reprovision_between_repetitions = 0,
    default_overrides = null,
    items = []
  } = payload;

  return conn.transaction(async (trx) => {
    const inserted = await trx('tb_experiment')
      .insert({
        name,
        description,
        reprovision_between_repetitions: reprovision_between_repetitions ? 1 : 0,
        default_overrides: default_overrides ? JSON.stringify(default_overrides) : null
      })
      .returning('id');

    const experimentId = typeof inserted[0] === 'object' ? inserted[0].id : inserted[0];

    if (Array.isArray(items) && items.length > 0) {
      const rows = items.map((item, idx) => ({
        id_experiment: experimentId,
        id_benchmark: item.id_benchmark,
        position: item.position !== undefined ? item.position : idx,
        overrides: item.overrides ? JSON.stringify(item.overrides) : null
      }));
      await trx('tb_experiment_benchmark').insert(rows);
    }

    return [experimentId];
  });
};

const update = async (id, payload) => {
  const {
    name,
    description,
    reprovision_between_repetitions,
    default_overrides,
    items
  } = payload;

  return conn.transaction(async (trx) => {
    const existing = await trx('tb_experiment').where('id', id);
    if (!existing.length) return 0;

    const updateFields = {};
    if (name !== undefined) updateFields.name = name;
    if (description !== undefined) updateFields.description = description;
    if (reprovision_between_repetitions !== undefined) {
      updateFields.reprovision_between_repetitions = reprovision_between_repetitions ? 1 : 0;
    }
    if (default_overrides !== undefined) {
      updateFields.default_overrides = default_overrides
        ? JSON.stringify(default_overrides)
        : null;
    }

    if (Object.keys(updateFields).length > 0) {
      await trx('tb_experiment').where('id', id).update(updateFields);
    }

    if (Array.isArray(items)) {
      await trx('tb_experiment_benchmark').where('id_experiment', id).del();
      if (items.length > 0) {
        const rows = items.map((item, idx) => ({
          id_experiment: id,
          id_benchmark: item.id_benchmark,
          position: item.position !== undefined ? item.position : idx,
          overrides: item.overrides ? JSON.stringify(item.overrides) : null
        }));
        await trx('tb_experiment_benchmark').insert(rows);
      }
    }

    return 1;
  });
};

const remove = async (id) => {
  return conn('tb_experiment').where('id', id).del();
};

const createRun = async (experimentId, items) => {
  return conn.transaction(async (trx) => {
    const maxRow = await trx('tb_experiment_run')
      .where('id_experiment', experimentId)
      .max('round_number as max_round');
    const nextRound = ((maxRow && maxRow[0] && maxRow[0].max_round) || 0) + 1;

    const insertedRun = await trx('tb_experiment_run')
      .insert({
        id_experiment: experimentId,
        round_number: nextRound,
        status: 'running',
        current_step: 'Initializing experiment round...',
        started_at: new Date().toISOString()
      })
      .returning('id');
    const runId = typeof insertedRun[0] === 'object' ? insertedRun[0].id : insertedRun[0];

    const runItems = items.map((item) => ({
      id_experiment_run: runId,
      id_experiment_benchmark: item.id,
      id_benchmark: item.id_benchmark,
      status: 'pending'
    }));

    const insertedItems = await trx('tb_experiment_run_item')
      .insert(runItems)
      .returning(['id', 'id_experiment_benchmark', 'id_benchmark']);

    return {
      runId,
      roundNumber: nextRound,
      runItems: insertedItems
    };
  });
};

const getRunById = async (runId) => {
  const rows = await conn('tb_experiment_run').where('id', runId);
  return rows[0] || null;
};

const updateRun = async (runId, fields) => {
  return conn('tb_experiment_run').where('id', runId).update(fields);
};

const updateRunItem = async (runItemId, fields) => {
  return conn('tb_experiment_run_item').where('id', runItemId).update(fields);
};

const deleteRun = async (runId) => {
  return conn('tb_experiment_run').where('id', runId).del();
};

const getRunExportData = async (runId) => {
  const run = await getRunById(runId);
  if (!run) return null;

  const [experiment, runItems] = await Promise.all([
    getById(run.id_experiment),
    conn('tb_experiment_run_item').where('id_experiment_run', runId).orderBy('id', 'asc')
  ]);

  const execIds = runItems
    .map((it) => it.id_benchmark_execution)
    .filter((eid) => eid !== null && eid !== undefined);

  let executions = [];
  if (execIds.length > 0) {
    const execRows = await conn('tb_benchmark_execution').whereIn('id', execIds).orderBy('id', 'asc');
    const partialRows = await conn('tb_benchmark_execution_partial_result')
      .whereIn('id_benchmark_execution', execIds)
      .orderBy('id', 'asc');

    const partialsByExec = {};
    for (const pr of partialRows) {
      if (!partialsByExec[pr.id_benchmark_execution]) {
        partialsByExec[pr.id_benchmark_execution] = [];
      }
      partialsByExec[pr.id_benchmark_execution].push(pr);
    }

    executions = execRows.map((ex) => ({
      ...ex,
      partial_results: partialsByExec[ex.id] || []
    }));
  }

  return {
    experiment,
    run: {
      ...run,
      items: runItems
    },
    executions
  };
};

module.exports = {
  getById,
  getPage,
  create,
  update,
  remove,
  getItemsByExperiment,
  createRun,
  getRunById,
  getRunExportData,
  updateRun,
  updateRunItem,
  deleteRun
};
