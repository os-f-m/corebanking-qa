import { db, TABLES } from '../../database/connection';
import { logger, auditLogger } from '../../utils/logger';

interface AuditLogInput {
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  description?: string;
}

export async function createAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const { v4: uuidv4 } = await import('uuid');

    await db(TABLES.AUDIT_LOGS).insert({
      id: uuidv4(),
      user_id: input.userId || null,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId || null,
      old_values: input.oldValues ? JSON.stringify(input.oldValues) : null,
      new_values: input.newValues ? JSON.stringify(input.newValues) : null,
      ip_address: input.ipAddress || null,
      user_agent: input.userAgent || null,
      request_id: input.requestId || null,
      severity: input.severity || 'low',
      description: input.description || null,
    });

    auditLogger.info('audit', {
      userId: input.userId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      severity: input.severity || 'low',
      description: input.description,
    });
  } catch (err) {
    logger.error('Failed to write audit log', { error: (err as Error).message, input });
  }
}
