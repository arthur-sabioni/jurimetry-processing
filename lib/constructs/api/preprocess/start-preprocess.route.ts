import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import * as path from 'path';
import { ApiProps } from '../api.construct';

export function addStartPreProcessRoute(
  scope: Construct,
  resource: apigw.IResource,
  props: ApiProps,
  authorizer: apigw.IAuthorizer,
  requestModel: apigw.Model,
  responseModel: apigw.Model,
  envName: string
) {
  const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;

  const startPreProcessControllerFn = new lambda.Function(scope, 'StartPreProcessControllerLambda', {
    runtime: DEFAULT_PYTHON_RUNTIME,
    handler: 'start_preprocess.handler',
    code: lambda.Code.fromAsset(path.join(__dirname, '../../../../lambdas/controllers')),
    timeout: Duration.seconds(30),
    environment: {
      STATE_MACHINE_ARN: props.preprocessStateMachine.stateMachineArn,
      PROCESS_TABLE_TMP_NAME: props.processTableTmp.tableName,
      ENV: envName,
    },
  });

  props.preprocessStateMachine.grantStartExecution(startPreProcessControllerFn);
  props.processTableTmp.grantWriteData(startPreProcessControllerFn);

  resource.addMethod(
    'POST',
    new apigw.LambdaIntegration(startPreProcessControllerFn),
    {
      operationName: 'startPreProcess',
      authorizer,
      authorizationType: apigw.AuthorizationType.COGNITO,
      requestModels: {
         "application/json": requestModel,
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
