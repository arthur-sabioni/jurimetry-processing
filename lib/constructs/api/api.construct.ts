import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

import { startPreProcessModel } from './preprocess/start-preprocess.model';
import { startPreProcessResponseModel } from './preprocess/start-preprocess-response.model';
import { getPreProcessStatusResponseModel } from './preprocess/get-preprocess-status-response.model';
import { searchResponseModel } from './search/search-response.model';
import { calculatePriceResponseModel } from './calculate-price/calculate-price-response.model';

import { addStartPreProcessRoute } from './preprocess/start-preprocess.route';
import { addGetPreProcessStatusRoute } from './preprocess/get-preprocess-status.route';
import { addSearchRoute } from './search/search.route';
import { addCalculatePriceRoute } from './calculate-price/calculate-price.route';

export interface ApiProps {
  preprocessStateMachine: sfn.StateMachine;
  processTableTmp: dynamodb.Table;
}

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

    this.api = new apigw.RestApi(this, 'JurimetryApi', {
      restApiName: `Jurimetry Backend API - ${envName}`,
      description: 'API for Jurimetry Processing',
      deployOptions: {
        stageName: envName,
      },
      defaultCorsPreflightOptions: {
        allowOrigins: apigw.Cors.ALL_ORIGINS,
        allowMethods: apigw.Cors.ALL_METHODS,
        allowHeaders: apigw.Cors.DEFAULT_HEADERS,
      },
    });

    this.api.addGatewayResponse('Default4xx', {
      type: apigw.ResponseType.DEFAULT_4XX,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'*'",
        'Access-Control-Allow-Methods': "'*'",
      },
    });

    this.api.addGatewayResponse('Default5xx', {
      type: apigw.ResponseType.DEFAULT_5XX,
      responseHeaders: {
        'Access-Control-Allow-Origin': "'*'",
        'Access-Control-Allow-Headers': "'*'",
        'Access-Control-Allow-Methods': "'*'",
      },
    });

    const startPreProcessModelResource = new apigw.Model(this, "StartPreProcessModel", {
      restApi: this.api,
      modelName: "StartPreProcessModel",
      ...startPreProcessModel,
    });

    const startPreProcessResponseModelResource = new apigw.Model(
      this,
      "StartPreProcessResponseModel",
      {
        restApi: this.api,
        modelName: "StartPreProcessResponseModel",
        ...startPreProcessResponseModel,
      }
    );

    const getPreProcessStatusResponseModelResource = new apigw.Model(
      this,
      "GetPreProcessStatusResponseModel",
      {
        restApi: this.api,
        modelName: "GetPreProcessStatusResponseModel",
        ...getPreProcessStatusResponseModel,
      }
    );

    const searchResponseModelResource = new apigw.Model(this, "SearchResponseModel", {
      restApi: this.api,
      modelName: "SearchResponseModel",
      ...searchResponseModel,
    });

    const calculatePriceResponseModelResource = new apigw.Model(
      this,
      "CalculatePriceResponseModel",
      {
        restApi: this.api,
        modelName: "CalculatePriceResponseModel",
        ...calculatePriceResponseModel,
      }
    );

    const preProcess = this.api.root.addResource('pre-process');

    addStartPreProcessRoute(
      this,
      preProcess,
      props,
      authorizer,
      startPreProcessModelResource,
      startPreProcessResponseModelResource,
      envName
    );

    addGetPreProcessStatusRoute(
      this,
      preProcess,
      props,
      authorizer,
      getPreProcessStatusResponseModelResource,
      envName
    );

    addSearchRoute(
      this,
      this.api,
      authorizer,
      searchResponseModelResource
    );

    addCalculatePriceRoute(
      this,
      this.api,
      props,
      authorizer,
      calculatePriceResponseModelResource
    );
  }
}
