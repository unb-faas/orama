const fs = require('fs')
const path = require('path')
const execShell = require('../utils/execShell')
const apis = require('../utils/apis')
const scriptsPath = "../scripts"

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
        const {id, usecase} = req.params
        if (id, usecase){

            const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`,[id,usecase], true)
            if (check){
                result = await execShell.command(`${scriptsPath}/getStatus.sh`,[id,usecase], false)
                return res.json(JSON.parse(result))
            } else {
                try {
                    return res.status(204).json({"info":"Provision not found"})
                } catch (e){
                    console.error(error)
                    res.status(500).json({"error":"Generic error"})
                }
            }
        } else {
            return res.status(400).json({"info":"Missing parameters"})
        }
    } catch (error) {
        return res.status(500).json(`error: ${error}`)
    }
  };

  const getUrls = async (req, res) => {
    try {
        const {id, usecase} = req.params
        if (id, usecase){

            const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`,[id,usecase], true)
            if (check){
                result = await execShell.command(`${scriptsPath}/getUrls.sh`,[id,usecase], false)
                try{
                    return (res)?res.json(JSON.parse(result)):JSON.parse(result)
                } catch(error){
                    return res.status(500).json({error:error})
                }
            } else {
                try {
                    return res.status(404).json({"info":"Provision not found"})
                } catch (error){
                    console.error(error)
                    res.status(500).json({"error":"Generic error"})
                }
            }
        } else {
            return res.status(400).json({"info":"Missing parameters"})
        }
    } catch (error) {
        if (res) {
          return res.status(500).json({error:error})
        }
        console.error('getUrls error:', error)
        return {}
    }
  };

  const provision = async (req, res) => {
    try {
        const {id, usecase} = req.params
        let params = []
        if (req.query){
            params = Object.keys(req.query).map(row=>{
                if ( row!="null" ) {
                    return `&TF_VAR_${row}=${req.query[row]}&`
                }
            })
        }
        let strParams = ' '
        for (let i in params){
            if (typeof params[i] != 'undefined'){
                strParams += params[i]
            }
        }
        if (id, usecase){
            const check = await execShell.command(`${scriptsPath}/checkUsecaseExists.sh`,[usecase], true)
            if (check){
                const credCheck = validateUsecaseCredentials(usecase)
                if (!credCheck.configured){
                    return res.status(400).json({
                        error: `Missing credentials for ${credCheck.label}: ${credCheck.missing.join(', ')}. Configure them in src/.env before provisioning.`,
                        provider: credCheck.provider,
                        missing: credCheck.missing
                    })
                }
                await apis.put(`usecase/${id}`,{provision_started_at:new Date().toISOString()},"backend")
                await execShell.command(`${scriptsPath}/createProvisionFolder.sh`,[id,usecase], false)
                result = execShell.command(`${scriptsPath}/provision.sh`,[id,usecase,`"${strParams}"`], false).then(async res=>{
                  const urls = await getUrls({params:{id:id,usecase:usecase}})
                  await apis.put(`usecase/${id}`,{urls:urls,provision_finished_at:new Date().toISOString()},"backend")
                })
                return res.json({"info":"Provision requested"})
            } else {
                try {
                    return res.status(404).json({"info":"Use case not found"})
                } catch (e){
                    console.error(error)
                    res.status(500).json({"error":"Generic error"})
                }
            }
        } else {
            return res.status(400).json({"info":"Missing parameters"})
        }
    } catch (error) {
        return res.status(500).json(`error: ${error}`)
    }
  };

  const unprovision = async (req, res) => {
    try {
        const {id, usecase} = req.params
        let params = []
        if (req.query){
            params = Object.keys(req.query).map(row=>{
                if ( row!="null" ) {
                    return `&TF_VAR_${row}=${req.query[row]}&`
                }
            })
        }
        let strParams = ''
        for (let i in params){
            if (typeof params[i] != 'undefined'){
                strParams += params[i]
            }
        }

        if (id, usecase){
            await apis.put(`usecase/${id}`,{unprovision_started_at:new Date().toISOString()},"backend")
            const check = await execShell.command(`${scriptsPath}/checkProvisionExists.sh`,[id,usecase], true)
            if (check){
                result = execShell.command(`${scriptsPath}/unprovision.sh`,[id,usecase,`"${strParams}"`], false).then(async res=>{
                    const urls = {}
                    await apis.put(`usecase/${id}`,{urls:urls,unprovision_finished_at:new Date().toISOString()},"backend")
                })
                return res.json({"info":"unprovision requested"})
            } else {
                try {
                    return res.status(404).json({"info":"Provision not found"})
                } catch (e){
                    console.error(error)
                    res.status(500).json({"error":"Generic error"})
                }
            }
        } else {
            return res.status(400).json({"info":"Missing parameters"})
        }
    } catch (error) {
        return res.status(500).json(`error: ${error}`)
    }
  };
  
  const clearProvision = async (req, res) => {
    try {
        const {id, usecase} = req.params
        if (id && usecase){
            await execShell.command(`${scriptsPath}/clearProvision.sh`,[id,usecase], false)
            await apis.put(`usecase/${id}`,{
                urls: {},
                provision_started_at: null,
                provision_finished_at: null,
                unprovision_started_at: null,
                unprovision_finished_at: null
            },"backend")
            return res.json({"info":"Provision cleared"})
        } else {
            return res.status(400).json({"info":"Missing parameters"})
        }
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
