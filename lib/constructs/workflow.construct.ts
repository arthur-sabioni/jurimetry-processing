import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import { Construct } from 'constructs';
import { ScrapingLambdasConstruct } from './scraping-lambdas.construct';
import { buildScrapingWorkflow } from '../workflows/scraping.workflow';

export interface WorkflowProps {
  scrapingLambdas: ScrapingLambdasConstruct;
}

export class WorkflowConstruct extends Construct {
  public readonly stateMachine: sfn.StateMachine;

  constructor(scope: Construct, id: string, props: WorkflowProps) {
    super(scope, id);

    const fetchHtmlStep = new tasks.LambdaInvoke(this, 'FetchHtmlStep', {
      lambdaFunction: props.scrapingLambdas.fetchHtmlFn,
      outputPath: '$.Payload',
    });

    const extractTextStep = new tasks.LambdaInvoke(this, 'ExtractTextStep', {
      lambdaFunction: props.scrapingLambdas.extractTextFn,
      outputPath: '$.Payload',
    });

    const estimateTokensStep = new tasks.LambdaInvoke(this, 'EstimateTokensStep', {
      lambdaFunction: props.scrapingLambdas.estimateTokensFn,
      outputPath: '$.Payload',
    });

    const storeResultsStep = new tasks.LambdaInvoke(this, 'StoreResultsStep', {
      lambdaFunction: props.scrapingLambdas.storeResultsFn,
      outputPath: '$.Payload',
    });

    const workflow = buildScrapingWorkflow(
      fetchHtmlStep,
      extractTextStep,
      estimateTokensStep,
      storeResultsStep
    );

    this.stateMachine = new sfn.StateMachine(this, 'ScrapingStateMachine', {
      definition: workflow,
    });
  }
}
