import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType, CaseStatus } from '@prisma/client';

@Injectable()
export class NotificationService {
  constructor(private prisma: PrismaService) {}

  async createNotification(
    recipient: string,
    notificationType: NotificationType,
    content: string,
    caseId?: string,
    recipientType?: string,
  ) {
    return this.prisma.notification_log.create({
      data: {
        recipient,
        notification_type: notificationType,
        content,
        case_id: caseId,
        recipient_type: recipientType,
      },
    });
  }

  async sendMockSms(phone: string, content: string, caseId?: string) {
    console.log(`[Mock SMS] Sending to ${phone}: ${content}`);
    return this.createNotification(phone, NotificationType.sms, content, caseId, 'phone');
  }

  async scanOverdueCases() {
    const overdueCases = await this.prisma.complaint_case.findMany({
      where: {
        status: {
          in: [CaseStatus.assigned, CaseStatus.processing],
        },
        assigned_at: {
          lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        },
      },
      include: {
        assignments: {
          where: { is_active: true },
          include: {
            handler: true,
          },
        },
      },
    });

    const notifications = [];
    for (const caseData of overdueCases) {
      for (const assignment of caseData.assignments) {
        if (assignment.handler?.phone) {
          const content = `【投诉督办提醒】您单位承办的投诉案件「${caseData.title}」已超期，请尽快办理。案件编号：${caseData.query_code}`;
          notifications.push(
            await this.sendMockSms(assignment.handler.phone, content, caseData.id),
          );
        }
      }
    }

    return {
      scannedCount: overdueCases.length,
      notificationCount: notifications.length,
      notifications,
    };
  }

  async getNotificationLogs(
    caseId?: string,
    isSent?: boolean,
    skip = 0,
    take = 50,
  ) {
    const where: any = {};
    if (caseId) where.case_id = caseId;
    if (isSent !== undefined) where.is_sent = isSent;

    return this.prisma.notification_log.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip,
      take,
    });
  }
}
