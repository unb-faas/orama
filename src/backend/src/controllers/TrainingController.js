const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const dao = require('../dao/TrainingDAO');
const apis = require('../utils/apis');

const normalizeUsecaseType = (rawVal) => {
  const v = String(rawVal || '').trim().replace(/^"|"$/g, '').toLowerCase();
  if (!v) return '';
  if (v.includes('calc')) return 'calculator';
  if (v.includes('dbaas') || v.includes('dynamo') || v.includes('firestore') || v.includes('cosmos') || v.includes('tablestore') || v.includes('cloudant')) return 'dbaas';
  if (v.includes('object') || v.includes('storage') || v.includes('api4os') || v.includes('s3') || v.includes('oss') || v.includes('cos') || v.includes('blob')) return 'object_storage';
  if (v.includes('align')) return 'genetic_aligner';
  return v;
};

const parseCsvSummary = (filePath) => {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) {
    return { total_records: 0, by_provider: [], by_usecase_type: [] };
  }
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const providerIdx = headers.findIndex((h) => h.toLowerCase() === 'provider');
  const typeIdx = headers.findIndex((h) =>
    ['usecase_type', 'type', 'use_case_type', 'usecase', 'use_case'].includes(h.toLowerCase())
  );

  const byProvider = {};
  const byType = {};
  let total = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',');
    if (cols.length < 2) continue;
    total += 1;
    if (providerIdx >= 0 && cols[providerIdx]) {
      const p = cols[providerIdx].trim().replace(/^"|"$/g, '').toLowerCase();
      if (!byProvider[p]) byProvider[p] = { provider: p, records: 0 };
      byProvider[p].records += 1;
    }
    if (typeIdx >= 0 && cols[typeIdx]) {
      const t = normalizeUsecaseType(cols[typeIdx]);
      if (t) {
        if (!byType[t]) byType[t] = { type: t, records: 0 };
        byType[t].records += 1;
      }
    }
  }

  return {
    total_records: total,
    by_provider: Object.values(byProvider),
    by_usecase_type: Object.values(byType)
  };
};

const syncRunWithPredictor = async (run) => {
  if (!run || !['pending', 'training'].includes(run.status)) return run;
  try {
    const resp = await apis.get(`train/${run.id}/status`, 'predictor');
    if (!resp || !resp.data) return run;
    const remote = resp.data;
    const updates = {};
    if (remote.status && remote.status !== run.status) updates.status = remote.status;
    if (remote.current_step && remote.current_step !== run.current_step) {
      updates.current_step = remote.current_step;
    }
    if (remote.logs) {
      const logsStr = Array.isArray(remote.logs) ? remote.logs.join('\n') : String(remote.logs);
      if (logsStr !== run.logs) updates.logs = logsStr;
    }
    if (remote.results) {
      updates.results = remote.results;
      updates.artifact_dir = `/trained_runs/run_${run.id}`;
    }
    if (remote.error) updates.error_message = remote.error;
    if (remote.status === 'finished' || remote.status === 'error') {
      updates.finished_at = new Date();
    }
    if (Object.keys(updates).length > 0) {
      return (await dao.updateRun(run.id, updates)) || run;
    }
  } catch (err) {
    // Predictor may still be starting or job not in memory
  }
  return run;
};

