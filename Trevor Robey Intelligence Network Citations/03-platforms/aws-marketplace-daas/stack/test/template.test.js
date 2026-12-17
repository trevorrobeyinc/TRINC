'use strict';

// The CloudFormation template's structure and its security properties. Nothing here calls AWS:
// these checks are what can be proven offline. CloudFormation itself validates the rest on deploy.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const { buildTemplate, render, MAX_TEMPLATE_BYTES, HANDLER_PATH, TEMPLATE_PATH } = require('../render-stack.js');

const SOURCE = fs.readFileSync(HANDLER_PATH, 'utf8');
const T = buildTemplate(SOURCE);
const R = T.Resources;

const PSEUDO = new Set(['AWS::AccountId', 'AWS::Region', 'AWS::Partition', 'AWS::NoValue', 'AWS::StackName', 'AWS::URLSuffix']);

function statementsOf(policyDocument) {
  return policyDocument.Statement.map((s) => (s['Fn::If'] ? s['Fn::If'][1] : s));
}

test('the committed template equals a fresh render', () => {
  assert.equal(fs.readFileSync(TEMPLATE_PATH, 'utf8'), render(SOURCE), 'run: node render-stack.js');
});

test('the template fits the limit for a template passed directly', () => {
  assert.ok(Buffer.byteLength(render(SOURCE), 'utf8') <= MAX_TEMPLATE_BYTES);
  assert.equal(MAX_TEMPLATE_BYTES, 51200);
});

test('the function\'s inline code is registration.js, byte for byte', () => {
  assert.equal(R.RegistrationFunction.Properties.Code.ZipFile, SOURCE);
  const committed = JSON.parse(fs.readFileSync(TEMPLATE_PATH, 'utf8'));
  assert.equal(committed.Resources.RegistrationFunction.Properties.Code.ZipFile, SOURCE);
});

test('the stack holds exactly the planned resources', () => {
  const types = Object.fromEntries(Object.entries(R).map(([id, r]) => [id, r.Type]));
  assert.deepEqual(types, {
    FeedBucket: 'AWS::S3::Bucket',
    FeedBucketPolicy: 'AWS::S3::BucketPolicy',
    RegistrationTable: 'AWS::DynamoDB::Table',
    AlertTopic: 'AWS::SNS::Topic',
    AlertEmailSubscription: 'AWS::SNS::Subscription',
    AlertTopicPolicy: 'AWS::SNS::TopicPolicy',
    MarketplaceEventLog: 'AWS::Logs::LogGroup',
    MarketplaceEventLogPolicy: 'AWS::Logs::ResourcePolicy',
    MarketplaceEventsRule: 'AWS::Events::Rule',
    RegistrationLog: 'AWS::Logs::LogGroup',
    RegistrationRole: 'AWS::IAM::Role',
    RegistrationFunction: 'AWS::Lambda::Function',
    RegistrationUrl: 'AWS::Lambda::Url',
    RegistrationUrlPermission: 'AWS::Lambda::Permission',
    RegistrationInvokePermission: 'AWS::Lambda::Permission',
  });
});

test('the bucket is private, encrypted, versioned and kept when the stack goes', () => {
  const b = R.FeedBucket;
  assert.equal(b.DeletionPolicy, 'RetainExceptOnCreate');
  assert.equal(b.UpdateReplacePolicy, 'Retain');
  assert.deepEqual(b.Properties.PublicAccessBlockConfiguration, {
    BlockPublicAcls: true,
    BlockPublicPolicy: true,
    IgnorePublicAcls: true,
    RestrictPublicBuckets: true,
  });
  assert.equal(b.Properties.BucketEncryption.ServerSideEncryptionConfiguration[0].ServerSideEncryptionByDefault.SSEAlgorithm, 'AES256');
  assert.equal(b.Properties.VersioningConfiguration.Status, 'Enabled');
  assert.deepEqual(b.Properties.OwnershipControls, { Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }] });
  assert.deepEqual(b.Properties.BucketName, { 'Fn::Sub': 'trinc-daas-feed-${AWS::AccountId}' });
});

