const conn = require('../database/connection')
const paginationUtils = require('../utils/pagination')

const table='tb_benchmark as a'
const defaultFields = [
    'a.id',
    'a.name',
    'a.description',
    'a.concurrences',
    'a.repetitions',
    'a.id_usecase',
    'a.parameters',
    'a.activation_url',
    'a.warm_up',
    'a.seconds_between_concurrences',
    'a.seconds_between_concurrences_majored_by_concurrence',
    'a.seconds_between_repetitions',
    'a.timeout',
    'a.input_level',
    'a.id_input_level',
    'il.name as input_level_name',
    'u.id_provider',
    'p.acronym as provider_acronym',
    'u.acronym as usecase_acronym',
]
.concat(conn.raw("(select count(*) from tb_benchmark_execution as b where id_benchmark = a.id and b.finished = 0) as execution_running "))
.concat(conn.raw("(select count(*) from tb_benchmark_execution as b where id_benchmark = a.id and b.finished = -1 and b.id = (select max(id) from tb_benchmark_execution where id_benchmark = a.id)) as execution_error "))

const getById = async (id) => {
    /* Querying */
    let query = conn(table)
                    .join('tb_usecase as u', 'a.id_usecase', '=', 'u.id')
                    .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
                    .leftJoin('tb_input_level as il', 'a.id_input_level', '=', 'il.id')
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
                    .join('tb_usecase as u', 'a.id_usecase', '=', 'u.id')
                    .join('tb_provider as p', 'u.id_provider', '=', 'p.id')
                    .leftJoin('tb_input_level as il', 'a.id_input_level', '=', 'il.id')
    
    /* Filtering */
    if(queryParams.usecase_active) {
        query = query.andWhere("u.active", "=", queryParams.usecase_active)                   
    }

    if(queryParams.filterName) {
        query = query.andWhereRaw("(LOWER(a.name) LIKE ? or LOWER(u.name) LIKE ? or LOWER(u.acronym) LIKE ? or LOWER(p.name) LIKE ? or LOWER(p.acronym) LIKE ? )", [`%${queryParams.filterName.toLowerCase()}%`, `%${queryParams.filterName.toLowerCase()}%`, `%${queryParams.filterName.toLowerCase()}%`, `%${queryParams.filterName.toLowerCase()}%`, `%${queryParams.filterName.toLowerCase()}%`])                        
    }
   
    if(queryParams.provider_active) {
        query = query.andWhere("p.active", "=", queryParams.provider_active)                        
    }

    if(queryParams.onlyWithExecutions == "true") {
        query = query.andWhereRaw("(select count(*) from tb_benchmark_execution where id_benchmark = a.id) > 0")                   
    }

    if(queryParams.id_provider !== undefined && queryParams.id_provider !== '') {
        const providerIds = String(queryParams.id_provider)
            .split(',')
            .map((id) => parseInt(id.trim(), 10))
            .filter((id) => !Number.isNaN(id));
        if (providerIds.length > 0) {
            query = query.whereIn("u.id_provider", providerIds);
        }
    }

    if(queryParams.id_usecase !== undefined && queryParams.id_usecase !== '') {
        const usecaseIds = String(queryParams.id_usecase)
            .split(',')
            .map((id) => parseInt(id.trim(), 10))
            .filter((id) => !Number.isNaN(id));
        if (usecaseIds.length > 0) {
            query = query.whereIn("a.id_usecase", usecaseIds);
        }
    }

    if(queryParams.statuses !== undefined && queryParams.statuses !== '') {
        const statusList = String(queryParams.statuses)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        if (statusList.length > 0) {
            const readySql = "(u.urls is not null and jsonb_typeof(u.urls::jsonb) = 'object' and a.activation_url is not null and a.activation_url <> '' and exists (select 1 from jsonb_each(u.urls::jsonb) as p(k, v) where jsonb_typeof(v) = 'object' and coalesce(v ->> a.activation_url, '') <> ''))";
            query = query.where(function () {
                if (statusList.includes('ready')) {
                    this.orWhereRaw(readySql);
                }
                if (statusList.includes('idle')) {
                    this.orWhereRaw(`not ${readySql}`);
                }
                if (statusList.includes('with_executions')) {
                    this.orWhereRaw("(select count(*) from tb_benchmark_execution where id_benchmark = a.id) > 0");
                }
            });
        }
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
        let orderBy = (queryParams.orderBy === "provider") ? "provider_acronym" : queryParams.orderBy
        orderBy = (queryParams.orderBy === "usecase") ? "usecase_acronym" : orderBy
        query = query.orderBy(queryParams.orderBy, queryParams.order);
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

const syncInputLevel = async (params) => {
    const data = { ...params };
    if (data.id_input_level) {
        const il = await conn('tb_input_level').where('id', data.id_input_level).first();
        if (il) data.input_level = il.slug;
    } else if (data.input_level) {
        const il = await conn('tb_input_level').whereRaw('LOWER(slug) = ?', [String(data.input_level).toLowerCase()]).first();
        if (il) data.id_input_level = il.id;
    }
    return data;
};

const create = async (params) => {
    const payload = await syncInputLevel(params);
    const rows = await conn(table)
        .returning('id')
        .insert(payload)
    return rows.map(row => (typeof row === 'object' && row !== null && 'id' in row) ? row.id : row)
}

const update = async (id,params) => {
    const payload = await syncInputLevel(params);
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