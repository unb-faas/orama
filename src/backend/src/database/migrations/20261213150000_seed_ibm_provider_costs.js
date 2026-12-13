exports.up = async function (knex) {
  await knex('tb_provider')
    .where('acronym', 'ilike', 'IBM')
    .whereNull('costs')
    .update({
      costs: JSON.stringify({
        'code-engine-standard': {
          hit: 0.000000538,
          gb_s: 0.00000356,
          vcpu_s: 0.00003431
        }
      })
    });
};

exports.down = async function () {};