module.exports = () => {
  // -------------------- Models --------------------

  const listModels = async (req, res) => {
    try {
      const result = await dao.listModels(req.query);
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const createModel = async (req, res) => {
    try {
      const created = await dao.createModel(req.body);
      return res.status(200).json(created);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const updateModel = async (req, res) => {
    try {
      const updated = await dao.updateModel(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Model not found' });
      return res.status(200).json(updated);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const removeModel = async (req, res) => {
    try {
      const count = await dao.removeModel(req.params.id);
      if (!count) return res.status(404).json({ error: 'Model not found' });
      return res.status(200).json({ deleted: count });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  // -------------------- Dataset Preview --------------------

  const getDatasetPreview = async (req, res) => {
    try {
      const parseList = (v) =>
        Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? v.split(',').map((s) => s.trim()) : [];

      const { summary } = await dao.getDatasetPreviewAndRecords({
        providerAcronyms: parseList(req.query.providers),
        usecaseTypes: parseList(req.query.usecase_types),
        benchmarkIds: parseList(req.query.benchmark_ids),
        includeRecords: false
      });
      return res.status(200).json(summary);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  // -------------------- Training Runs --------------------

  const listRuns = async (req, res) => {
    try {
      const result = await dao.listRuns(req.query);
      const synced = await Promise.all(result.data.map(syncRunWithPredictor));
      return res.status(200).json({ ...result, data: synced });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const getRun = async (req, res) => {
    try {
      const run = await dao.getRunById(req.params.id);
      if (!run || !run.id) return res.status(404).json({ error: 'Training run not found' });
      const synced = await syncRunWithPredictor(run);
      const { data: allModels = [] } = await dao.listModels({ size: 200 });
      const modelIds = Array.isArray(synced.model_ids) ? synced.model_ids.map(Number) : [];
      const modelsConfig = allModels
        .filter((m) => modelIds.includes(Number(m.id)))
        .map((m) => ({
          id: m.id,
          name: m.name,
          architecture: m.architecture,
          description: m.description,
          hyperparameters: m.hyperparameters || {}
        }));
      return res.status(200).json({
        ...synced,
        models_config: modelsConfig
      });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const startRun = async (req, res) => {
    try {
      const parseJsonField = (val, fallback) => {
        if (val === undefined || val === null || val === '') return fallback;
        if (typeof val === 'string') {
          try {
            return JSON.parse(val);
          } catch {
            return fallback;
          }
        }
        return val;
      };

      const name = req.body.name || `Training Run ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
      const sourceType = req.file ? 'csv' : (req.body.source_type || 'system');
      const modelIds = parseJsonField(req.body.model_ids, []).map(Number);
      const preprocessingConfig = parseJsonField(req.body.preprocessing_config, {});
      const filters = parseJsonField(req.body.filters, {});

      if (!modelIds.length) {
        return res.status(400).json({ error: 'Select at least one model to train.' });
      }

      const models = [];
      for (const mid of modelIds) {
        const m = await dao.getModelById(mid);
        if (m && m.id) {
          models.push({
            id: m.id,
            name: m.name,
            architecture: m.architecture,
            hyperparameters: m.hyperparameters || {}
          });
        }
      }
      if (!models.length) {
        return res.status(400).json({ error: 'No valid models found for the selected IDs.' });
      }

      let datasetSummary = {};
      let records = null;
      let datasetCsvPath = null;
      let datasetFilename = null;

      if (sourceType === 'csv') {
        if (!req.file) {
          return res.status(400).json({ error: 'CSV file is required when source_type is csv.' });
        }
        datasetCsvPath = req.file.path;
        datasetFilename = req.file.originalname || path.basename(req.file.path);
        datasetSummary = parseCsvSummary(datasetCsvPath);
        if (!datasetSummary.total_records) {
          return res.status(400).json({ error: 'Uploaded CSV contains no data rows.' });
        }
      } else {
        const datasetResult = await dao.getDatasetPreviewAndRecords({
          providerAcronyms: filters.providers || [],
          usecaseTypes: filters.usecase_types || [],
          benchmarkIds: filters.benchmark_ids || [],
          includeRecords: true
        });
        datasetSummary = datasetResult.summary;
        records = datasetResult.records;
        if (!records || records.length < 10) {
          return res.status(400).json({
            error: `Not enough system benchmark records (${records ? records.length : 0}). Run more benchmarks or upload a CSV dataset.`
          });
        }
      }

      const run = await dao.createRun({
        name,
        source_type: sourceType,
        dataset_filename: datasetFilename,
        status: 'training',
        current_step: 'Dispatching to Predictor',
        dataset_summary: datasetSummary,
        preprocessing_config: preprocessingConfig,
        model_ids: modelIds
      });

      const predictorPayload = {
        run_id: run.id,
        models,
        preprocessing_config: preprocessingConfig
      };
      if (datasetCsvPath) {
        predictorPayload.dataset_csv_path = datasetCsvPath;
      } else {
        predictorPayload.records = records;
      }

      const predResp = await apis.post('train', predictorPayload, 'predictor');
      if (!predResp || predResp.status >= 400) {
        await dao.updateRun(run.id, {
          status: 'error',
          current_step: 'Failed to start training',
          error_message: predResp?.data?.error || 'Predictor service unavailable',
          finished_at: new Date()
        });
        return res.status(502).json({
          error: predResp?.data?.error || 'Predictor service failed to start training'
        });
      }

      const updated = await dao.getRunById(run.id);
      return res.status(200).json(updated);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const removeRun = async (req, res) => {
    try {
      const count = await dao.removeRun(req.params.id);
      if (!count) return res.status(404).json({ error: 'Training run not found' });
      return res.status(200).json({ deleted: count });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  // -------------------- Active Predictor Config --------------------

  const getPredictorConfig = async (req, res) => {
    try {
      const dbConfig = await dao.getPredictorConfig();
      let liveInfo = null;
      try {
        const resp = await apis.get('model/info', 'predictor');
        if (resp && resp.data) liveInfo = resp.data;
      } catch (err) {
        liveInfo = null;
      }
      return res.status(200).json({
        ...(dbConfig || {}),
        live: liveInfo
      });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const setPredictorConfig = async (req, res) => {
    try {
      const { id_training_run, id_ml_model, model_label, artifact_dir, model_file } = req.body;
      if (!artifact_dir || !model_file || !model_label) {
        return res.status(400).json({ error: 'model_label, artifact_dir and model_file are required' });
      }

      const reloadResp = await apis.post(
        'reload_model',
        { artifact_dir, model_file },
        'predictor'
      );
      if (!reloadResp || reloadResp.status >= 400) {
        return res.status(502).json({
          error: reloadResp?.data?.error || 'Predictor failed to reload selected model'
        });
      }

      const saved = await dao.setPredictorConfig({
        id_training_run: id_training_run || null,
        id_ml_model: id_ml_model || null,
        model_label,
        artifact_dir,
        model_file
      });

      return res.status(200).json(saved);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const exportRun = async (req, res) => {
    try {
      const run = await dao.getRunById(req.params.id);
      if (!run || !run.id) return res.status(404).json({ error: 'Training run not found' });
      const synced = await syncRunWithPredictor(run);
      const { data: allModels = [] } = await dao.listModels({ size: 200 });
      const modelIds = Array.isArray(synced.model_ids) ? synced.model_ids.map(Number) : [];
      const modelsConfig = allModels
        .filter((m) => modelIds.includes(Number(m.id)))
        .map((m) => ({
          id: m.id,
          name: m.name,
          architecture: m.architecture,
          description: m.description,
          hyperparameters: m.hyperparameters || {}
        }));

      const artifactDir = synced.artifact_dir || `/trained_runs/run_${synced.id}`;
      const artifacts = {};
      const collectDir = (dirPath, prefix = '') => {
        if (!fs.existsSync(dirPath)) return;
        for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
          const full = path.join(dirPath, entry.name);
          const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            collectDir(full, rel);
          } else if (entry.isFile()) {
            if (entry.name === 'data.csv' && fs.statSync(full).size > 2 * 1024 * 1024) {
              continue;
            }
            const gz = zlib.gzipSync(fs.readFileSync(full));
            artifacts[rel] = gz.toString('base64');
          }
        }
      };
      collectDir(artifactDir);

      return res.status(200).json({
        ...synced,
        models_config: modelsConfig,
        artifacts_encoding: 'gzip+base64',
        artifacts
      });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  return {
    listModels,
    createModel,
    updateModel,
    removeModel,
    getDatasetPreview,
    listRuns,
    getRun,
    exportRun,
    startRun,
    removeRun,
    getPredictorConfig,
    setPredictorConfig
  };
};
