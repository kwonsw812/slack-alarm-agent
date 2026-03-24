import type { AlarmInfo } from '../parser/types.js';

export interface AnalysisPipeline {
  analyze(alarm: AlarmInfo): Promise<string>;
}
