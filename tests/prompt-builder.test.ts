import { describe, it, expect } from 'vitest';
import { buildPrompt } from '../src/analysis/prompt-builder.js';
import type { AlarmInfo } from '../src/parser/types.js';

const mockAlarm: AlarmInfo = {
  alarmName: 'prod-api-Target-Response-Time',
  region: 'ap-northeast-2',
  accountId: '123456789012',
  namespace: 'AWS/ApplicationELB',
  metricName: 'TargetResponseTime',
  serviceName: 'api',
  state: 'ALARM',
  threshold: 1.0,
  datapoints: [{ value: 1.234, timestamp: '03/12/26 08:20:08' }],
  timestamp: 'Thu, 12 Mar 2026 08:24:08 UTC',
  description: 'Response time exceeded threshold',
  rawMessage: 'raw...',
};

describe('buildPrompt', () => {
  it('includes alarm info in user prompt', () => {
    const { user } = buildPrompt(mockAlarm, null, []);
    expect(user).toContain('prod-api-Target-Response-Time');
    expect(user).toContain('AWS/ApplicationELB');
    expect(user).toContain('TargetResponseTime');
    expect(user).toContain('1.234');
  });

  it('includes Grafana data when available', () => {
    const { user } = buildPrompt(mockAlarm, { metrics: 'p99=1.5s', dashboards: '[]' }, []);
    expect(user).toContain('p99=1.5s');
  });

  it('notes Grafana failure when null', () => {
    const { user } = buildPrompt(mockAlarm, null, []);
    expect(user).toContain('Grafana 연결 실패');
  });

  it('includes logs and masks PII', () => {
    const logs = [{ timestamp: '2026-03-12T08:20:00Z', message: 'ERROR: user test@example.com failed' }];
    const { user } = buildPrompt(mockAlarm, null, logs);
    expect(user).toContain('[EMAIL]');
    expect(user).not.toContain('test@example.com');
  });

  it('system prompt includes SRE context', () => {
    const { system } = buildPrompt(mockAlarm, null, []);
    expect(system).toContain('SRE');
    expect(system).toContain('Korean');
  });
});
