import * as cdk from 'aws-cdk-lib/core';
import { Construct } from 'constructs';
import { StorageConstruct } from './constructs/storage/storage.construct';
import { PreprocessLambdasConstruct } from './constructs/preprocess/preprocess-lambdas.construct';
import { WorkflowsConstruct } from './constructs/workflows/workflows.construct';
import { ApiConstruct } from './constructs/api/api.construct';

export class JurimetryProcessingStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Storage Layer
    const storage = new StorageConstruct(this, 'Storage');

    // 2. Compute Layer (Lambdas)
    const preprocessLambdas = new PreprocessLambdasConstruct(this, 'PreprocessLambdas', {
      storage: storage,
    });

    // 3. Workflow Layer (Step Functions)
    const workflows = new WorkflowsConstruct(this, 'Workflows', {
      preprocessLambdas: preprocessLambdas,
    });

    // 4. API Layer
    new ApiConstruct(this, 'Api', {
      preprocessStateMachine: workflows.preprocessStateMachine,
      processTableTmp: storage.processTable,
    });
  }
}
