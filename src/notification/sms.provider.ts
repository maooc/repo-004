import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);

  async send(phone: string, content: string): Promise<{ success: boolean; messageId?: string }> {
    this.logger.log(`[Mock SMS Provider] Sending SMS to ${phone}: ${content}`);
    this.logger.log(`[Mock SMS Provider] SMS sent successfully (Mock Mode)`);
    return {
      success: true,
      messageId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    };
  }
}
