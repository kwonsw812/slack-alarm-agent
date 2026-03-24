import { execFile } from 'child_process';
import type { Logger } from '../util/logger.js';

export class ClaudeClient {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  async analyze(system: string, user: string): Promise<string> {
    this.logger.info('Calling Claude CLI...');
    const startTime = Date.now();

    const prompt = `${system}\n\n${user}`;
    const result = await this.runClaude(prompt);

    const elapsed = Date.now() - startTime;
    this.logger.info({ elapsed }, 'Claude CLI response received');

    return result;
  }

  private runClaude(prompt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      execFile(
        'claude',
        ['-p', prompt, '--output-format', 'text'],
        {
          maxBuffer: 1024 * 1024 * 10,
          timeout: 10 * 60 * 1000,
        },
        (err, stdout, stderr) => {
          if (err) {
            reject(new Error(`claude CLI 실행 실패: ${err.message}\n${stderr}`));
            return;
          }
          resolve(stdout.trim());
        },
      );
    });
  }
}
