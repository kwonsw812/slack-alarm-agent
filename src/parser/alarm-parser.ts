import type { AlarmInfo, AlarmTransition } from './types.js';

const HEADER_RE = /CloudWatch Alarm\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*Account:\s*(\d+)/;
const THRESHOLD_RE = /the threshold \(([\d.]+)\)/;
const DATAPOINTS_RE = /\[([^\]]+)\]/;
const DATAPOINT_RE = /([\d.]+)\s*\((\d{2}\/\d{2}\/\d{2}\s\d{2}:\d{2}:\d{2})\)/g;
const NAMESPACE_RE = /Namespace\n(.+)/;
const METRIC_RE = /Metric\n(.+)/;
const TIMESTAMP_RE = /Timestamp\n(.+)/;
const DESCRIPTION_RE = /Alarm Description\n(.+)/;

const METRIC_SUFFIXES = [
  '-Target-Response-Time',
  '-High-CPU',
  '-High-Memory',
  '-CPU-Utilization',
  '-Memory-Utilization',
  '-5xx-Error',
  '-4xx-Error',
  '-Unhealthy-Host',
  '-Queue-Depth',
  '-Throttle',
  '-Duration',
  '-Error-Rate',
  '-Latency',
  '-Connection-Count',
  '-Read-Latency',
  '-Write-Latency',
];

/** Slack encodes >, <, & as HTML entities in message text */
function normalizeSlackText(text: string): string {
  return text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
}

export function detectTransition(text: string): AlarmTransition {
  const t = normalizeSlackText(text);
  if (/Latest Update:.*is in OK state/i.test(t)) {
    return 'OK_UPDATE';
  }
  if (/OK\s*->\s*ALARM/i.test(t) || /OK to ALARM/i.test(t)) {
    return 'OK_TO_ALARM';
  }
  if (/ALARM\s*->\s*OK/i.test(t) || /ALARM to OK/i.test(t)) {
    return 'ALARM_TO_OK';
  }
  return 'UNKNOWN';
}

export function extractServiceName(alarmName: string): string {
  let name = alarmName;
  for (const suffix of METRIC_SUFFIXES) {
    if (name.endsWith(suffix)) {
      name = name.slice(0, -suffix.length);
      break;
    }
  }
  // Also try removing common prefixes like env prefixes
  return name.replace(/^(prod|staging|dev)-/, '');
}

export function parseAlarmMessage(rawText: string): AlarmInfo {
  const text = normalizeSlackText(rawText);
  const headerMatch = text.match(HEADER_RE);
  const alarmName = headerMatch?.[1]?.trim() ?? '';
  const region = headerMatch?.[2]?.trim() ?? '';
  const accountId = headerMatch?.[3]?.trim() ?? '';

  const transition = detectTransition(text);
  const state: AlarmInfo['state'] =
    transition === 'OK_TO_ALARM'
      ? 'ALARM'
      : transition === 'ALARM_TO_OK' || transition === 'OK_UPDATE'
        ? 'OK'
        : 'UNKNOWN';

  const thresholdMatch = text.match(THRESHOLD_RE);
  const threshold = thresholdMatch ? parseFloat(thresholdMatch[1]) : null;

  const datapoints: AlarmInfo['datapoints'] = [];
  const datapointsBlock = text.match(DATAPOINTS_RE);
  if (datapointsBlock) {
    let match: RegExpExecArray | null;
    const re = new RegExp(DATAPOINT_RE.source, DATAPOINT_RE.flags);
    while ((match = re.exec(datapointsBlock[1])) !== null) {
      datapoints.push({
        value: parseFloat(match[1]),
        timestamp: match[2],
      });
    }
  }

  const namespace = text.match(NAMESPACE_RE)?.[1]?.trim() ?? '';
  const metricName = text.match(METRIC_RE)?.[1]?.trim() ?? '';
  const timestamp = text.match(TIMESTAMP_RE)?.[1]?.trim() ?? '';
  const description = text.match(DESCRIPTION_RE)?.[1]?.trim() ?? '';

  const serviceName = extractServiceName(alarmName);

  return {
    alarmName,
    region,
    accountId,
    namespace,
    metricName,
    serviceName,
    state,
    threshold,
    datapoints,
    timestamp,
    description,
    rawMessage: rawText,
  };
}
