exports.seed = async function (knex, Promise) {
  let now = new Date().toISOString();
  await knex("tb_usecase")
    .then(function () {
      // Inserts seed entries
      return knex("tb_usecase").insert([

        //  Calculators

        {     
          id: 300,
          name: "AFC Calculator US-east",
          acronym: "afccalc",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-east-1"
          }
        },
        
        
        {     
          id: 301,
          name: "AFC Calculator US-west",
          acronym: "afccalc",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-west-1"
          }
        },
        
        {     
          id: 302,
          name: "AFC Calculator Europe",
          acronym: "afccalc",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "eu-central-1"
          }
        },
        
        {     
          id: 303,
          name: "AFC Calculator Asia",
          acronym: "afccalc",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "cn-hongkong"
          }
        },
        {     
          id: 304,
          name: "AFC Calculator Singapore",
          acronym: "afccalc",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "ap-southeast-1"
          }
        },

        //  Databases

        {
          id: 310,
          name: "AFC for Database (TableStore) US-East",
          acronym: "afc2tablestore",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-east-1"
          }
        },

        {
          id: 311,
          name: "AFC for Database (TableStore) US-West",
          acronym: "afc2tablestore",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-west-1"
          }
        },
        {
          id: 312,
          name: "AFC for Database (TableStore) Europe",
          acronym: "afc2tablestore",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "eu-central-1"
          }
        },
        {
          id: 313,
          name: "AFC for Database (TableStore) Asia",
          acronym: "afc2tablestore",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "cn-hongkong"
          }
        },
        {
          id: 314,
          name: "AFC for Database (TableStore) Singapore",
          acronym: "afc2tablestore",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "ap-southeast-1"
          }
        },

        //  Object Storages

        {     
          id: 320,
          name: "AFC for Object storage (OSS) US-East",
          acronym: "afc2oss",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-east-1"
          }
        },

        {     
          id: 321,
          name: "AFC for Object storage (OSS) US-West",
          acronym: "afc2oss",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "us-west-1"
          }
        },

        {     
          id: 322,
          name: "AFC for Object storage (OSS) Europe",
          acronym: "afc2oss",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "eu-central-1"
          }
        },

        {     
          id: 323,
          name: "AFC for Object storage (OSS) Asia",
          acronym: "afc2oss",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "cn-hongkong"
          }
        },

        {     
          id: 324,
          name: "AFC for Object storage (OSS) Singapore",
          acronym: "afc2oss",
          active: 1,
          id_provider:3,
          provisionable: 1,
          parameters:{
            region: "ap-southeast-1"
          }
        },

        // Sequence Aligner (FaaS) for AFMC framework

        {
          id: 394,
          name: "AFC (512mb) with sequence aligner",
          acronym: "afcaligner",
          active: 1,
          id_provider: 3,
          provisionable: 1,
          parameters: { memory: 512 }
        },
        {
          id: 395,
          name: "AFC (1024mb) with sequence aligner",
          acronym: "afcaligner",
          active: 1,
          id_provider: 3,
          provisionable: 1,
          parameters: { memory: 1024 }
        },
        {
          id: 396,
          name: "AFC (2048mb) with sequence aligner",
          acronym: "afcaligner",
          active: 1,
          id_provider: 3,
          provisionable: 1,
          parameters: { memory: 2048 }
        },
        {
          id: 397,
          name: "AFC (4096mb) with sequence aligner",
          acronym: "afcaligner",
          active: 1,
          id_provider: 3,
          provisionable: 1,
          parameters: { memory: 4096 }
        },
       
      ]);
    });
  
};
