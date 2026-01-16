import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as path from 'path';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import { StorageConstruct } from './storage.construct';

export interface ScrapingLambdasProps {
  storage: StorageConstruct;
}

const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_11;
const LAMBDA_TIMEOUT = Duration.seconds(30);
const LAMBDA_BASE_PATH = path.join(__dirname, '../../lambdas');

export class ScrapingLambdasConstruct extends Construct {
  public readonly fetchHtmlFn: lambda.Function;
  public readonly extractTextFn: lambda.Function;
  public readonly estimateTokensFn: lambda.Function;
  public readonly storeResultsFn: lambda.Function;

  constructor(scope: Construct, id: string, props: ScrapingLambdasProps) {
    super(scope, id);

    this.fetchHtmlFn = new lambda.Function(this, 'FetchHtmlLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'fetch_html')),
      timeout: LAMBDA_TIMEOUT,
    });

    this.extractTextFn = new lambda.Function(this, 'ExtractTextLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'extract_text')),
      timeout: LAMBDA_TIMEOUT,
    });

    this.estimateTokensFn = new lambda.Function(this, 'EstimateTokensLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'estimate_tokens')),
      timeout: LAMBDA_TIMEOUT,
    });

    this.storeResultsFn = new lambda.Function(this, 'StoreResultsLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'store_results')),
      timeout: LAMBDA_TIMEOUT,
    });

    // Grant permissions
    props.storage.scrapeBucket.grantWrite(this.storeResultsFn);
    props.storage.jobsTable.grantWriteData(this.storeResultsFn);
  }
}
