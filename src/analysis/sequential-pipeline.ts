import type { AnalysisPipeline } from './pipeline.js';
import type { AlarmInfo } from '../parser/types.js';
import type { GrafanaService, GrafanaResult } from '../grafana/grafana-service.js';
import type { ClaudeClient } from '../llm/claude-client.js';
import type { Logger } from '../util/logger.js';
import { buildPrompt } from './prompt-builder.js';

export class SequentialPipeline implements AnalysisPipeline {
  constructor(
    private grafanaService: GrafanaService,
    private claudeClient: ClaudeClient,
    private logger: Logger,
  ) {}

  async analyze(alarm: AlarmInfo): Promise<string> {
    this.logger.info({ alarmName: alarm.alarmName }, 'Starting analysis pipeline');

    // Grafana에서 메트릭 + Loki 로그 + 대시보드를 한번에 조회
    let grafanaResult: GrafanaResult | null = null;
    try {
      grafanaResult = await this.grafanaService.queryAll(alarm);
    } catch (err) {
      this.logger.error({ err }, 'Grafana data collection failed, continuing without data');
    }

    // Build prompt and call Claude
    const { system, user } = buildPrompt(alarm, grafanaResult);
    const analysis = await this.claudeClient.analyze(system, user);

    this.logger.info({ alarmName: alarm.alarmName }, 'Analysis pipeline complete');
    return analysis;
  }
}
