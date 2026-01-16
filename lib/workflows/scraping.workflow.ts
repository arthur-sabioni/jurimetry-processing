import { Duration } from 'aws-cdk-lib';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';

export function buildScrapingWorkflow(
  fetchHtml: tasks.LambdaInvoke,
  extractText: tasks.LambdaInvoke,
  estimateTokens: tasks.LambdaInvoke,
  storeResults: tasks.LambdaInvoke
): sfn.Chain {

  fetchHtml.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  extractText.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  estimateTokens.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });
  storeResults.addRetry({
    interval: Duration.seconds(2),
    maxAttempts: 3,
  });

  return fetchHtml
    .next(extractText)
    .next(estimateTokens)
    .next(storeResults);
}
