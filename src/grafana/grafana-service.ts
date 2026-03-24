import { GrafanaMcpClient } from './mcp-client.js';
import type { AlarmInfo } from '../parser/types.js';
import type { Logger } from '../util/logger.js';
import { readFile } from 'fs/promises';
import { maskPII } from '../analysis/pii-masker.js';

interface MetricMapConfig {
  datasources: {
    prometheus: string;
    loki: string;
  };
  defaultEnv: string;
  serviceMap: Record<string, string>;
  queries: Record<string, string>;
  lokiQuery: string;
  dashboardSearch: string;
}

export interface GrafanaResult {
  metrics: string;
  logs: string;
  dashboards: string;
  otelService: string | null;
}

export class GrafanaService {
  private mcpClient: GrafanaMcpClient;
  private logger: Logger;
  private config: MetricMapConfig | null = null;

  constructor(grafanaUrl: string, serviceAccountToken: string, logger: Logger) {
    this.mcpClient = new GrafanaMcpClient(grafanaUrl, serviceAccountToken, logger);
    this.logger = logger;
  }

  async loadMetricMap(path: string): Promise<void> {
    try {
      const content = await readFile(path, 'utf-8');
      this.config = JSON.parse(content);
      this.logger.info({ services: Object.keys(this.config!.serviceMap).length }, 'Metric map loaded');
    } catch (err) {
      this.logger.warn({ err }, 'Failed to load metric map');
    }
  }

  /**
   * Resolve alarm service name to OTel service name using serviceMap.
   */
  resolveServiceName(alarmServiceName: string): string | null {
    if (!this.config) return null;

    const lower = alarmServiceName.toLowerCase();

    // Direct match
    if (this.config.serviceMap[lower]) {
      return this.config.serviceMap[lower];
    }

    // Fuzzy: check if any key is contained in the alarm service name
    for (const [key, value] of Object.entries(this.config.serviceMap)) {
      if (lower.includes(key)) {
        return value;
      }
    }

    return null;
  }

  async queryAll(alarm: AlarmInfo): Promise<GrafanaResult> {
    if (!this.config) {
      return { metrics: 'Config not loaded', logs: 'Config not loaded', dashboards: '', otelService: null };
    }

    const otelService = this.resolveServiceName(alarm.serviceName);
    if (!otelService) {
      this.logger.warn({ alarmService: alarm.serviceName }, 'No OTel service mapping found');
      return {
        metrics: `서비스 매핑 없음: ${alarm.serviceName} → metric-map.json의 serviceMap에 추가 필요`,
        logs: '서비스 매핑 없음',
        dashboards: '',
        otelService: null,
      };
    }

    const env = this.config.defaultEnv;
    this.logger.info({ alarmService: alarm.serviceName, otelService, env }, 'Resolved service mapping');

    try {
      await this.mcpClient.connect();

      const [metrics, logs, dashboards] = await Promise.all([
        this.fetchMetrics(otelService, env),
        this.fetchLokiLogs(otelService, env),
        this.fetchDashboards(),
      ]);

      return { metrics, logs, dashboards, otelService };
    } finally {
      await this.mcpClient.close();
    }
  }

  private async fetchMetrics(service: string, env: string): Promise<string> {
    if (!this.config) return 'No config';

    const results: string[] = [];
    const now = new Date().toISOString();
    const start = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    for (const [name, template] of Object.entries(this.config.queries)) {
      const expr = template
        .replace(/\{\{service\}\}/g, service)
        .replace(/\{\{env\}\}/g, env);

      try {
        this.logger.info({ name, expr: expr.slice(0, 80) }, 'Running Prometheus query');
        const result = await this.mcpClient.callTool('query_prometheus', {
          datasourceUid: this.config.datasources.prometheus,
          expr,
          queryType: 'range',
          startTime: start,
          endTime: now,
          stepSeconds: 60,
        });

        results.push(`### ${name}\nQuery: ${expr}\n${formatResult(result)}`);
      } catch (err) {
        this.logger.warn({ name, err }, 'Prometheus query failed');
        results.push(`### ${name}\nQuery failed`);
      }
    }

    return results.join('\n\n') || 'No metric data available';
  }

  private async fetchLokiLogs(service: string, env: string): Promise<string> {
    if (!this.config) return 'No config';

    const logql = this.config.lokiQuery
      .replace(/\{\{service\}\}/g, service)
      .replace(/\{\{env\}\}/g, env);

    const now = new Date().toISOString();
    const start = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    try {
      this.logger.info({ logql }, 'Running Loki query');
      const result = await this.mcpClient.callTool('query_loki_logs', {
        datasourceUid: this.config.datasources.loki,
        logql,
        startRfc3339: start,
        endRfc3339: now,
        limit: 30,
        direction: 'backward',
      });

      const formatted = formatResult(result);
      return `LogQL: ${logql}\n${maskPII(formatted)}`;
    } catch (err) {
      this.logger.warn({ logql, err }, 'Loki query failed');
      return `Loki query failed: ${err}`;
    }
  }

  private async fetchDashboards(): Promise<string> {
    if (!this.config) return '';

    try {
      const result = await this.mcpClient.callTool('search_dashboards', {
        query: this.config.dashboardSearch,
      });
      return formatResult(result);
    } catch (err) {
      this.logger.warn({ err }, 'Dashboard search failed');
      return '';
    }
  }
}

function formatResult(result: unknown): string {
  if (!result) return 'No data';
  const str = JSON.stringify(result, null, 2);
  if (str.length > 4000) {
    return str.slice(0, 4000) + '\n... (truncated)';
  }
  return str;
}
