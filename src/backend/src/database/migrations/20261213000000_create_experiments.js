exports.up = function (knex) {
  return knex.schema
    .createTable('tb_experiment', (table) => {
      table.increments('id').primary();
      table.string('name', 200).notNull();
      table.string('description', 600);
      table.smallint('reprovision_between_repetitions').defaultTo(0).notNull();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    })
    .createTable('tb_experiment_benchmark', (table) => {
      table.increments('id').primary();
      table
        .integer('id_experiment')
        .references('id')
        .inTable('tb_experiment')
        .onDelete('CASCADE')
        .notNull();
      table
        .integer('id_benchmark')
        .references('id')
        .inTable('tb_benchmark')
        .onDelete('CASCADE')
        .notNull();
      table.integer('position').defaultTo(0).notNull();
      table.jsonb('overrides');
    })
    .createTable('tb_experiment_run', (table) => {
      table.increments('id').primary();
      table
        .integer('id_experiment')
        .references('id')
        .inTable('tb_experiment')
        .onDelete('CASCADE')
        .notNull();
      table.integer('round_number').notNull();
      table.string('status', 30).defaultTo('running').notNull();
      table.string('current_step', 300);
      table.timestamp('started_at').defaultTo(knex.fn.now());
      table.timestamp('finished_at');
      table.text('error');
    })
    .createTable('tb_experiment_run_item', (table) => {
      table.increments('id').primary();
      table
        .integer('id_experiment_run')
        .references('id')
        .inTable('tb_experiment_run')
        .onDelete('CASCADE')
        .notNull();
      table
        .integer('id_experiment_benchmark')
        .references('id')
        .inTable('tb_experiment_benchmark')
        .onDelete('CASCADE')
        .notNull();
      table
        .integer('id_benchmark')
        .references('id')
        .inTable('tb_benchmark')
        .onDelete('CASCADE')
        .notNull();
      table
        .integer('id_benchmark_execution')
        .references('id')
        .inTable('tb_benchmark_execution')
        .onDelete('SET NULL');
      table.string('status', 30).defaultTo('pending').notNull();
      table.text('message');
      table.timestamp('started_at');
      table.timestamp('finished_at');
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('tb_experiment_run_item')
    .dropTableIfExists('tb_experiment_run')
    .dropTableIfExists('tb_experiment_benchmark')
    .dropTableIfExists('tb_experiment');
};
