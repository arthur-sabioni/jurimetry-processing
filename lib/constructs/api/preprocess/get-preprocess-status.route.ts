import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import * as path from 'path';
import { ApiProps } from '../api.construct';

export function addGetPreProcessStatusRoute(
  scope: Construct,
  resource: apigw.IResource,
  props: ApiProps,
  authorizer: apigw.IAuthorizer,
  responseModel: apigw.Model,
  envName: string
) {
  const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;

  const getPreProcessStatusControllerFn = new lambda.Function(scope, 'GetPreProcessStatusControllerLambda', {
    runtime: DEFAULT_PYTHON_RUNTIME,
    handler: 'get_preprocess_status.handler',
    code: lambda.Code.fromAsset(path.join(__dirname, '../../../../lambdas/controllers')),
    timeout: Duration.seconds(30),
    environment: {
      PROCESS_TABLE_TMP_NAME: props.processTableTmp.tableName,
      ENV: envName,
    },
  });

  props.processTableTmp.grantReadData(getPreProcessStatusControllerFn);

  const preProcessStatus = resource
    .addResource('status')
    .addResource('{preProcessId}');

  preProcessStatus.addMethod(
    'GET',
    new apigw.LambdaIntegration(getPreProcessStatusControllerFn),
    {
      operationName: 'getPreProcessStatus',
      authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
      requestParameters: {
        'method.request.path.preProcessId': true,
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
