import * as apigw from 'aws-cdk-lib/aws-apigateway';

export const startPreProcessResponseModel: apigw.ModelOptions = {
  contentType: "application/json",
  schema: {
    type: apigw.JsonSchemaType.OBJECT,
    properties: {
      preProcessId: { 
        type: apigw.JsonSchemaType.STRING,
        description: "The unique identifier for the started pre-process job.",
        default: "12345-abcde-67890",
      },
    },
  },
};
