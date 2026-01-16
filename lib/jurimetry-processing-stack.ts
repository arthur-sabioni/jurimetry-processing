import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { StorageConstruct } from './constructs/storage.construct';
import { ScrapingLambdasConstruct } from './constructs/scraping-lambdas.construct';
import { WorkflowConstruct } from './constructs/workflow.construct';
import { ApiConstruct } from './constructs/api.construct';

export class JurimetryProcessingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Storage Layer
    const storage = new StorageConstruct(this, 'Storage');

    // 2. Compute Layer (Lambdas)
    const scrapingLambdas = new ScrapingLambdasConstruct(this, 'ScrapingLambdas', {
      storage: storage,
    });

    // 3. Workflow Layer (Step Functions)
    const workflow = new WorkflowConstruct(this, 'Workflow', {
      scrapingLambdas: scrapingLambdas,
    });

    // 4. API Layer
    new ApiConstruct(this, 'Api', {
      stateMachine: workflow.stateMachine,
    });
  }
}
