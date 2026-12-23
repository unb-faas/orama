const fs = require('fs')
const path = require('path')
const execShell = require('../utils/execShell')
const apis = require('../utils/apis')
const scriptsPath = "../scripts"

const VALID_ID_RE = /^(\d+|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
const VALID_USECASE_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_QUERY_KEY_RE = /^[a-zA-Z0-9_]+$/;

const validateRouteParams = (id, usecase) => {
  if (!id || !usecase) return 'Missing parameters';
  if (!VALID_ID_RE.test(String(id))) return 'Invalid id parameter';
  if (!VALID_USECASE_RE.test(String(usecase))) return 'Invalid usecase parameter';
  return null;
};

const buildTfVarEnv = (query) => {
  const env = {};
  if (!query || typeof query !== 'object') return { ok: true, env };
  for (const key of Object.keys(query)) {
    if (key === 'null' || key === '') continue;
    if (!VALID_QUERY_KEY_RE.test(key)) {
      return { ok: false, invalidKey: key };
    }
    if (query[key] !== undefined && query[key] !== null) {
      env[`TF_VAR_${key}`] = String(query[key]);
    }
  }
  return { ok: true, env };
};

const PROVIDER_CREDENTIALS = {
  aws: {
    label: 'AWS',
    vars: ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']
  },
  gcp: {
    label: 'Google Cloud (GCP)',
    vars: ['GCP_PROJECT_ID', 'GCP_JSON_FILE'],
    checkFileVar: 'GCP_JSON_FILE'
  },
  azure: {
    label: 'Microsoft Azure',
    vars: ['AZURE_SUBSCRIPTION_ID', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET']
  },
  ali: {
    label: 'Alibaba Cloud',
    vars: ['ALICLOUD_ACCESS_KEY', 'ALICLOUD_SECRET_KEY']
  },
  ibm: {
    label: 'IBM Cloud',
    vars: ['IBMCLOUD_API_KEY']
  }
};

const checkProviderCredentials = (providerKey) => {
  const spec = PROVIDER_CREDENTIALS[providerKey];
  if (!spec) return { provider: providerKey, label: providerKey, configured: true, missing: [] };

  const missing = [];
  for (const envVar of spec.vars) {
    const val = process.env[envVar];
    if (!val || String(val).trim() === '') {
      missing.push(envVar);
    }
  }

  if (providerKey === 'azure' && fs.existsSync('/root/.azure/azureProfile.json')) {
    const filtered = missing.filter(v => v !== 'AZURE_CLIENT_ID' && v !== 'AZURE_CLIENT_SECRET');
    missing.length = 0;
    missing.push(...filtered);
  }

  if (spec.checkFileVar && process.env[spec.checkFileVar]) {
    const filePath = process.env[spec.checkFileVar];
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile() || stat.size === 0) {
        missing.push(`${spec.checkFileVar} (file missing or empty at ${filePath})`);
      }
    } catch (e) {
      missing.push(`${spec.checkFileVar} (file not found at ${filePath})`);
    }
  }

  return {
    provider: providerKey,
    label: spec.label,
    configured: missing.length === 0,
    missing
  };
};

