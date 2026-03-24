import type { AlarmInfo } from '../parser/types.js';
import type { Logger } from '../util/logger.js';

interface SlackClient {
  chat: {
    postMessage(args: Record<string, unknown>): Promise<{ ts?: string }>;
    update(args: Record<string, unknown>): Promise<unknown>;
  };
}

export interface ThreadReplyOptions {
  client: SlackClient;
  channel: string;
  threadTs: string;
  logger: Logger;
}

export async function postPlaceholder(opts: ThreadReplyOptions): Promise<string> {
  const result = await opts.client.chat.postMessage({
    channel: opts.channel,
    thread_ts: opts.threadTs,
    text: '🔍 분석 중...',
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: '🔍 *알람 자동 분석 중입니다...* 잠시만 기다려주세요.',
        },
      },
    ],
  });
  return result.ts as string;
}

export async function updateWithAnalysis(
  opts: ThreadReplyOptions & { messageTs: string },
  alarm: AlarmInfo,
  analysis: string,
): Promise<void> {
  const blocks = buildAnalysisBlocks(alarm, analysis);

  await retry(
    () =>
      opts.client.chat.update({
        channel: opts.channel,
        ts: opts.messageTs,
        text: `알람 분석 완료: ${alarm.alarmName}`,
        blocks,
      }),
    3,
    opts.logger,
  );
}

export async function postRecoveryMessage(opts: ThreadReplyOptions, alarm: AlarmInfo): Promise<void> {
  await opts.client.chat.postMessage({
    channel: opts.channel,
    thread_ts: opts.threadTs,
    text: `✅ 알람 복구됨: ${alarm.alarmName}`,
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `✅ *알람이 복구되었습니다*\n*알람명:* ${alarm.alarmName}\n*시각:* ${alarm.timestamp || 'N/A'}`,
        },
      },
    ],
  });
}

export async function postErrorMessage(
  opts: ThreadReplyOptions,
  alarm: AlarmInfo,
  messageTs?: string,
): Promise<void> {
  const blocks = [
    {
      type: 'section' as const,
      text: {
        type: 'mrkdwn' as const,
        text: `⚠️ *자동 분석 실패 — 수동 확인 필요*\n*알람명:* ${alarm.alarmName}\n*네임스페이스:* ${alarm.namespace || 'N/A'}\n*메트릭:* ${alarm.metricName || 'N/A'}\n*설명:* ${alarm.description || 'N/A'}`,
      },
    },
  ];

  if (messageTs) {
    await opts.client.chat.update({
      channel: opts.channel,
      ts: messageTs,
      text: `자동 분석 실패: ${alarm.alarmName}`,
      blocks,
    });
  } else {
    await opts.client.chat.postMessage({
      channel: opts.channel,
      thread_ts: opts.threadTs,
      text: `자동 분석 실패: ${alarm.alarmName}`,
      blocks,
    });
  }
}

function buildAnalysisBlocks(alarm: AlarmInfo, analysis: string): Array<Record<string, unknown>> {
  return [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `🔔 알람 분석: ${alarm.alarmName}`,
        emoji: true,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: analysis,
      },
    },
    { type: 'divider' },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `*네임스페이스:* ${alarm.namespace || 'N/A'} | *메트릭:* ${alarm.metricName || 'N/A'} | *리전:* ${alarm.region || 'N/A'} | *분석 시각:* ${new Date().toISOString()}`,
        },
      ],
    },
  ];
}

async function retry<T>(fn: () => Promise<T>, maxRetries: number, logger: Logger): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      logger.warn({ attempt: i + 1, err }, 'Retry attempt failed');
      if (i < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
  }
  throw lastError;
}
