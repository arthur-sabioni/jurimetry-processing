import { Duration } from 'aws-cdk-lib';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';

export function buildPreprocessWorkflow(
  fetchDocs: tasks.LambdaInvoke,
  downloadPdfsMap: sfn.Map,
  calculatePdfSizeStep: tasks.LambdaInvoke,
  markReadyStep: tasks.LambdaInvoke
): sfn.Chain {

  fetchDocs.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  downloadPdfsMap.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  calculatePdfSizeStep.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  markReadyStep.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });

  return fetchDocs
    .next(downloadPdfsMap)
    .next(calculatePdfSizeStep)
    .next(markReadyStep);
}
