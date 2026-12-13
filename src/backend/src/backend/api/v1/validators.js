const { celebrate, Joi, Segments } = require('celebrate');

const idParamSchema = Joi.object({
  id: Joi.number().integer().min(0).required()
});

const idParam = celebrate({
  [Segments.PARAMS]: idParamSchema
});

const runIdParam = celebrate({
  [Segments.PARAMS]: Joi.object({
    runId: Joi.number().integer().min(1).required()
  })
});

const experimentItemParams = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().min(0).required(),
    itemId: Joi.number().integer().min(0).required()
  })
});

const downloadFileParams = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().min(0).required(),
    type: Joi.string().valid('csv', 'json').required()
  })
});

const providerCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(255).required(),
    acronym: Joi.string().trim().min(1).max(20).required(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    costs: Joi.object().allow(null).optional()
  }).unknown(true)
});

const providerUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(255).optional(),
    acronym: Joi.string().trim().min(1).max(20).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    costs: Joi.object().allow(null).optional()
  }).min(1).unknown(true)
});

const usecaseCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(500).required(),
    acronym: Joi.string().trim().min(1).max(20).required(),
    type: Joi.string().trim().allow('', null).max(60).optional(),
    id_usecase_type: Joi.number().integer().min(1).allow(null).optional(),
    id_provider: Joi.number().integer().min(0).required(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    provisionable: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    parameters: Joi.object().allow(null).optional(),
    urls: Joi.object().allow(null).optional()
  }).unknown(true)
});

const usecaseUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(500).optional(),
    acronym: Joi.string().trim().min(1).max(20).optional(),
    type: Joi.string().trim().allow('', null).max(60).optional(),
    id_usecase_type: Joi.number().integer().min(1).allow(null).optional(),
    id_provider: Joi.number().integer().min(0).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    provisionable: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional(),
    parameters: Joi.object().allow(null).optional(),
    urls: Joi.object().allow(null).optional()
  }).min(1).unknown(true)
});

const benchmarkCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    id_usecase: Joi.number().integer().min(0).required(),
    repetitions: Joi.number().integer().min(1).required(),
    concurrences: Joi.object({
      list: Joi.array().items(Joi.number().integer().min(1)).min(1).required()
    }).required(),
    description: Joi.string().allow('', null).max(600).optional(),
    parameters: Joi.object().allow(null).optional(),
    activation_url: Joi.string().allow('', null).max(30).optional(),
    warm_up: Joi.number().integer().valid(0, 1).optional(),
    seconds_between_concurrences: Joi.number().integer().min(0).optional(),
    seconds_between_concurrences_majored_by_concurrence: Joi.number().integer().valid(0, 1).optional(),
    seconds_between_repetitions: Joi.number().integer().min(0).optional(),
    timeout: Joi.number().integer().min(0).optional(),
    input_level: Joi.string().trim().allow('', null).max(60).optional(),
    id_input_level: Joi.number().integer().min(1).allow(null).optional()
  }).unknown(true)
});

const benchmarkUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).optional(),
    id_usecase: Joi.number().integer().min(0).optional(),
    repetitions: Joi.number().integer().min(1).optional(),
    concurrences: Joi.object({
      list: Joi.array().items(Joi.number().integer().min(1)).min(1).required()
    }).optional(),
    description: Joi.string().allow('', null).max(600).optional(),
    parameters: Joi.object().allow(null).optional(),
    activation_url: Joi.string().allow('', null).max(30).optional(),
    warm_up: Joi.number().integer().valid(0, 1).optional(),
    seconds_between_concurrences: Joi.number().integer().min(0).optional(),
    seconds_between_concurrences_majored_by_concurrence: Joi.number().integer().valid(0, 1).optional(),
    seconds_between_repetitions: Joi.number().integer().min(0).optional(),
    timeout: Joi.number().integer().min(0).optional(),
    input_level: Joi.string().trim().allow('', null).max(60).optional(),
    id_input_level: Joi.number().integer().min(1).allow(null).optional()
  }).min(1).unknown(true)
});

const benchmarkExecutionCreate = celebrate({
  [Segments.BODY]: Joi.object({
    id_benchmark: Joi.number().integer().min(0).required(),
    results: Joi.object().optional()
  }).unknown(true)
});

const benchmarkExecutionUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object().min(1).unknown(true)
});

const factorialDesignCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(60).required(),
    benchmarks: Joi.object().required()
  }).unknown(true)
});

const factorialDesignUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(60).optional(),
    benchmarks: Joi.object().optional()
  }).min(1).unknown(true)
});

const workerCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).required(),
    uuid: Joi.string().trim().min(1).optional()
  }).unknown(true)
});

const workerUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object().min(1).unknown(true)
});

const experimentCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    description: Joi.string().allow('', null).max(600).optional(),
    reprovision_between_repetitions: Joi.alternatives()
      .try(Joi.number().integer().valid(0, 1), Joi.boolean())
      .optional(),
    default_overrides: Joi.object().allow(null).optional(),
    items: Joi.array()
      .items(
        Joi.object({
          id_benchmark: Joi.number().integer().min(0).required(),
          position: Joi.number().integer().min(0).optional(),
          overrides: Joi.object().allow(null).optional()
        })
      )
      .min(1)
      .required()
  }).unknown(true)
});

const experimentUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).optional(),
    description: Joi.string().allow('', null).max(600).optional(),
    reprovision_between_repetitions: Joi.alternatives()
      .try(Joi.number().integer().valid(0, 1), Joi.boolean())
      .optional(),
    default_overrides: Joi.object().allow(null).optional(),
    items: Joi.array()
      .items(
        Joi.object({
          id_benchmark: Joi.number().integer().min(0).required(),
          position: Joi.number().integer().min(0).optional(),
          overrides: Joi.object().allow(null).optional()
        })
      )
      .optional()
  }).min(1).unknown(true)
});

const mlModelCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).required(),
    architecture: Joi.string().trim().valid('Dense', 'LSTM', 'BLSTM', 'Random Forest', 'GBDT', 'SVR').required(),
    description: Joi.string().allow('', null).max(600).optional(),
    hyperparameters: Joi.object().allow(null).optional(),
    active: Joi.number().integer().valid(0, 1).optional()
  }).unknown(true)
});

const mlModelUpdate = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().integer().min(1).required()
  }),
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(200).optional(),
    architecture: Joi.string().trim().valid('Dense', 'LSTM', 'BLSTM', 'Random Forest', 'GBDT', 'SVR').optional(),
    description: Joi.string().allow('', null).max(600).optional(),
    hyperparameters: Joi.object().allow(null).optional(),
    active: Joi.number().integer().valid(0, 1).optional()
  }).min(1).unknown(true)
});

const predictorConfigUpdate = celebrate({
  [Segments.BODY]: Joi.object({
    id_training_run: Joi.number().integer().min(1).allow(null).optional(),
    id_ml_model: Joi.number().integer().min(1).allow(null).optional(),
    model_label: Joi.string().trim().min(1).max(200).required(),
    artifact_dir: Joi.string().trim().min(1).max(500).required(),
    model_file: Joi.string().trim().min(1).max(200).required()
  }).unknown(true)
});

const usecaseTypeCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(120).required(),
    slug: Joi.string().trim().allow('', null).max(60).optional(),
    description: Joi.string().allow('', null).max(500).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional()
  }).unknown(true)
});

const usecaseTypeUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(120).optional(),
    slug: Joi.string().trim().allow('', null).max(60).optional(),
    description: Joi.string().allow('', null).max(500).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional()
  }).min(1).unknown(true)
});

const inputLevelCreate = celebrate({
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(120).required(),
    slug: Joi.string().trim().allow('', null).max(60).optional(),
    description: Joi.string().allow('', null).max(500).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional()
  }).unknown(true)
});

const inputLevelUpdate = celebrate({
  [Segments.PARAMS]: idParamSchema,
  [Segments.BODY]: Joi.object({
    name: Joi.string().trim().min(1).max(120).optional(),
    slug: Joi.string().trim().allow('', null).max(60).optional(),
    description: Joi.string().allow('', null).max(500).optional(),
    active: Joi.alternatives().try(Joi.number().integer().valid(0, 1), Joi.boolean()).optional()
  }).min(1).unknown(true)
});

module.exports = {
  idParam,
  runIdParam,
  experimentItemParams,
  downloadFileParams,
  providerCreate,
  providerUpdate,
  usecaseCreate,
  usecaseUpdate,
  benchmarkCreate,
  benchmarkUpdate,
  benchmarkExecutionCreate,
  benchmarkExecutionUpdate,
  factorialDesignCreate,
  factorialDesignUpdate,
  workerCreate,
  workerUpdate,
  experimentCreate,
  experimentUpdate,
  mlModelCreate,
  mlModelUpdate,
  predictorConfigUpdate,
  usecaseTypeCreate,
  usecaseTypeUpdate,
  inputLevelCreate,
  inputLevelUpdate
};
