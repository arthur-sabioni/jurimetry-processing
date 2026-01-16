#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { JurimetryProcessingStack } from '../lib/jurimetry-processing-stack';

const app = new cdk.App();
new JurimetryProcessingStack(app, `JurimetryProcessingStack-${app.node.tryGetContext("env")}`, {
  /* If you don't specify 'env', this stack will be environment-agnostic.
   * Account/Region-dependent features and context lookups will not work,
   * but a single synthesized template can be deployed anywhere. */
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },

  /* For more information, see https://docs.aws.amazon.com/cdk/latest/guide/environments.html */
});
