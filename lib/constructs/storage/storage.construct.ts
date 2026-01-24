import * as s3 from 'aws-cdk-lib/aws-s3';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';

export class StorageConstruct extends Construct {
  public readonly jurimetryProcessTmp: s3.Bucket;
  public readonly jurimetryProcess: s3.Bucket;
  public readonly processTable: dynamodb.Table;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    // S3 Buckets for Jurimetry processing
    this.jurimetryProcessTmp = new s3.Bucket(this, 'JurimetryProcessTmp', {
      versioned: true,
      lifecycleRules: [{ expiration: Duration.days(7) }],
      removalPolicy: RemovalPolicy.DESTROY, // For dev/test environments
      autoDeleteObjects: true, // For dev/test environments
    });

    this.jurimetryProcess = new s3.Bucket(this, 'JurimetryProcess', {
      versioned: true,
      removalPolicy: RemovalPolicy.DESTROY, // Adjust for prod as needed
      autoDeleteObjects: true, // Adjust for prod as needed
    });

    // DynamoDB Table for PreProcess runs (1-day retention)
    this.processTable = new dynamodb.Table(this, 'ProcessTable', {
      partitionKey: { name: 'preProcessId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'expiresAt',
      removalPolicy: RemovalPolicy.DESTROY, // For dev/test environments
    });
  }
}
