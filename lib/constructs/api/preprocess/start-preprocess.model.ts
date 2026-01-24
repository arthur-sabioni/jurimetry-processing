import * as apigw from 'aws-cdk-lib/aws-apigateway';

export const startPreProcessModel: apigw.ModelOptions = {
  contentType: "application/json",
  schema: {
    type: apigw.JsonSchemaType.OBJECT,
    properties: {
      searchTerm: { 
        type: apigw.JsonSchemaType.STRING,
        description: "The term to search for in the legal database.",
        default: "danos morais",
      },
      maxDocuments: { 
        type: apigw.JsonSchemaType.INTEGER,
        description: "Maximum number of documents to retrieve.",
        default: 10,
      },
    },
    required: ["searchTerm"],
  },
};
