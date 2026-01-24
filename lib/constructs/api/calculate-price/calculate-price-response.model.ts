import * as apigw from 'aws-cdk-lib/aws-apigateway';

export const calculatePriceResponseModel: apigw.ModelOptions = {
  contentType: "application/json",
  schema: {
    type: apigw.JsonSchemaType.OBJECT,
    properties: {
      preProcessId: { 
        type: apigw.JsonSchemaType.STRING,
        default: "12345-abcde-67890",
      },
      totalPdfSize: { 
        type: apigw.JsonSchemaType.INTEGER,
        description: "Total size of processed PDFs in bytes.",
        default: 1048576,
      },
      modelsCount: { 
        type: apigw.JsonSchemaType.INTEGER,
        description: "Number of AI models available for processing.",
        default: 3,
      },
      prices: {
        type: apigw.JsonSchemaType.ARRAY,
        items: {
          type: apigw.JsonSchemaType.OBJECT,
          properties: {
            modelId: { 
              type: apigw.JsonSchemaType.STRING,
              default: "gpt-4",
            },
            modelName: { 
              type: apigw.JsonSchemaType.STRING,
              default: "GPT-4",
            },
            estimatedPriceUsd: { 
              type: apigw.JsonSchemaType.NUMBER,
              default: 0.05,
            },
            description: {
              type: apigw.JsonSchemaType.STRING,
              description: "Description of the model.",
              default: "GPT-4 is a large multimodal model...",
            },
          },
        },
      },
    },
  },
};
