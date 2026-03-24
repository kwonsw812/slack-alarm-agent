import 'dotenv/config';
import { loadConfig } from './config.js';
import { createLogger } from './util/logger.js';
import { createSlackApp } from './slack/app.js';
import { GrafanaService } from './grafana/grafana-service.js';
import { ClaudeClient } from './llm/claude-client.js';
import { SequentialPipeline } from './analysis/sequential-pipeline.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  logger.info('Starting Slack Alarm Agent...');

  // Initialize services
  const grafanaService = new GrafanaService(
    config.grafana.url,
    config.grafana.serviceAccountToken,
    logger,
  );
  await grafanaService.loadMetricMap(join(__dirname, '..', 'config', 'metric-map.json'));

  const claudeClient = new ClaudeClient(logger);

  // Create pipeline (Grafana handles both metrics and logs via MCP)
  const pipeline = new SequentialPipeline(grafanaService, claudeClient, logger);

  // Start Slack app
  const app = createSlackApp(config, pipeline, logger);
  await app.start();

  logger.info('Slack Alarm Agent is running!');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
