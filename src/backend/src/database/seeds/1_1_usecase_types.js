const USECASE_TYPES = [
  {
    name: 'Calculator',
    slug: 'calculator',
    description: 'Compute-bound mathematical or CPU calculation functions',
    active: 1
  },
  {
    name: 'API to Object Storage',
    slug: 'object_storage',
    description: 'CRUD APIs interacting with cloud object storage (S3, GCS, Blob, OSS, COS)',
    active: 1
  },
  {
    name: 'API to DBaaS',
    slug: 'dbaas',
    description: 'CRUD APIs interacting with managed NoSQL/database services',
    active: 1
  },
  {
    name: 'Genetic Sequences Aligner',
    slug: 'genetic_aligner',
    description: 'Bioinformatics pairwise sequence alignment workloads',
    active: 1
  }
];

exports.seed = async function (knex) {
  for (const item of USECASE_TYPES) {
    const existing = await knex('tb_usecase_type').where('slug', item.slug).first();
    if (!existing) {
      await knex('tb_usecase_type').insert(item);
    } else {
      await knex('tb_usecase_type').where('id', existing.id).update({
        name: item.name,
        description: item.description,
        active: item.active
      });
    }
  }
};
