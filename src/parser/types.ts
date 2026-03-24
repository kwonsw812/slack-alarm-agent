export interface AlarmInfo {
  alarmName: string;
  region: string;
  accountId: string;
  namespace: string;
  metricName: string;
  serviceName: string;
  state: 'ALARM' | 'OK' | 'UNKNOWN';
  threshold: number | null;
  datapoints: Array<{ value: number; timestamp: string }>;
  timestamp: string;
  description: string;
  rawMessage: string;
}

export type AlarmTransition = 'OK_TO_ALARM' | 'ALARM_TO_OK' | 'OK_UPDATE' | 'UNKNOWN';
