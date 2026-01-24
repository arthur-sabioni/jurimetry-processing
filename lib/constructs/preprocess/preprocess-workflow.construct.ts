import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Duration } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { PreprocessLambdasConstruct } from './preprocess-lambdas.construct';
import { buildPreprocessWorkflow } from '../../workflows/preprocess.workflow';

export interface PreprocessWorkflowProps {
  preprocessLambdas: PreprocessLambdasConstruct;
}

export class PreprocessWorkflowConstruct extends Construct {
  public readonly stateMachine: sfn.StateMachine;

  constructor(scope: Construct, id: string, props: PreprocessWorkflowProps) {
    super(scope, id);

    const fetchDocsStep = new tasks.LambdaInvoke(this, 'FetchDocsStep', {
      lambdaFunction: props.preprocessLambdas.fetchDocsFn,
      outputPath: '$.Payload',
    });

    const downloadPdfsIterator = new tasks.LambdaInvoke(this, 'DownloadPdfsIterator', {
      lambdaFunction: props.preprocessLambdas.downloadPdfsFn,
      payload: sfn.TaskInput.fromObject({
        preProcessId: sfn.JsonPath.stringAt('$$.Execution.Input.preProcessId'),
        document: sfn.JsonPath.objectAt('$'),
      }),
      outputPath: '$.Payload',
    });

    downloadPdfsIterator.addRetry({
      errors: ['States.ALL'],
      interval: Duration.seconds(5),
      backoffRate: 2,
      maxAttempts: 3,
    });

    const downloadPdfsMap = new sfn.Map(this, 'DownloadPdfsMap', {
      itemsPath: sfn.JsonPath.stringAt('$.documents'),
      resultPath: sfn.JsonPath.DISCARD,
      maxConcurrency: 5,
    });

    downloadPdfsMap.itemProcessor(downloadPdfsIterator);

    const calculatePdfSizeStep = new tasks.LambdaInvoke(this, 'CalculatePdfSizeStep', {
      lambdaFunction: props.preprocessLambdas.calculatePdfSizeFn,
      payload: sfn.TaskInput.fromObject({
        preProcessId: sfn.JsonPath.stringAt('$$.Execution.Input.preProcessId'),
      }),
      outputPath: '$.Payload',
    });

    const markReadyStep = new tasks.LambdaInvoke(this, 'MarkReadyStep', {
      lambdaFunction: props.preprocessLambdas.markReadyFn,
      payload: sfn.TaskInput.fromObject({
        preProcessId: sfn.JsonPath.stringAt('$$.Execution.Input.preProcessId'),
      }),
      outputPath: '$.Payload',
    });

    const workflow = buildPreprocessWorkflow(
      fetchDocsStep,
      downloadPdfsMap,
      calculatePdfSizeStep,
      markReadyStep
    );

    this.stateMachine = new sfn.StateMachine(this, 'PreprocessStateMachine', {
      definition: workflow,
    });
  }
}
