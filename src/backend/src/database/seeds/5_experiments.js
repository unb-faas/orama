exports.seed = async function (knex) {
  const experiments = [
    {
      id: 1,
      name: 'Cross-Cloud Calculator Experiment',
      description:
        'Sequential provision -> benchmark -> unprovision experiment comparing Calculator FaaS across AWS Lambda, Google Cloud Functions, Azure Functions, Alibaba Function Compute, and IBM Code Engine.',
      reprovision_between_repetitions: 1,
      benchmarkIds: [0, 100, 200, 300, 600] // Lambda, GCF, AZF, AFC, IBM ICE Calc US-East
    },
    {
      id: 2,
      name: 'Cross-Cloud API to Object Storage Experiment',
      description:
        'Sequential provision -> benchmark -> unprovision experiment comparing Object Storage FaaS APIs across AWS S3, Google Cloud Storage, Azure Blob Storage, Alibaba OSS, and IBM Cloud Object Storage.',
      reprovision_between_repetitions: 1,
      benchmarkIds: [20, 120, 220, 320, 620] // Lambda->S3, GCF->GCS, AZF->Blob, AFC->OSS, IBM->COS
    },
    {
      id: 3,
      name: 'Cross-Cloud API to DBaaS Experiment',
      description:
        'Sequential provision -> benchmark -> unprovision experiment comparing NoSQL DBaaS FaaS APIs across AWS DynamoDB, Google Cloud Firestore, Azure Cosmos DB, Alibaba TableStore, and IBM Cloudant.',
      reprovision_between_repetitions: 1,
      benchmarkIds: [10, 110, 210, 310, 610] // Lambda->DynamoDB, GCF->Firestore, AZF->CosmosDB, AFC->TableStore, IBM->Cloudant
    },
    {
      id: 4,
      name: 'Cross-Cloud Genetic Sequence Aligner Experiment',
      description:
        'Sequential provision -> benchmark -> unprovision experiment comparing Hirschberg genetic sequence alignment (2048 MB tier) across AWS Lambda, GCP Cloud Functions, Azure Functions, Alibaba Function Compute, and IBM Code Engine.',
      reprovision_between_repetitions: 1,
      benchmarkIds: [95, 196, 291, 396, 696] // Lambda, GCF, AZF, AFC, IBM ICE 2048mb align
    }
  ];

  await knex('tb_experiment').del();

  for (const exp of experiments) {
    await knex('tb_experiment').insert({
      id: exp.id,
      name: exp.name,
      description: exp.description,
      reprovision_between_repetitions: exp.reprovision_between_repetitions
    });

    const existingBenchmarks = await knex('tb_benchmark')
      .whereIn('id', exp.benchmarkIds)
      .select('id');
    const validIds = new Set(existingBenchmarks.map((b) => b.id));

    const items = exp.benchmarkIds
      .filter((bid) => validIds.has(bid))
      .map((bid, idx) => ({
        id_experiment: exp.id,
        id_benchmark: bid,
        position: idx,
        overrides: null
      }));

    if (items.length > 0) {
      await knex('tb_experiment_benchmark').insert(items);
    }
  }

  await knex.schema.raw('ALTER SEQUENCE tb_experiment_id_seq RESTART WITH 100;');
};
