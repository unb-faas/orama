import axios from "axios"

const urls = {
  backend: import.meta.env.VITE_BACKEND_URL || '/backend/api/v1',
  orchestrator: import.meta.env.VITE_ORCHESTRATOR_URL || '/orchestrator/',
  benchmarker: import.meta.env.VITE_BENCHMARKER_URL || '/benchmarker/',
  halsteader: import.meta.env.VITE_HALSTEADER_URL || '/halsteader/',
  predictor: import.meta.env.VITE_PREDICTOR_URL || '/predictor/',
}

const attachAuthHeader = (config) => {
  const basicAuth = localStorage.getItem('orama_basic_auth');
  if (basicAuth) {
    config.headers.Authorization = `Basic ${basicAuth}`;
  } else {
    const token = localStorage.getItem('orama_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
};

const backend = axios.create({
  baseURL: urls.backend
});
backend.interceptors.request.use(attachAuthHeader);

const orchestrator = axios.create({
  baseURL: urls.orchestrator
});
orchestrator.interceptors.request.use(attachAuthHeader);

const benchmarker = axios.create({
  baseURL: urls.benchmarker
});
benchmarker.interceptors.request.use(attachAuthHeader);

const halsteader = axios.create({
  baseURL: urls.halsteader
});
halsteader.interceptors.request.use(attachAuthHeader);

const predictor = axios.create({
  baseURL: urls.predictor
});
predictor.interceptors.request.use(attachAuthHeader);

const list = async (object, api = 'backend', params) => {
  const axiosOptions = {
    method: 'GET',
    url: object,
    params
  };
  
  switch (api) {
    case "backend":
      return backend(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "orchestrator":
      return orchestrator(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "benchmarker":
      return benchmarker(axiosOptions).catch(err=>{
        console.log(err)
      })
    default:
      break;
  }
  
}

const get = async (object,api="backend") => {
  
  const axiosOptions = {
    method: 'GET',
    url: object
  };
  
  switch (api) {
    case "backend":
      return backend(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "orchestrator":
      return orchestrator(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "benchmarker":
      return benchmarker(axiosOptions).catch(err=>{
        console.log(err)
      })
    default:
      break;
  }
  
}

const post = async (object, dt , api="backend") => {
  
  const axiosOptions = {
    method: 'POST',
    data: dt,
    url: object
  };
  
  switch (api) {
    case "backend":
      return backend(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "orchestrator":
      return orchestrator(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "benchmarker":
      return benchmarker(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "halsteader":
      return halsteader(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "predictor":
      return predictor(axiosOptions).catch(err=>{
        console.log(err)
      })
    default:
      break;
  }
  
}

const put = async (object, dt , api="backend") => {
  
  const axiosOptions = {
    method: 'PUT',
    data: dt,
    url: object
  };
  
  switch (api) {
    case "backend":
      return backend(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "orchestrator":
      return orchestrator(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "benchmarker":
      return benchmarker(axiosOptions).catch(err=>{
        console.log(err)
      })
    default:
      break;
  }
  
}

const remove = async (object,api="backend") => {
  
  const axiosOptions = {
    method: 'DELETE',
    url: object
  };
  
  switch (api) {
    case "backend":
      return backend(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "orchestrator":
      return orchestrator(axiosOptions).catch(err=>{
        console.log(err)
      })
    case "benchmarker":
      return benchmarker(axiosOptions).catch(err=>{
        console.log(err)
      })
    default:
      break;
  }
  
}

export const api = {
  urls,
  backendClient: backend,
  list,
  get,
  post,
  put,
  remove
};
