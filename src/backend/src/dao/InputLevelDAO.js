const conn = require('../database/connection');
const paginationUtils = require('../utils/pagination');

const table = 'tb_input_level';

const getById = async (id) => {
  const rows = await conn(table).where('id', id);
  return rows[0] || {};
};

const getBySlug = async (slug) => {
  if (!slug) return null;
  const rows = await conn(table).whereRaw('LOWER(slug) = ?', [String(slug).toLowerCase()]);
  return rows[0] || null;
};

const getPage = async (queryParams = {}) => {
  const pagination = paginationUtils.extractPagination(queryParams);
  let query = conn(table);

  if (queryParams.active !== undefined && queryParams.active !== '') {
    query = query.andWhere('active', '=', Number(queryParams.active));
  }
  if (queryParams.filterName) {
    const term = `%${String(queryParams.filterName).toLowerCase()}%`;
    query = query.andWhere((qb) => {
      qb.whereRaw('LOWER(name) LIKE ?', [term])
        .orWhereRaw('LOWER(slug) LIKE ?', [term])
        .orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [term]);
    });
  }

  const totalQuery = await query.clone().count('id as total');
  const total = Number(totalQuery[0]?.total || 0);

  const data = await query
    .select('*')
    .orderBy('id', 'asc')
    .limit(pagination.size)
    .offset(pagination.page * pagination.size);

  return { total, count: data.length, data };
};

const create = async (payload) => {
  const slug = (payload.slug || payload.name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const [inserted] = await conn(table)
    .insert({
      name: payload.name,
      slug,
      description: payload.description || null,
      active: payload.active !== undefined ? Number(payload.active) : 1
    })
    .returning('*');
  return inserted;
};

const update = async (id, payload) => {
  const updateData = {};
  if (payload.name !== undefined) updateData.name = payload.name;
  if (payload.slug !== undefined) {
    updateData.slug = String(payload.slug)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.active !== undefined) updateData.active = Number(payload.active);

  const [updated] = await conn(table).where('id', id).update(updateData).returning('*');
  if (updated && updateData.slug) {
    await conn('tb_benchmark')
      .where('id_input_level', id)
      .update({ input_level: updated.slug });
  }
  return updated || null;
};

const remove = async (id) => {
  return conn(table).where('id', id).del();
};

module.exports = {
  getById,
  getBySlug,
  getPage,
  create,
  update,
  remove
};
