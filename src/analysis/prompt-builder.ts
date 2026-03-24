import type { AlarmInfo } from '../parser/types.js';
import type { GrafanaResult } from '../grafana/grafana-service.js';

const SYSTEM_PROMPT = `You are an expert SRE assistant analyzing CloudWatch alarms. Your analysis should be:
- Concise and actionable (Slack-friendly, max 3000 chars)
- Written in Korean for the oncall engineering team
- Structured with clear sections
- Based ONLY on the actual data provided (metrics, logs)

Provide:
1. **요약**: 1-2줄로 알람 상황 요약
2. **원인 분석**: 수집된 메트릭과 로그 데이터를 기반으로 구체적 원인 분석. 실제 수치와 에러 메시지를 인용할 것
3. **권장 조치**: 데이터에서 파악된 원인에 기반한 구체적 조치 방법 (우선순위 순)
4. **참고 대시보드**: 관련 Grafana 대시보드 링크

IMPORTANT:
- Do NOT make up data or metrics that were not provided
- Do NOT give generic advice like "check CPU" if you have actual CPU data — instead analyze the data
- If metrics show normal values, say so explicitly
- If logs contain specific errors, quote them and explain what they mean
- Focus on WHAT the data tells us, not generic troubleshooting steps`;

export function buildPrompt(
  alarm: AlarmInfo,
  grafana: GrafanaResult | null,
): { system: string; user: string } {

  let userPrompt = `## CloudWatch 알람 정보
- 알람명: ${alarm.alarmName}
- 네임스페이스: ${alarm.namespace || 'N/A'}
- 메트릭: ${alarm.metricName || 'N/A'}
- 서비스: ${alarm.serviceName}
- 리전: ${alarm.region}
- 상태: ${alarm.state}
- 임계값: ${alarm.threshold ?? 'N/A'}
- 설명: ${alarm.description || 'N/A'}
- 타임스탬프: ${alarm.timestamp || 'N/A'}`;

  if (alarm.datapoints.length > 0) {
    userPrompt += `\n\n## 알람 데이터포인트\n`;
    for (const dp of alarm.datapoints) {
      userPrompt += `- ${dp.timestamp}: ${dp.value}\n`;
    }
  }

  if (grafana) {
    if (grafana.otelService) {
      userPrompt += `\n\n## OTel 서비스 매핑\n알람 서비스: ${alarm.serviceName} → OTel 서비스: ${grafana.otelService}`;
    }

    userPrompt += `\n\n## Grafana Prometheus 메트릭 (최근 30분)\n${grafana.metrics}`;
    userPrompt += `\n\n## Loki 에러 로그 (최근 15분)\n${grafana.logs}`;

    if (grafana.dashboards) {
      userPrompt += `\n\n## 관련 대시보드\n${grafana.dashboards}`;
    }
  } else {
    userPrompt += `\n\n## Grafana 데이터\nGrafana 연결 실패 — 메트릭/로그 데이터 없음`;
  }

  return { system: SYSTEM_PROMPT, user: userPrompt };
}
