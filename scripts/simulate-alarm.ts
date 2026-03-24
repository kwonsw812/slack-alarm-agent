// @ts-expect-error - @slack/bolt CJS/ESM interop
import { App } from '@slack/bolt';

/**
 * Simulates an Amazon Q alarm message in a test Slack channel.
 *
 * Usage: SLACK_BOT_TOKEN=xoxb-xxx SLACK_APP_TOKEN=xapp-xxx TEST_CHANNEL=C0XXXXX tsx scripts/simulate-alarm.ts
 */

const SAMPLE_ALARM = `🔴 CloudWatch Alarm | prod-api-Target-Response-Time | ap-northeast-2 | Account: 123456789012
Threshold Crossed: 2 out of the last 3 datapoints [1.234 (03/12/26 08:20:08), 1.567 (03/12/26 08:15:08), 0.234 (03/12/26 08:10:08)] were greater than or equal to the threshold (1.0) (minimum 2 datapoints for OK -> ALARM transition).
Namespace
AWS/ApplicationELB
Metric
TargetResponseTime
Timestamp
Thu, 12 Mar 2026 08:24:08 UTC
Alarm Description
5분 간격으로 3회 측정 중 2회 이상 상위 5% 요청이 1초 이상 소요되었습니다.`;

async function main() {
  const token = process.env['SLACK_BOT_TOKEN'];
  const channel = process.env['TEST_CHANNEL'];

  if (!token || !channel) {
    console.error('Set SLACK_BOT_TOKEN and TEST_CHANNEL environment variables');
    process.exit(1);
  }

  const app = new App({ token, socketMode: false, signingSecret: 'unused' });

  const result = await app.client.chat.postMessage({
    token,
    channel,
    text: SAMPLE_ALARM,
  });

  console.log(`Alarm message posted: ts=${result.ts}, channel=${channel}`);
  console.log('The bot should detect this and reply in the thread.');
}

main().catch(console.error);
