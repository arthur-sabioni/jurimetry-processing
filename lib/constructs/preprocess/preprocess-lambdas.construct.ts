import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as path from 'path';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib';
import { StorageConstruct } from '../storage/storage.construct';

export interface PreprocessLambdasProps {
  storage: StorageConstruct;
}

const DEFAULT_PYTHON_RUNTIME = lambda.Runtime.PYTHON_3_14;
const LAMBDA_TIMEOUT = Duration.seconds(30);
const LAMBDA_BASE_PATH = path.join(__dirname, '../../../lambdas');

export class PreprocessLambdasConstruct extends Construct {
  public readonly fetchDocsFn: lambda.Function;
  public readonly downloadPdfsFn: lambda.Function;
  public readonly calculatePdfSizeFn: lambda.Function;
  public readonly markReadyFn: lambda.Function;

  constructor(scope: Construct, id: string, props: PreprocessLambdasProps) {
    super(scope, id);

    this.fetchDocsFn = new lambda.Function(this, 'FetchDocsLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(
        path.join(LAMBDA_BASE_PATH, 'preprocess/fetch_docs'),
        {
          bundling: {
            image: DEFAULT_PYTHON_RUNTIME.bundlingImage,
            command: [
              "bash",
              "-c",
              [
                "pip install -r requirements.txt -t /asset-output",
                "cp -R . /asset-output",
              ].join(" && "),
            ],
          },
        }
      ),
      timeout: Duration.minutes(5),
      environment: {
        PROCESS_TABLE_TMP_NAME: props.storage.processTable.tableName,
        JURIMETRY_PROCESS_TMP_BUCKET_NAME: props.storage.jurimetryProcessTmp.bucketName,
      },
    });

    props.storage.processTable.grantWriteData(this.fetchDocsFn);
    props.storage.jurimetryProcessTmp.grantWrite(this.fetchDocsFn);

    this.downloadPdfsFn = new lambda.Function(this, 'DownloadPdfsLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'preprocess/download_pdfs')),
      timeout: LAMBDA_TIMEOUT,
      environment: {
        JURIMETRY_PROCESS_BUCKET_NAME: props.storage.jurimetryProcess.bucketName,
      },
    });

    // Grant permissions
    props.storage.jurimetryProcessTmp.grantReadWrite(this.downloadPdfsFn);
    props.storage.jurimetryProcess.grantReadWrite(this.downloadPdfsFn);

    this.calculatePdfSizeFn = new lambda.Function(this, 'CalculatePdfSizeLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'preprocess/calculate_pdf_size')),
      timeout: Duration.minutes(5),
      environment: {
        JURIMETRY_PROCESS_TMP_BUCKET_NAME: props.storage.jurimetryProcessTmp.bucketName,
        JURIMETRY_PROCESS_BUCKET_NAME: props.storage.jurimetryProcess.bucketName,
        PROCESS_TABLE_TMP_NAME: props.storage.processTable.tableName,
      },
    });

    props.storage.jurimetryProcess.grantRead(this.calculatePdfSizeFn);
    props.storage.jurimetryProcessTmp.grantRead(this.calculatePdfSizeFn);
    props.storage.processTable.grantWriteData(this.calculatePdfSizeFn);

    this.markReadyFn = new lambda.Function(this, 'MarkReadyLambda', {
      runtime: DEFAULT_PYTHON_RUNTIME,
      handler: 'handler.handler',
      code: lambda.Code.fromAsset(path.join(LAMBDA_BASE_PATH, 'preprocess/mark_ready')),
      timeout: LAMBDA_TIMEOUT,
      environment: {
        PROCESS_TABLE_TMP_NAME: props.storage.processTable.tableName,
      },
    });

    props.storage.processTable.grantWriteData(this.markReadyFn);
  }
}
