import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction, UserRole } from '@prisma/client';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async logAction(
    action: AuditAction,
    userId: string,
    caseId?: string,
    details?: string,
  ) {
    return this.prisma.audit_log.create({
      data: {
        action,
        user_id: userId,
        case_id: caseId,
        details,
      },
    });
  }

  async getAuditLogs(
    caseId?: string,
    userId?: string,
    action?: AuditAction,
    skip = 0,
    take = 50,
  ) {
    const where: any = {};
    if (caseId) where.case_id = caseId;
    if (userId) where.user_id = userId;
    if (action) where.action = action;

    return this.prisma.audit_log.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip,
      take,
    });
  }

  async canAccessAuditLogs(userRole: string): Promise<boolean> {
    const allowedRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];
    return allowedRoles.includes(userRole as UserRole);
  }
}