test('the bucket policy refuses plain HTTP and lets only the listed buyers list and read', () => {
  const doc = R.FeedBucketPolicy.Properties.PolicyDocument;
  const [deny, list, read] = doc.Statement;
  assert.equal(deny.Effect, 'Deny');
  assert.equal(deny.Principal, '*');
  assert.equal(deny.Action, 's3:*');
  assert.deepEqual(deny.Condition, { Bool: { 'aws:SecureTransport': 'false' } });
  for (const conditional of [list, read]) {
    assert.equal(conditional['Fn::If'][0], 'HasBuyers');
    assert.deepEqual(conditional['Fn::If'][2], { Ref: 'AWS::NoValue' });
  }
  const [listStatement, readStatement] = [list['Fn::If'][1], read['Fn::If'][1]];
  assert.deepEqual(listStatement.Principal, { AWS: { Ref: 'BuyerAccountIds' } });
  assert.deepEqual(readStatement.Principal, { AWS: { Ref: 'BuyerAccountIds' } });
  assert.equal(listStatement.Action, 's3:ListBucket');
  assert.deepEqual(listStatement.Resource, { 'Fn::GetAtt': ['FeedBucket', 'Arn'] });
  assert.equal(readStatement.Action, 's3:GetObject');
  assert.deepEqual(readStatement.Resource, { 'Fn::Sub': '${FeedBucket.Arn}/*' });
  for (const s of statementsOf(doc)) {
    if (s.Effect === 'Allow') assert.notEqual(s.Principal, '*', 'no Allow is public');
  }
});

test('the buyer-list condition is false for the empty default', () => {
  assert.deepEqual(T.Conditions.HasBuyers, {
    'Fn::Not': [{ 'Fn::Equals': ['', { 'Fn::Join': ['', { Ref: 'BuyerAccountIds' }] }] }],
  });
  assert.equal(T.Parameters.BuyerAccountIds.Default, '');
});

test('the parameter patterns accept what they should and refuse the rest', () => {
  // CloudFormation applies a CommaDelimitedList's AllowedPattern to each value, after trimming spaces.
  const buyer = new RegExp(T.Parameters.BuyerAccountIds.AllowedPattern);
  for (const good of ['', '111122223333']) assert.ok(buyer.test(good), JSON.stringify(good));
  for (const bad of ['11112222333', '1111222233334', 'abc', '1111-2222-3333']) assert.ok(!buyer.test(bad), bad);
  const product = new RegExp(T.Parameters.ProductCode.AllowedPattern);
  for (const good of ['', 'aw4fgf5tyo5w2ap6fexample', 'prod-abc_123']) assert.ok(product.test(good), good);
  for (const bad of ['has space', 'x'.repeat(65), 'semi;colon']) assert.ok(!product.test(bad), bad);
  const email = new RegExp(T.Parameters.AlertEmail.AllowedPattern);
  assert.ok(email.test('trevor@trevorobeyinc.com'));
  assert.ok(!email.test('not an email'));
  assert.equal(T.Parameters.AlertEmail.Default, undefined, 'the alert email has no default');
  assert.equal(T.Parameters.ProductCode.Default, '');
});

test('the table is on-demand, recoverable and kept', () => {
  const t = R.RegistrationTable;
  assert.equal(t.DeletionPolicy, 'RetainExceptOnCreate');
  assert.equal(t.UpdateReplacePolicy, 'Retain');
  assert.equal(t.Properties.BillingMode, 'PAY_PER_REQUEST');
  // Deletion protection would stop a failed first deploy from rolling back cleanly.
  assert.equal(t.Properties.DeletionProtectionEnabled, undefined);
  assert.deepEqual(t.Properties.PointInTimeRecoverySpecification, { PointInTimeRecoveryEnabled: true });
  assert.deepEqual(t.Properties.KeySchema, [{ AttributeName: 'customer_account_id', KeyType: 'HASH' }]);
  assert.deepEqual(t.Properties.AttributeDefinitions, [{ AttributeName: 'customer_account_id', AttributeType: 'S' }]);
});

