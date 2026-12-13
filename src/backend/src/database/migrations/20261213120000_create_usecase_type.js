const INITIAL_TYPES = [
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

exports.up = async function (knex) {
  await knex.schema.createTable('tb_usecase_type', (table) => {
    table.increments('id').primary();
    table.string('name', 120).notNull();
    table.string('slug', 60).notNull().unique();
    table.string('description', 500);
    table.smallint('active').defaultTo(1).notNull();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  await knex('tb_usecase_type').insert(INITIAL_TYPES);

  await knex.schema.table('tb_usecase', (table) => {
    table
      .integer('id_usecase_type')
      .references('id')
      .inTable('tb_usecase_type')
      .onDelete('SET NULL');
  });

  // Backfill id_usecase_type from existing tb_usecase.type
  await knex.raw(`
    UPDATE tb_usecase u
    SET id_usecase_type = t.id
    FROM tb_usecase_type t
    WHERE LOWER(u.type) = LOWER(t.slug)
  `);
};

exports.down = async function (knex) {
  await knex.schema.table('tb_usecase', (table) => {
    table.dropColumn('id_usecase_type');
  });
  await knex.schema.dropTableIfExists('tb_usecase_type');
};
