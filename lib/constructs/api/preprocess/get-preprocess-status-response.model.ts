import * as apigw from 'aws-cdk-lib/aws-apigateway';

export const getPreProcessStatusResponseModel: apigw.ModelOptions = {
  contentType: "application/json",
  schema: {
    type: apigw.JsonSchemaType.OBJECT,
    properties: {
      preProcessId: { 
        type: apigw.JsonSchemaType.STRING,
        default: "12345-abcde-67890",
      },
      status: { 
        type: apigw.JsonSchemaType.STRING,
        description: "Current status of the pre-process job (e.g., RUNNING, SUCCEEDED, FAILED).",
        default: "SUCCEEDED",
      },
      searchTerm: { 
        type: apigw.JsonSchemaType.STRING,
        default: "danos morais",
      },
      documentCount: { 
        type: apigw.JsonSchemaType.INTEGER,
        description: "Number of documents processed so far.",
        default: 150,
      },
      createdAt: { 
        type: apigw.JsonSchemaType.STRING,
        format: "date-time",
        default: "2023-10-27T10:00:00Z",
      },
    },
  },
};
