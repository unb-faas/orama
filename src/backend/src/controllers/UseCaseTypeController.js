const dao = require('../dao/UseCaseTypeDAO');

module.exports = () => {
  const get = async (req, res) => {
    try {
      const result = await dao.getById(req.params.id);
      if (!result || !result.id) return res.status(404).json({ error: 'Use Case Type not found' });
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const list = async (req, res) => {
    try {
      const result = await dao.getPage(req.query);
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const create = async (req, res) => {
    try {
      const created = await dao.create(req.body);
      return res.status(200).json(created);
    } catch (error) {
      if (String(error).includes('unique') || String(error).includes('duplicate')) {
        return res.status(400).json({ error: 'A Use Case Type with this slug already exists.' });
      }
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const update = async (req, res) => {
    try {
      const updated = await dao.update(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Use Case Type not found' });
      return res.status(200).json(updated);
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  const remove = async (req, res) => {
    try {
      const count = await dao.remove(req.params.id);
      if (!count) return res.status(404).json({ error: 'Use Case Type not found' });
      return res.status(200).json({ deleted: count });
    } catch (error) {
      return res.status(500).json(`Error: ${error}`);
    }
  };

  return {
    get,
    list,
    create,
    update,
    remove
  };
};
