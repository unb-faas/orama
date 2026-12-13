exports.up = async function (knex) {
  await knex.schema.table('tb_usecase', (table) => {
    table.string('type', 60).defaultTo('other');
  });

  // Backfill existing seeded/created usecases by acronym
  await knex('tb_usecase')
    .where('acronym', 'ilike', '%calc%')
    .update({ type: 'calculator' });
  await knex('tb_usecase')
    .where(function () {
      this.where('acronym', 'ilike', '%s3%')
        .orWhere('acronym', 'ilike', '%storage%')
        .orWhere('acronym', 'ilike', '%oss%')
        .orWhere('acronym', 'ilike', '%cos%');
    })
    .andWhere('acronym', 'not ilike', '%cosmos%')
    .update({ type: 'object_storage' });
  await knex('tb_usecase')
    .where(function () {
      this.where('acronym', 'ilike', '%dynamo%')
        .orWhere('acronym', 'ilike', '%firestore%')
        .orWhere('acronym', 'ilike', '%cosmos%')
        .orWhere('acronym', 'ilike', '%tablestore%')
        .orWhere('acronym', 'ilike', '%cloudant%');
    })
    .update({ type: 'dbaas' });
  await knex('tb_usecase')
    .where('acronym', 'ilike', '%align%')
    .update({ type: 'genetic_aligner' });

  await knex.schema.createTable('tb_ml_model', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNull();
    table.string('architecture', 40).notNull(); // Dense, LSTM, BLSTM
    table.string('description', 500);
    table.jsonb('hyperparameters').defaultTo('{}');
    table.smallint('active').defaultTo(1).notNull();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('tb_training_run', (table) => {
    table.increments('id').primary();
    table.string('name', 200).notNull();
    table.string('status', 30).defaultTo('pending').notNull();
    table.string('current_step', 300);
    table.string('dataset_source', 30).defaultTo('executions').notNull(); // executions | uploaded_csv
    table.string('dataset_filename', 255);
    table.jsonb('dataset_stats');
    table.jsonb('preprocessing_config');
    table.jsonb('model_ids');
    table.jsonb('results');
    table.text('error');
    table.timestamp('started_at').defaultTo(knex.fn.now());
    table.timestamp('finished_at');
  });

  await knex.schema.createTable('tb_predictor_config', (table) => {
    table.increments('id').primary();
    table
      .integer('id_training_run')
      .references('id')
      .inTable('tb_training_run')
      .onDelete('SET NULL');
    table
      .integer('id_ml_model')
      .references('id')
      .inTable('tb_ml_model')
      .onDelete('SET NULL');
    table.string('model_name', 100).notNull();
    table.string('architecture', 40).notNull();
    table.string('artifact_dir', 500).notNull();
    table.string('model_file', 200).notNull();
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('tb_predictor_config');
  await knex.schema.dropTableIfExists('tb_training_run');
  await knex.schema.dropTableIfExists('tb_ml_model');
  await knex.schema.table('tb_usecase', (table) => {
    table.dropColumn('type');
  });
};
