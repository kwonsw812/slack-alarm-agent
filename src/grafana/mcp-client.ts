import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { Logger } from '../util/logger.js';

export class GrafanaMcpClient {
  private client: Client | null = null;
  private transport: StdioClientTransport | null = null;
  private logger: Logger;
  private grafanaUrl: string;
  private serviceAccountToken: string;

  constructor(grafanaUrl: string, serviceAccountToken: string, logger: Logger) {
    this.grafanaUrl = grafanaUrl;
    this.serviceAccountToken = serviceAccountToken;
    this.logger = logger;
  }

  async connect(): Promise<void> {
    this.transport = new StdioClientTransport({
      command: 'npx',
      args: ['@leval/mcp-grafana'],
      env: {
        ...process.env,
        GRAFANA_URL: this.grafanaUrl,
        GRAFANA_SERVICE_ACCOUNT_TOKEN: this.serviceAccountToken,
      },
    });

    this.client = new Client({
      name: 'slack-alarm-agent',
      version: '1.0.0',
    });

    await this.client.connect(this.transport);
    this.logger.info('Grafana MCP client connected');
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    if (!this.client) throw new Error('Grafana MCP client not connected');
    const result = await this.client.callTool({ name, arguments: args });
    return result;
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.transport = null;
      this.logger.info('Grafana MCP client disconnected');
    }
  }
}