test('the role allows exactly five actions, and only ResolveCustomer on every resource', () => {
  const role = R.RegistrationRole.Properties;
  assert.deepEqual(role.AssumeRolePolicyDocument.Statement, [
    { Effect: 'Allow', Principal: { Service: 'lambda.amazonaws.com' }, Action: 'sts:AssumeRole' },
  ]);
  assert.equal(role.RoleName, undefined, 'a generated name: the deploy needs CAPABILITY_IAM only');
  assert.equal(role.ManagedPolicyArns, undefined);
  assert.equal(role.Policies.length, 1);
  const statements = role.Policies[0].PolicyDocument.Statement;
  const byAction = {};
  for (const s of statements) {
    assert.equal(s.Effect, 'Allow');
    for (const action of [].concat(s.Action)) byAction[action] = s.Resource;
  }
  assert.deepEqual(Object.keys(byAction).sort(), [
    'aws-marketplace:ResolveCustomer',
    'dynamodb:UpdateItem',
    'logs:CreateLogStream',
    'logs:PutLogEvents',
    'sns:Publish',
  ]);
  assert.equal(byAction['aws-marketplace:ResolveCustomer'], '*');
  assert.deepEqual(byAction['dynamodb:UpdateItem'], { 'Fn::GetAtt': ['RegistrationTable', 'Arn'] });
  assert.deepEqual(byAction['sns:Publish'], { Ref: 'AlertTopic' });
  assert.deepEqual(byAction['logs:PutLogEvents'], { 'Fn::GetAtt': ['RegistrationLog', 'Arn'] });
  for (const action of Object.keys(byAction)) assert.ok(!action.includes('*'), action);
});

test('the function runs Node.js 24 on arm64 with its three settings', () => {
  const f = R.RegistrationFunction;
  assert.equal(f.DependsOn, 'RegistrationLog');
  assert.equal(f.Properties.FunctionName, 'trinc-daas-registration');
  assert.equal(f.Properties.Runtime, 'nodejs24.x');
  assert.deepEqual(f.Properties.Architectures, ['arm64']);
  assert.equal(f.Properties.Handler, 'index.handler');
  assert.ok(f.Properties.Timeout >= 10 && f.Properties.Timeout <= 30);
  assert.deepEqual(f.Properties.Environment.Variables, {
    TABLE_NAME: { Ref: 'RegistrationTable' },
    TOPIC_ARN: { Ref: 'AlertTopic' },
    PRODUCT_CODE: { Ref: 'ProductCode' },
  });
  assert.deepEqual(f.Properties.ReservedConcurrentExecutions, {
    'Fn::If': ['HasReservedConcurrency', { Ref: 'ReservedConcurrency' }, { Ref: 'AWS::NoValue' }],
  });
  assert.equal(typeof require('../registration.js').handler, 'function', 'index.handler exists');
});

test('the function URL is public, has no CORS, and has exactly its two permissions', () => {
  const url = R.RegistrationUrl.Properties;
  assert.equal(url.AuthType, 'NONE');
  assert.equal(url.InvokeMode, 'BUFFERED');
  assert.equal(url.Cors, undefined);
  const permissions = Object.values(R).filter((r) => r.Type === 'AWS::Lambda::Permission').map((r) => r.Properties);
  assert.equal(permissions.length, 2);
  const urlPermission = permissions.find((p) => p.Action === 'lambda:InvokeFunctionUrl');
  const invokePermission = permissions.find((p) => p.Action === 'lambda:InvokeFunction');
  assert.deepEqual(urlPermission, {
    FunctionName: { Ref: 'RegistrationFunction' },
    Action: 'lambda:InvokeFunctionUrl',
    Principal: '*',
    FunctionUrlAuthType: 'NONE',
  });
  assert.deepEqual(invokePermission, {
    FunctionName: { Ref: 'RegistrationFunction' },
    Action: 'lambda:InvokeFunction',
    Principal: '*',
    InvokedViaFunctionUrl: true,
  });
});

test('the rule sends every Marketplace agreement and license event to the topic and the event log', () => {
  const rule = R.MarketplaceEventsRule;
  assert.equal(rule.DependsOn, 'MarketplaceEventLogPolicy');
  assert.deepEqual(rule.Properties.EventPattern, { source: ['aws.agreement-marketplace'] });
  assert.equal(rule.Properties.State, 'ENABLED');
  assert.equal(rule.Properties.EventBusName, undefined, 'the default bus');
  assert.deepEqual(rule.Properties.Targets, [
    { Id: 'alert-email', Arn: { Ref: 'AlertTopic' } },
    { Id: 'event-log', Arn: { 'Fn::Sub': 'arn:${AWS::Partition}:logs:${AWS::Region}:${AWS::AccountId}:log-group:${MarketplaceEventLog}' } },
  ]);
});

