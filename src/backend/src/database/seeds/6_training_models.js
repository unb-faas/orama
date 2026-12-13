exports.seed = async function (knex) {
  const models = [
    {
      id: 1,
      name: 'Dense',
      architecture: 'Dense',
      description: 'Feed-forward Multi-Layer Perceptron (MLP) baseline for tabular Halstead + concurrency prediction.',
      hyperparameters: JSON.stringify({
        learning_rate: 0.011310861746975967,
        loss_function: 'mean_squared_error',
        start_neurons: 16,
        max_neurons: 32,
        dropout: false
      }),
      active: 1
    },
    {
      id: 2,
      name: 'LSTM',
      architecture: 'LSTM',
      description: 'Long Short-Term Memory recurrent architecture adapted for feature sequence modeling.',
      hyperparameters: JSON.stringify({
        learning_rate: 0.011868258192468973,
        loss_function: 'mean_squared_error',
        start_neurons: 32,
        max_neurons: 32,
        dropout: false
      }),
      active: 1
    },
    {
      id: 3,
      name: 'BLSTM',
      architecture: 'BLSTM',
      description: 'Bidirectional LSTM architecture capturing forward and backward feature interactions (default predictor model).',
      hyperparameters: JSON.stringify({
        learning_rate: 0.012410865746975944,
        loss_function: 'mean_squared_error',
        start_neurons: 32,
        max_neurons: 32,
        dropout: false
      }),
      active: 1
    },
    {
      id: 4,
      name: 'Random Forest',
      architecture: 'Random Forest',
      description: 'Ensemble of decision trees (RandomForestRegressor) for tabular Halstead + concurrency prediction.',
      hyperparameters: JSON.stringify({
        n_estimators: 100,
        max_depth: null,
        min_samples_split: 2
      }),
      active: 1
    },
    {
      id: 5,
      name: 'GBDT',
      architecture: 'GBDT',
      description: 'Gradient Boosted Decision Trees supporting HistGradientBoosting, GradientBoosting, XGBoost, and LightGBM regressors.',
      hyperparameters: JSON.stringify({
        regressor: 'HistGradientBoosting',
        n_estimators: 200,
        learning_rate: 0.05,
        max_depth: 6,
        min_samples_leaf: 10,
        subsample: 0.8,
        l2_regularization: 0.1,
        loss: 'squared_error'
      }),
      active: 1
    },
    {
      id: 6,
      name: 'SVR',
      architecture: 'SVR',
      description: 'Support Vector Regression with RBF/linear/poly kernels on standardized Halstead + workload features.',
      hyperparameters: JSON.stringify({
        kernel: 'rbf',
        C: 10.0,
        epsilon: 0.1,
        gamma: 'scale',
        degree: 3
      }),
      active: 1
    }
  ];

  for (const m of models) {
    const existing = await knex('tb_ml_model').where('id', m.id).first();
    if (!existing) {
      await knex('tb_ml_model').insert(m);
    } else {
      await knex('tb_ml_model').where('id', m.id).update(m);
    }
  }
  await knex.schema.raw('ALTER SEQUENCE tb_ml_model_id_seq RESTART WITH 10;');

  const existingConfig = await knex('tb_predictor_config').first();
  if (!existingConfig) {
    await knex('tb_predictor_config').insert({
      id_training_run: null,
      id_ml_model: 3,
      model_name: 'Built-in BLSTM (Halstead_20251117)',
      architecture: 'BLSTM',
      artifact_dir: '/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/',
      model_file: 'model_BLSTM.keras'
    });
  }
};
