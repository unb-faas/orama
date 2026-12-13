const INPUT_LEVELS = [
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

exports.seed = async function (knex) {
  for (const item of INPUT_LEVELS) {
    const existing = await knex('tb_input_level').where('slug', item.slug).first();
    if (!existing) {
      await knex('tb_input_level').insert(item);
    } else {
      await knex('tb_input_level').where('id', existing.id).update({
        name: item.name,
        description: item.description,
        active: item.active
      });
    }
  }
};
