import { db, TABLES } from '../../database/connection';
import { logger } from '../../utils/logger';
import { v4 as uuidv4 } from 'uuid';

interface NotificationInput {
  userId: string;
  channel: 'email' | 'sms' | 'in_app';
  type: 'transaction_alert' | 'loan_update' | 'account_update' | 'security_alert' | 'kyc_update' | 'general';
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export async function sendNotification(input: NotificationInput): Promise<void> {
  try {
    await db(TABLES.NOTIFICATIONS).insert({
      id: uuidv4(),
      user_id: input.userId,
      channel: input.channel,
      type: input.type,
      title: input.title,
      message: input.message,
      status: 'sent',
      sent_at: new Date(),
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    });

    // Simulate channel dispatch
    if (input.channel === 'email') {
      logger.info('[EMAIL MOCK] Sending email', { to: input.userId, subject: input.title });
    } else if (input.channel === 'sms') {
      logger.info('[SMS MOCK] Sending SMS', { to: input.userId, message: input.message.slice(0, 160) });
    }
  } catch (err) {
    logger.error('Failed to send notification', { error: (err as Error).message });
  }
}
