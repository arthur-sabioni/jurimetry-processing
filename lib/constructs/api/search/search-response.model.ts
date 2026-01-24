import * as apigw from 'aws-cdk-lib/aws-apigateway';

export const searchResponseModel: apigw.ModelOptions = {
  contentType: "application/json",
  schema: {
    type: apigw.JsonSchemaType.OBJECT,
    properties: {
      numFound: { 
        type: apigw.JsonSchemaType.INTEGER,
        description: "Total number of documents found.",
        default: 1,
      },
      results: {
        type: apigw.JsonSchemaType.ARRAY,
        items: {
          type: apigw.JsonSchemaType.OBJECT,
          properties: {
            title: { 
              type: apigw.JsonSchemaType.STRING,
              default: "Sample Legal Document Title",
            },
            url: { 
              type: apigw.JsonSchemaType.STRING,
              default: "https://example.com/document/123",
            },
            score: { 
              type: apigw.JsonSchemaType.NUMBER,
              default: 0.95,
            },
          },
        },
      },
    },
  },
};
