exports.up = async function (knex) {
  await knex.schema.table('tb_training_run', (table) => {
    table.text('logs');
  });
};

exports.down = async function (knex) {
  await knex.schema.table('tb_training_run', (table) => {
    table.dropColumn('logs');
  });
};
