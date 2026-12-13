exports.up = function (knex) {
  return knex.schema.table('tb_experiment', (table) => {
    table.jsonb('default_overrides').defaultTo(null);
  });
};

exports.down = function (knex) {
  return knex.schema.table('tb_experiment', (table) => {
    table.dropColumn('default_overrides');
  });
};
