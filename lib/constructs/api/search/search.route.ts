import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import * as path from 'path';

export function addSearchRoute(
  scope: Construct,
  api: apigw.RestApi,
  authorizer: apigw.IAuthorizer,
  responseModel: apigw.Model
) {
  const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;

  const searchControllerFn = new lambda.Function(scope, 'SearchControllerLambda', {
    runtime: DEFAULT_PYTHON_RUNTIME,
    handler: 'search.handler',
    code: lambda.Code.fromAsset(path.join(__dirname, '../../../../lambdas/controllers')),
    timeout: Duration.seconds(30),
  });

  const search = api.root.addResource('search');
  search.addMethod(
    'GET',
    new apigw.LambdaIntegration(searchControllerFn),
    {
      operationName: 'search',
      authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
      requestParameters: {
        'method.request.querystring.searchTerm': true,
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
