import {
  CloudWatchLogsClient,
  StartQueryCommand,
  GetQueryResultsCommand,
  type ResultField,
} from '@aws-sdk/client-cloudwatch-logs';
import type { Logger } from '../util/logger.js';

export interface LogQueryResult {
  timestamp: string;
  message: string;
}

export class CloudWatchLogsQuerier {
  private client: CloudWatchLogsClient;
  private logger: Logger;

  constructor(region: string, logger: Logger) {
    this.client = new CloudWatchLogsClient({ region });
    this.logger = logger;
  }

  async queryLogs(
    logGroupName: string,
    queryString: string,
    startTime: Date,
    endTime: Date,
  ): Promise<LogQueryResult[]> {
    const startQuery = await this.client.send(
      new StartQueryCommand({
        logGroupName,
        startTime: Math.floor(startTime.getTime() / 1000),
        endTime: Math.floor(endTime.getTime() / 1000),
        queryString,
      }),
    );

    const queryId = startQuery.queryId;
    if (!queryId) throw new Error('Failed to start CloudWatch Logs query');

    // Poll for results
    for (let i = 0; i < 30; i++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const result = await this.client.send(
        new GetQueryResultsCommand({ queryId }),
      );

      if (result.status === 'Complete') {
        return (result.results || []).map((row: ResultField[]) => ({
          timestamp: row.find((f) => f.field === '@timestamp')?.value || '',
          message: row.find((f) => f.field === '@message')?.value || '',
        }));
      }

      if (result.status === 'Failed' || result.status === 'Cancelled') {
        throw new Error(`CloudWatch Logs query ${result.status}`);
      }
    }

    this.logger.warn({ queryId }, 'CloudWatch Logs query timed out after 30s');
    return [];
  }
}