test('only that rule may publish to the topic, and the alerts go to the alert email', () => {
  const statements = R.AlertTopicPolicy.Properties.PolicyDocument.Statement;
  assert.equal(statements.length, 1);
  assert.deepEqual(statements[0].Principal, { Service: 'events.amazonaws.com' });
  assert.equal(statements[0].Action, 'sns:Publish');
  assert.deepEqual(statements[0].Condition, { ArnEquals: { 'aws:SourceArn': { 'Fn::GetAtt': ['MarketplaceEventsRule', 'Arn'] } } });
  assert.deepEqual(R.AlertEmailSubscription.Properties, { TopicArn: { Ref: 'AlertTopic' }, Protocol: 'email', Endpoint: { Ref: 'AlertEmail' } });
});

test('the event log policy is valid JSON once substituted, and covers only the event log', () => {
  const text = R.MarketplaceEventLogPolicy.Properties.PolicyDocument['Fn::Sub'];
  assert.equal(typeof text, 'string');
  const doc = JSON.parse(text.replace(/\$\{[^}]+\}/g, 'x'));
  assert.equal(doc.Statement.length, 1);
  const s = doc.Statement[0];
  assert.deepEqual(s.Principal, { Service: ['events.amazonaws.com', 'delivery.logs.amazonaws.com'] });
  assert.deepEqual(s.Action, ['logs:CreateLogStream', 'logs:PutLogEvents']);
  assert.ok(text.includes(':log-group:/aws/events/trinc-daas-marketplace-events:*'));
});

test('the event log never expires and is kept; the page\'s log keeps a year', () => {
  const events = R.MarketplaceEventLog;
  assert.equal(events.Properties.LogGroupName, '/aws/events/trinc-daas-marketplace-events');
  assert.equal(events.Properties.RetentionInDays, undefined);
  assert.equal(events.DeletionPolicy, 'RetainExceptOnCreate');
  const page = R.RegistrationLog.Properties;
  assert.equal(page.LogGroupName, '/aws/lambda/trinc-daas-registration');
  assert.equal(page.RetentionInDays, 365);
});

test('every Ref, GetAtt, Sub variable, condition and DependsOn names something that exists', () => {
  const names = new Set([...Object.keys(T.Parameters), ...Object.keys(R), ...PSEUDO]);
  const problems = [];
  const check = (name, where) => {
    if (!names.has(name)) problems.push(where + ': ' + name);
  };
  const walk = (node, where) => {
    if (Array.isArray(node)) return node.forEach((item, i) => walk(item, where + '[' + i + ']'));
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (key === 'Ref') check(value, where);
      else if (key === 'Fn::GetAtt') check(value[0], where);
      else if (key === 'Fn::Sub') {
        for (const match of String(value).matchAll(/\$\{([^}]+)\}/g)) check(match[1].split('.')[0], where);
      } else if (key === 'Fn::If' && !(value[0] in T.Conditions)) problems.push(where + ': condition ' + value[0]);
      if (key !== 'ZipFile') walk(value, where + '.' + key);
    }
  };
  walk(R, 'Resources');
  walk(T.Outputs, 'Outputs');
  for (const [id, resource] of Object.entries(R)) {
    for (const dep of [].concat(resource.DependsOn || [])) check(dep, id + '.DependsOn');
  }
  assert.deepEqual(problems, []);
});

test('nothing outside the description names an account or a region', () => {
  const text = JSON.stringify({ Parameters: T.Parameters, Resources: R, Outputs: T.Outputs }, (key, value) => (key === 'ZipFile' ? '' : value));
  assert.ok(!/\b\d{12}\b/.test(text), 'no hard-coded account id');
  assert.ok(!/\b(us|eu|ap|ca|sa|me|af|il|mx)-[a-z]+-\d\b/.test(text), 'no hard-coded region');
});

test('the texts fit CloudFormation\'s limits and stay ASCII', () => {
  assert.ok(Buffer.byteLength(T.Description, 'utf8') <= 1024);
  for (const p of Object.values(T.Parameters)) assert.ok(p.Description.length <= 4000);
  assert.match(render(SOURCE), /^[\x00-\x7f]*$/);
});

test('the outputs give the operator the URL, the bucket and the logs', () => {
  assert.deepEqual(T.Outputs.RegistrationPageUrl.Value, { 'Fn::GetAtt': ['RegistrationUrl', 'FunctionUrl'] });
  assert.deepEqual(T.Outputs.FeedBucketName.Value, { Ref: 'FeedBucket' });
  assert.deepEqual(T.Outputs.MarketplaceEventLogName.Value, { Ref: 'MarketplaceEventLog' });
});
