const INITIAL_INPUT_LEVELS = [
  {
    name: 'Default',
    slug: 'default',
    description: 'Standard / default workload volume for benchmarks without explicit level',
    active: 1
  },
  {
    name: 'Low',
    slug: 'low',
    description: 'Low input volume / small payload workload',
    active: 1
  },
  {
    name: 'Medium',
    slug: 'medium',
    description: 'Medium input volume / moderate payload workload',
    active: 1
  },
  {
    name: 'High',
    slug: 'high',
    description: 'High input volume / heavy payload workload',
    active: 1
  }
];

exports.up = async function (knex) {
  await knex.schema.createTable('tb_input_level', (table) => {
    table.increments('id').primary();
    table.string('name', 120).notNull();
    table.string('slug', 60).notNull().unique();
    table.string('description', 500);
    table.smallint('active').defaultTo(1).notNull();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  await knex('tb_input_level').insert(INITIAL_INPUT_LEVELS);

  await knex.schema.table('tb_benchmark', (table) => {
    table
      .integer('id_input_level')
      .references('id')
      .inTable('tb_input_level')
      .onDelete('SET NULL');
  });

  await knex.raw(`
    UPDATE tb_benchmark b
    SET id_input_level = il.id
    FROM tb_input_level il
    WHERE LOWER(b.input_level) = LOWER(il.slug)
  `);
};

exports.down = async function (knex) {
  await knex.schema.table('tb_benchmark', (table) => {
    table.dropColumn('id_input_level');
  });
  await knex.schema.dropTableIfExists('tb_input_level');
};
