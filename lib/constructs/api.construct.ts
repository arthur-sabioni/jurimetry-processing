import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as path from 'path';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';

export interface ApiProps {
  stateMachine: sfn.StateMachine;
}

const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;

export class ApiConstruct extends Construct {
  public readonly api: apigw.RestApi;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id);
    
    // TODO: Move to an env service
    const envName = this.node.tryGetContext("env");
    if (!envName) {
      throw new Error("Missing CDK context: env");
    }
    const userPoolId = this.node.tryGetContext(envName)?.userPoolId;
    if (!userPoolId) {
      throw new Error(`Missing userPoolId for env ${envName}`);
    }
    const userPool = cognito.UserPool.fromUserPoolId(
      this,
      "UserPool",
      userPoolId
    );

    const authorizer = new apigw.CognitoUserPoolsAuthorizer(
      this,
      "JurimetryAuthorizer",
      {
        cognitoUserPools: [userPool],
      }
    );

    const jobControllerFn = new lambda.Function(this, 'JobControllerLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../lambdas/job_controller')),
      timeout: Duration.seconds(30),
      environment: {
        STATE_MACHINE_ARN: props.stateMachine.stateMachineArn,
      },
    });

    props.stateMachine.grantStartExecution(jobControllerFn);

    this.api = new apigw.RestApi(this, 'JurimetryApi', {
      restApiName: 'Jurimetry Backend API',
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowMethods: ["GET", "POST", "OPTIONS"],
        allowHeaders: ["Content-Type", "Authorization"],
      },
    });

    const startJob = this.api.root.addResource('start-job');
    startJob.addMethod(
      'POST',
      new apigw.LambdaIntegration(jobControllerFn),
      {
        authorizer,
        authorizationType: apigw.AuthorizationType.COGNITO,
      }
    );
  }
}
