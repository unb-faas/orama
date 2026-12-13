const conn = require('../database/connection')
const paginationUtils = require('../utils/pagination')

const table='tb_usecase as a'
const defaultFields = [
    'a.id',
    'a.name',
    'a.acronym',
    'a.type',
    'a.id_usecase_type',
    'ut.name as type_name',
    'a.active',
    'a.provisionable',
    'a.urls',
    'a.parameters',
    'a.provision_started_at',
    'a.provision_finished_at',
    'a.unprovision_started_at',
    'a.unprovision_finished_at', 
    'a.id_provider',  
    'p.acronym as provider_acronym'
]

const getById = async (id) => {
    /* Querying */
    let query = conn(table)
                    .join('tb_provider as p', 'a.id_provider', '=', 'p.id')
                    .leftJoin('tb_usecase_type as ut', 'a.id_usecase_type', '=', 'ut.id')

    /* Filtering */
    query = query
            .select(defaultFields)
            .andWhere('a.id', '=', id);
    let result = await query;
    if(result.length <= 0)
        return {};
    return result[0];
}

const getPage = async (queryParams) => {
    let pagination = paginationUtils.extractPagination(queryParams);  
    let result = {
        total: 0,
        count: 0,
        data: []
    };

    /* Querying */
    let query = conn(table)
                    .join('tb_provider as p', 'a.id_provider', '=', 'p.id')
                    .leftJoin('tb_usecase_type as ut', 'a.id_usecase_type', '=', 'ut.id')
    
    /* Filtering */
    if(queryParams.provider_active) {
        query = query.andWhere("p.active", "=", queryParams.provider_active)                        
    }

    if(queryParams.id_provider !== undefined && queryParams.id_provider !== '') {
        const providerIds = String(queryParams.id_provider)
            .split(',')
            .map((id) => parseInt(id.trim(), 10))
            .filter((id) => !Number.isNaN(id));
        if (providerIds.length > 0) {
            query = query.whereIn("a.id_provider", providerIds);
        }
    }
    
    if(queryParams.active) {
        query = query.andWhere(
                        "a.active", "=", queryParams.active)                        
    }

    if(queryParams.filterName) {
        query = query.andWhereRaw("(LOWER(p.acronym) LIKE ? or LOWER(p.name) LIKE ? or LOWER(a.name) LIKE ? or LOWER(a.acronym) LIKE ?)", [`%${queryParams.filterName.toLowerCase()}%`,`%${queryParams.filterName.toLowerCase()}%`,`%${queryParams.filterName.toLowerCase()}%`,`%${queryParams.filterName.toLowerCase()}%`])                        
    }
   
    /* Counting */
    let total = await query.clone().count();
    if(!total) {
        total = 0;
    } else {
        total = parseInt(total[0].count)
    }

    /* Ordering */
    if(queryParams.orderBy && queryParams.order) {
        const orderBy = (queryParams.orderBy === "provider") ? "provider_acronym" : queryParams.orderBy
        query = query.orderBy(orderBy, queryParams.order);
    }
    pagination.sort.forEach(function (value) {
        query = query.orderBy(value.column, value.order);
    });     
    // It always must have a default ordering after all others, 
    // otherwise the listed elements may have unpredictable orders
    query = query.orderBy('a.id', 'asc');

    /* Pagination */
    query = query
                .select(defaultFields)
                .offset(pagination.page * pagination.size)
                .limit(pagination.size);
                 
    /* Executing */
    let data = await query.catch(err =>{return {error:err}});
    result.data = data;
    result.count = data.length;    
    result.total = total;

    return result;
}

const syncUseCaseType = async (params) => {
    const data = { ...params };
    if (data.id_usecase_type) {
        const t = await conn('tb_usecase_type').where('id', data.id_usecase_type).first();
        if (t) data.type = t.slug;
    } else if (data.type) {
        const t = await conn('tb_usecase_type').whereRaw('LOWER(slug) = ?', [String(data.type).toLowerCase()]).first();
        if (t) data.id_usecase_type = t.id;
    }
    return data;
};

const create = async (params) => {
    const payload = await syncUseCaseType(params);
    const rows = await conn(table)
        .returning('id')
        .insert(payload)
    return rows.map(row => (typeof row === 'object' && row !== null && 'id' in row) ? row.id : row)
}

const update = async (id,params) => {
    const payload = await syncUseCaseType(params);
    return conn(table)
        .where('id',"=",id)
        .update(payload)
}

const remove = (id) => {
    return conn(table)
        .where('id',"=",id)
        .del()
}

exports.getById = getById
exports.getPage = getPage
exports.create = create
exports.update = update
exports.remove = remove