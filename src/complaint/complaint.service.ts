import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitComplaintDto } from './dto/submit-complaint.dto';
import { CaseStatus, UserRole } from '@prisma/client';

@Injectable()
export class ComplaintService {
  constructor(private prisma: PrismaService) {}

  private generateQueryCode(): string {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `TS${timestamp}${random}`;
  }

  async submitComplaint(dto: SubmitComplaintDto) {
    const queryCode = this.generateQueryCode();

    const complaint = await this.prisma.complaint_case.create({
      data: {
        query_code: queryCode,
        title: dto.title,
        content: dto.content,
        complainant_name: dto.complainantName,
        complainant_phone: dto.complainantPhone,
        category: dto.category,
        status: CaseStatus.submitted,
      },
    });

    return {
      id: complaint.id,
      queryCode: complaint.query_code,
      status: complaint.status,
      submittedAt: complaint.submitted_at,
    };
  }

  async getProgressByQueryCode(queryCode: string) {
    const complaint = await this.prisma.complaint_case.findUnique({
      where: { query_code: queryCode },
      include: {
        feedbacks: {
          orderBy: { submitted_at: 'desc' },
        },
      },
    });

    if (!complaint) {
      throw new NotFoundException('未找到该投诉案件');
    }

    return {
      id: complaint.id,
      queryCode: complaint.query_code,
      title: complaint.title,
      status: complaint.status,
      submittedAt: complaint.submitted_at,
      acceptedAt: complaint.accepted_at,
      closedAt: complaint.closed_at,
      feedbacks: complaint.feedbacks.map((f) => ({
        content: f.content,
        submittedAt: f.submitted_at,
      })),
    };
  }

  async getIntakeStaffCases(userId: string, userRole: string) {
    const allowedRoles: UserRole[] = [UserRole.intake_staff, UserRole.supervisor, UserRole.admin];
    if (!allowedRoles.includes(userRole as UserRole)) {
      throw new ForbiddenException('无权访问');
    }

    return this.prisma.complaint_case.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        assignments: {
          where: { is_active: true },
          include: {
            handler: {
              select: {
                id: true,
                display_name: true,
              },
            },
          },
        },
      },
    });
  }

  async getCaseDetail(caseId: string, userId: string, userRole: string, unitId?: string) {
    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: caseId },
      include: {
        assignments: {
          where: { is_active: true },
          include: {
            handler: {
              select: {
                id: true,
                display_name: true,
                unit_id: true,
              },
            },
          },
        },
        feedbacks: {
          orderBy: { submitted_at: 'desc' },
        },
      },
    });

    if (!caseData) {
      throw new NotFoundException('未找到该案件');
    }

    const allowedRoles: UserRole[] = [UserRole.intake_staff, UserRole.supervisor, UserRole.admin];
    if (allowedRoles.includes(userRole as UserRole)) {
      return caseData;
    }

    if (userRole === UserRole.handler_unit) {
      const activeAssignment = caseData.assignments.find(
        (a) => a.handler_unit_id === unitId || a.handler?.unit_id === unitId,
      );
      if (!activeAssignment) {
        throw new ForbiddenException('无权访问该案件');
      }
      return caseData;
    }

    throw new ForbiddenException('无权访问');
  }

  async acceptCase(caseId: string) {
    return this.prisma.complaint_case.update({
      where: { id: caseId },
      data: {
        status: CaseStatus.accepted,
        accepted_at: new Date(),
      },
    });
  }

  async updateStatus(caseId: string, status: CaseStatus) {
    return this.prisma.complaint_case.update({
      where: { id: caseId },
      data: { status },
    });
  }

  async canSubmitFeedback(caseId: string): Promise<boolean> {
    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: caseId },
      select: { status: true },
    });

    if (!caseData) return false;
    return caseData.status !== CaseStatus.closed;
  }

  async closeCase(caseId: string) {
    return this.prisma.complaint_case.update({
      where: { id: caseId },
      data: {
        status: CaseStatus.closed,
        closed_at: new Date(),
      },
    });
  }
}
