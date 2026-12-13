exports.up = async function (knex) {
  await knex.schema.table('tb_benchmark', (table) => {
    table.string('input_level', 20).defaultTo('medium').notNull();
  });

  // Backfill from parameters->>'input_level' when present (e.g. aligner benchmarks)
  await knex.raw(`
    UPDATE tb_benchmark
    SET input_level = LOWER(parameters::jsonb ->> 'input_level')
    WHERE parameters IS NOT NULL
      AND jsonb_typeof(parameters::jsonb) = 'object'
      AND LOWER(COALESCE(parameters::jsonb ->> 'input_level', '')) IN ('low', 'medium', 'high')
  `);

  // Fallback backfill by benchmark name for rows without parameters.input_level
  await knex('tb_benchmark')
    .where('name', 'ilike', '%low%')
    .update({ input_level: 'low' });
  await knex('tb_benchmark')
    .where('name', 'ilike', '%high%')
    .update({ input_level: 'high' });
  await knex('tb_benchmark')
    .where('name', 'ilike', '%medium%')
    .update({ input_level: 'medium' });
};

exports.down = async function (knex) {
  await knex.schema.table('tb_benchmark', (table) => {
    table.dropColumn('input_level');
  });
};
