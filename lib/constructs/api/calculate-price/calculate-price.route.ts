import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import * as path from 'path';
import { ApiProps } from '../api.construct';

export function addCalculatePriceRoute(
  scope: Construct,
  api: apigw.RestApi,
  props: ApiProps,
  authorizer: apigw.IAuthorizer,
  responseModel: apigw.Model
) {
  const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;

  const calculatePriceControllerFn = new lambda.Function(scope, 'CalculatePriceControllerLambda', {
    runtime: DEFAULT_PYTHON_RUNTIME,
    handler: 'calculate_price.handler',
    code: lambda.Code.fromAsset(path.join(__dirname, '../../../../lambdas/controllers')),
    timeout: Duration.seconds(30),
    environment: {
      PROCESS_TABLE_TMP_NAME: props.processTableTmp.tableName,
    },
  });

  props.processTableTmp.grantReadData(calculatePriceControllerFn);

  const calculatePrice = api.root.addResource('calculate-price');
  calculatePrice.addMethod(
    'GET',
    new apigw.LambdaIntegration(calculatePriceControllerFn),
    {
      operationName: 'calculatePrice',
      authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
      requestParameters: {
        'method.request.querystring.preProcessId': true,
      },
      methodResponses: [
        {
          statusCode: "200",
          responseModels: {
            "application/json": responseModel,
          },
        },
      ],
    }
  );
}
