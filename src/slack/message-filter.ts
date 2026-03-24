import type { AlarmTransition } from '../parser/types.js';
import { detectTransition } from '../parser/alarm-parser.js';

const recentAlarms = new Map<string, number>();
const DEBOUNCE_MS = 5 * 60 * 1000; // 5 minutes

export interface FilterResult {
  shouldProcess: boolean;
  transition: AlarmTransition;
  reason?: string;
}

export function isAmazonQAlarm(
  botId: string | undefined,
  userId: string | undefined,
  expectedBotId: string,
  text: string,
): FilterResult {
  if (botId !== expectedBotId && userId !== expectedBotId) {
    return { shouldProcess: false, transition: 'UNKNOWN', reason: 'not Amazon Q bot' };
  }

  if (!text.includes('CloudWatch Alarm')) {
    return { shouldProcess: false, transition: 'UNKNOWN', reason: 'not a CloudWatch Alarm message' };
  }

  const transition = detectTransition(text);

  if (transition === 'OK_UPDATE') {
    return { shouldProcess: false, transition, reason: 'OK state update, skipping' };
  }

  if (transition === 'ALARM_TO_OK') {
    return { shouldProcess: true, transition, reason: 'alarm recovery' };
  }

  if (transition === 'OK_TO_ALARM') {
    // Debounce: extract alarm name for dedup
    const alarmNameMatch = text.match(/CloudWatch Alarm\s*\|\s*(.+?)\s*\|/);
    const alarmName = alarmNameMatch?.[1]?.trim() ?? '';
    if (alarmName) {
      const now = Date.now();
      const lastSeen = recentAlarms.get(alarmName);
      if (lastSeen && now - lastSeen < DEBOUNCE_MS) {
        return {
          shouldProcess: false,
          transition,
          reason: `debounced: ${alarmName} was processed within last 5 minutes`,
        };
      }
      recentAlarms.set(alarmName, now);
      // Cleanup old entries
      for (const [key, ts] of recentAlarms) {
        if (now - ts > DEBOUNCE_MS) recentAlarms.delete(key);
      }
    }
    return { shouldProcess: true, transition };
  }

  return { shouldProcess: false, transition, reason: 'unknown transition' };
}