const validateUsecaseCredentials = (usecase) => {
  const blueprintsDir = path.join('/use-cases', usecase, 'blueprints');
  if (!fs.existsSync(blueprintsDir)) return { configured: true, missing: [] };

  const dirs = fs
    .readdirSync(blueprintsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const providerKey of dirs) {
    const check = checkProviderCredentials(providerKey);
    if (!check.configured) {
      return check;
    }
  }
  return { configured: true, missing: [] };
};
module.exports = (app) => {

  const getStatus = async (req, res) => {
    try {
      const { id, usecase } = req.params
      const paramErr = validateRouteParams(id, usecase)
      if (paramErr) return res.status(400).json({ info: paramErr })

      const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`, [id, usecase], true)
      if (check) {
        result = await execShell.command(`${scriptsPath}/getStatus.sh`, [id, usecase], false)
        return res.json(JSON.parse(result))
      } else {
        return res.status(204).json({ "info": "Provision not found" })
      }
    } catch (error) {
      return res.status(500).json(`error: ${error}`)
    }
  };

  const getUrls = async (req, res) => {
    try {
      const { id, usecase } = req.params
      const paramErr = validateRouteParams(id, usecase)
      if (paramErr) return res ? res.status(400).json({ info: paramErr }) : {}

      const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`, [id, usecase], true)
      if (check) {
        result = await execShell.command(`${scriptsPath}/getUrls.sh`, [id, usecase], false)
        try {
          return (res) ? res.json(JSON.parse(result)) : JSON.parse(result)
        } catch (error) {
          return res.status(500).json({ error: error })
        }
      } else {
        return res ? res.status(404).json({ "info": "Provision not found" }) : {}
      }
    } catch (error) {
      if (res) {
        return res.status(500).json({ error: error })
      }
      console.error('getUrls error:', error)
      return {}
    }
  };

  const provision = async (req, res) => {
    try {
      const { id, usecase } = req.params
      const paramErr = validateRouteParams(id, usecase)
      if (paramErr) return res.status(400).json({ info: paramErr })

      const tfVars = buildTfVarEnv(req.query)
      if (!tfVars.ok) {
        return res.status(400).json({ info: `Invalid query parameter key: ${tfVars.invalidKey}` })
      }

      const check = await execShell.command(`${scriptsPath}/checkUsecaseExists.sh`, [usecase], true)
      if (check) {
        const credCheck = validateUsecaseCredentials(usecase)
        if (!credCheck.configured) {
          return res.status(400).json({
            error: `Missing credentials for ${credCheck.label}: ${credCheck.missing.join(', ')}. Configure them in src/.env before provisioning.`,
            provider: credCheck.provider,
            missing: credCheck.missing
          })
        }
        await apis.put(`usecase/${id}`, { provision_started_at: new Date().toISOString() }, "backend")
        await execShell.command(`${scriptsPath}/createProvisionFolder.sh`, [id, usecase], false)
        execShell.command(`${scriptsPath}/provision.sh`, [id, usecase], false, tfVars.env).then(async () => {
          const urls = await getUrls({ params: { id: id, usecase: usecase } })
          await apis.put(`usecase/${id}`, { urls: urls, provision_finished_at: new Date().toISOString() }, "backend")
        })
        return res.json({ "info": "Provision requested" })
      } else {
        return res.status(404).json({ "info": "Use case not found" })
      }
    } catch (error) {
      return res.status(500).json(`error: ${error}`)
    }
  };

  const unprovision = async (req, res) => {
    try {
      const { id, usecase } = req.params
      const paramErr = validateRouteParams(id, usecase)
      if (paramErr) return res.status(400).json({ info: paramErr })

      const tfVars = buildTfVarEnv(req.query)
      if (!tfVars.ok) {
        return res.status(400).json({ info: `Invalid query parameter key: ${tfVars.invalidKey}` })
      }

      await apis.put(`usecase/${id}`, { unprovision_started_at: new Date().toISOString() }, "backend")
      const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`, [id, usecase], true)
      if (check) {
        execShell.command(`${scriptsPath}/unprovision.sh`, [id, usecase], false, tfVars.env).then(async () => {
          const urls = {}
          await apis.put(`usecase/${id}`, { urls: urls, unprovision_finished_at: new Date().toISOString() }, "backend")
        })
        return res.json({ "info": "unprovision requested" })
      } else {
        return res.status(404).json({ "info": "Provision not found" })
      }
    } catch (error) {
      return res.status(500).json(`error: ${error}`)
    }
  };

  const clearProvision = async (req, res) => {
    try {
      const { id, usecase } = req.params
      const paramErr = validateRouteParams(id, usecase)
      if (paramErr) return res.status(400).json({ info: paramErr })

      await execShell.command(`${scriptsPath}/clearProvision.sh`, [id, usecase], false)
      await apis.put(`usecase/${id}`, {
        urls: {},
        provision_started_at: null,
        provision_finished_at: null,
        unprovision_started_at: null,
        unprovision_finished_at: null
      }, "backend")
      return res.json({ "info": "Provision cleared" })
    } catch (error) {
      return res.status(500).json(`error: ${error}`)
    }
  };

  const getCredentialsStatus = async (req, res) => {
    try {
      const status = {};
      Object.keys(PROVIDER_CREDENTIALS).forEach((key) => {
        status[key] = checkProviderCredentials(key);
      });
      return res.json(status);
    } catch (error) {
      return res.status(500).json({ error: String(error) });
    }
  };

  return {
    getStatus,
    getUrls,
    provision,
    unprovision,
    clearProvision,
    getCredentialsStatus
  };
};
