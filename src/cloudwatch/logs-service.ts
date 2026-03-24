import { CloudWatchLogsQuerier, type LogQueryResult } from './logs-client.js';
import type { AlarmInfo } from '../parser/types.js';
import type { Logger } from '../util/logger.js';

const LOG_GROUP_PATTERNS = [
  (service: string) => `/ecs/${service}`,
  (service: string) => `/aws/lambda/${service}`,
  (service: string) => `/ecs/${service.toLowerCase()}`,
];

const DEFAULT_QUERY = `fields @timestamp, @message
| filter @message like /ERROR|Exception|FATAL/
| sort @timestamp desc
| limit 20`;

export class LogsService {
  private querier: CloudWatchLogsQuerier;
  private logger: Logger;

  constructor(region: string, logger: Logger) {
    this.querier = new CloudWatchLogsQuerier(region, logger);
    this.logger = logger;
  }

  async getErrorLogs(alarm: AlarmInfo): Promise<LogQueryResult[]> {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 15 * 60 * 1000); // 15 minutes ago

    for (const pattern of LOG_GROUP_PATTERNS) {
      const logGroup = pattern(alarm.serviceName);
      try {
        this.logger.info({ logGroup }, 'Querying CloudWatch Logs');
        const results = await this.querier.queryLogs(logGroup, DEFAULT_QUERY, startTime, endTime);
        if (results.length > 0) return results;
      } catch (err) {
        this.logger.debug({ logGroup, err }, 'Log group query failed, trying next pattern');
      }
    }

    this.logger.warn({ serviceName: alarm.serviceName }, 'No error logs found in any log group');
    return [];
  }
}
