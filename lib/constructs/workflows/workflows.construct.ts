import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';
import { PreprocessLambdasConstruct } from '../preprocess/preprocess-lambdas.construct';
import { PreprocessWorkflowConstruct } from '../preprocess/preprocess-workflow.construct';

export interface WorkflowsProps {
  preprocessLambdas: PreprocessLambdasConstruct;
  // Add other lambda constructs here for future workflows
}

export class WorkflowsConstruct extends Construct {
  public readonly preprocessStateMachine: sfn.StateMachine;
  // Add other state machines here

  constructor(scope: Construct, id: string, props: WorkflowsProps) {
    super(scope, id);

    const preprocessWorkflow = new PreprocessWorkflowConstruct(this, 'PreprocessWorkflow', {
      preprocessLambdas: props.preprocessLambdas,
    });

    this.preprocessStateMachine = preprocessWorkflow.stateMachine;
  }
}
