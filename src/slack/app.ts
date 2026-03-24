import { App } from '@slack/bolt';
import type { Config } from '../config.js';
import type { Logger } from '../util/logger.js';
import type { AnalysisPipeline } from '../analysis/pipeline.js';
import { isAmazonQAlarm } from './message-filter.js';
import { parseAlarmMessage } from '../parser/alarm-parser.js';
import {
  postPlaceholder,
  updateWithAnalysis,
  postRecoveryMessage,
  postErrorMessage,
} from './thread-reply.js';

function getMessageText(message: any): string {
  return (
    message.text ||
    message.attachments?.map((a: any) => a.text || '').join('\n') ||
    ''
  );
}

export function createSlackApp(config: Config, pipeline: AnalysisPipeline, logger: Logger) {
  const app = new App({
    token: config.slack.botToken,
    appToken: config.slack.appToken,
    socketMode: true,
    clientOptions: {
      slackApiUrl: 'https://slack.com/api/',
    },
  });

  app.error(async (error) => {
    logger.error({ err: error }, 'Slack app error');
  });

  app.message(async ({ message, client }) => {
    const msg = message as any;

    // Only handle bot messages (Amazon Q posts as a bot)
    if (msg.subtype !== 'bot_message' && !msg.bot_id) return;

    const botId = msg.bot_id as string | undefined;
    const text = getMessageText(msg);
    if (!text) return;

    logger.info({ channel: msg.channel, botId, textPreview: text.slice(0, 80) }, 'Bot message received');

    const userId = msg.user as string | undefined;
    const filter = isAmazonQAlarm(botId, userId, config.slack.amazonQBotId, text);
    if (!filter.shouldProcess) {
      logger.info({ reason: filter.reason }, 'Skipping message');
      return;
    }

    const alarm = parseAlarmMessage(text);
    const channel = msg.channel as string;
    const threadTs = (msg.ts as string) || '';

    const replyOpts = { client: client as any, channel, threadTs, logger };

    logger.info({ alarmName: alarm.alarmName, transition: filter.transition }, 'Processing alarm');

    // 분석 결과를 별도 채널로 보낼지 결정
    const targetChannel = config.analysisChannelId || channel;
    const targetOpts = { client: client as any, channel: targetChannel, threadTs: targetChannel !== channel ? '' : threadTs, logger };

    if (filter.transition === 'ALARM_TO_OK') {
      await postRecoveryMessage(targetOpts, alarm);
      return;
    }

    // OK → ALARM: full analysis
    let placeholderTs: string | undefined;
    try {
      placeholderTs = await postPlaceholder(targetOpts);
      const analysis = await pipeline.analyze(alarm);
      await updateWithAnalysis({ ...targetOpts, messageTs: placeholderTs }, alarm, analysis);
      logger.info({ alarmName: alarm.alarmName }, 'Analysis posted');
    } catch (err) {
      logger.error({ err, alarmName: alarm.alarmName }, 'Analysis failed');
      await postErrorMessage(targetOpts, alarm, placeholderTs).catch((e) =>
        logger.error({ err: e }, 'Failed to post error message'),
      );
    }
  });

  return app;
}
