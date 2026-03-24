export interface Config {
  slack: {
    botToken: string;
    appToken: string;
    amazonQBotId: string;
  };
  grafana: {
    url: string;
    serviceAccountToken: string;
  };
  aws: {
    region: string;
  };
  analysisChannelId: string | null;
  logLevel: string;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): Config {
  return {
    slack: {
      botToken: requireEnv('SLACK_BOT_TOKEN'),
      appToken: requireEnv('SLACK_APP_TOKEN'),
      amazonQBotId: requireEnv('AMAZON_Q_BOT_ID'),
    },
    grafana: {
      url: requireEnv('GRAFANA_URL'),
      serviceAccountToken: requireEnv('GRAFANA_SERVICE_ACCOUNT_TOKEN'),
    },
    aws: {
      region: process.env['AWS_REGION'] || 'ap-northeast-2',
    },
    analysisChannelId: process.env['ANALYSIS_CHANNEL_ID'] || null,
    logLevel: process.env['LOG_LEVEL'] || 'info',
  };
}
