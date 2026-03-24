import { describe, it, expect } from 'vitest';
import { parseAlarmMessage, detectTransition, extractServiceName } from '../src/parser/alarm-parser.js';
import sampleAlarms from './fixtures/sample-alarms.json';

describe('detectTransition', () => {
  it('detects OK -> ALARM transition', () => {
    expect(detectTransition(sampleAlarms[0].text)).toBe('OK_TO_ALARM');
  });

  it('detects ALARM -> OK transition', () => {
    expect(detectTransition(sampleAlarms[1].text)).toBe('ALARM_TO_OK');
  });

  it('detects OK state update', () => {
    expect(detectTransition(sampleAlarms[2].text)).toBe('OK_UPDATE');
  });

  it('returns UNKNOWN for unrecognized text', () => {
    expect(detectTransition('some random message')).toBe('UNKNOWN');
  });
});

describe('extractServiceName', () => {
  it('strips metric suffix from alarm name', () => {
    expect(extractServiceName('prod-api-Target-Response-Time')).toBe('api');
  });

  it('strips env prefix', () => {
    expect(extractServiceName('prod-payment-service-High-CPU')).toBe('payment-service');
  });

  it('handles name without known suffix', () => {
    expect(extractServiceName('prod-custom-alarm')).toBe('custom-alarm');
  });
});

describe('parseAlarmMessage', () => {
  it('parses OK -> ALARM message correctly', () => {
    const alarm = parseAlarmMessage(sampleAlarms[0].text);

    expect(alarm.alarmName).toBe('prod-api-Target-Response-Time');
    expect(alarm.region).toBe('ap-northeast-2');
    expect(alarm.accountId).toBe('123456789012');
    expect(alarm.namespace).toBe('AWS/ApplicationELB');
    expect(alarm.metricName).toBe('TargetResponseTime');
    expect(alarm.state).toBe('ALARM');
    expect(alarm.threshold).toBe(1.0);
    expect(alarm.datapoints).toHaveLength(3);
    expect(alarm.datapoints[0]).toEqual({ value: 1.234, timestamp: '03/12/26 08:20:08' });
    expect(alarm.description).toContain('5분 간격으로');
    expect(alarm.serviceName).toBe('api');
  });

  it('parses ALARM -> OK message correctly', () => {
    const alarm = parseAlarmMessage(sampleAlarms[1].text);

    expect(alarm.alarmName).toBe('prod-api-Target-Response-Time');
    expect(alarm.state).toBe('OK');
    expect(alarm.threshold).toBe(1.0);
    expect(alarm.datapoints).toHaveLength(3);
  });

  it('handles OK state update (minimal info)', () => {
    const alarm = parseAlarmMessage(sampleAlarms[2].text);

    expect(alarm.state).toBe('OK');
    expect(alarm.alarmName).toBe('');  // No standard header
    expect(alarm.rawMessage).toBe(sampleAlarms[2].text);
  });

  it('returns rawMessage for unparseable text', () => {
    const alarm = parseAlarmMessage('random text without alarm info');

    expect(alarm.rawMessage).toBe('random text without alarm info');
    expect(alarm.alarmName).toBe('');
    expect(alarm.state).toBe('UNKNOWN');
  });
});
