import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ReturnCaseDto } from './dto/return-case.dto';
import { CloseCaseDto } from './dto/close-case.dto';
import { CaseStatus, UserRole } from '@prisma/client';

@Injectable()
export class FeedbackService {
  constructor(private prisma: PrismaService) {}

  async submitFeedback(dto: SubmitFeedbackDto, userId: string, unitId: string) {
    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: dto.caseId },
    });

    if (!caseData) {
      throw new NotFoundException('案件不存在');
    }

    if (caseData.status === CaseStatus.closed) {
      throw new BadRequestException('案件已归档，无法提交反馈');
    }

    const assignment = await this.prisma.case_assignment.findFirst({
      where: {
        case_id: dto.caseId,
        handler_unit_id: unitId,
        is_active: true,
      },
    });

    if (!assignment) {
      throw new ForbiddenException('无权提交该案件的反馈');
    }

    return this.prisma.$transaction(async (prisma) => {
      const feedback = await prisma.case_feedback.create({
        data: {
          case_id: dto.caseId,
          content: dto.content,
          submitted_by: userId,
        },
      });

      await prisma.complaint_case.update({
        where: { id: dto.caseId },
        data: { status: CaseStatus.replied },
      });

      return feedback;
    });
  }

  async returnCase(dto: ReturnCaseDto, userId: string, unitId: string) {
    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: dto.caseId },
    });

    if (!caseData) {
      throw new NotFoundException('案件不存在');
    }

    if (caseData.status === CaseStatus.closed) {
      throw new BadRequestException('案件已归档，无法退回');
    }

    const assignment = await this.prisma.case_assignment.findFirst({
      where: {
        case_id: dto.caseId,
        handler_unit_id: unitId,
        is_active: true,
      },
    });

    if (!assignment) {
      throw new ForbiddenException('无权退回该案件');
    }

    return this.prisma.$transaction(async (prisma) => {
      const feedback = await prisma.case_feedback.create({
        data: {
          case_id: dto.caseId,
          content: dto.reason,
          submitted_by: userId,
          is_return: true,
          return_reason: dto.reason,
        },
      });

      await prisma.complaint_case.update({
        where: { id: dto.caseId },
        data: { status: CaseStatus.returned },
      });

      return feedback;
    });
  }

  async closeCase(dto: CloseCaseDto, userId: string, userRole: string) {
    const allowedRoles: UserRole[] = [UserRole.intake_staff, UserRole.supervisor, UserRole.admin];
    if (!allowedRoles.includes(userRole as UserRole)) {
      throw new ForbiddenException('无权归档案件');
    }

    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: dto.caseId },
    });

    if (!caseData) {
      throw new NotFoundException('案件不存在');
    }

    if (caseData.status === CaseStatus.closed) {
      return {
        id: caseData.id,
        status: caseData.status,
        closedAt: caseData.closed_at,
        message: '案件已归档（幂等操作）',
      };
    }

    if (caseData.status !== CaseStatus.replied) {
      throw new BadRequestException('仅已回复的案件可以归档');
    }

    return this.prisma.$transaction(async (prisma) => {
      const updatedCase = await prisma.complaint_case.update({
        where: { id: dto.caseId },
        data: {
          status: CaseStatus.closed,
          closed_at: new Date(),
        },
      });

      if (dto.visitResult) {
        await prisma.case_feedback.create({
          data: {
            case_id: dto.caseId,
            content: `回访结果：${dto.visitResult}${dto.satisfaction ? `，满意度：${dto.satisfaction}` : ''}`,
            submitted_by: userId,
          },
        });
      }

      return {
        id: updatedCase.id,
        status: updatedCase.status,
        closedAt: updatedCase.closed_at,
      };
    });
  }

  async getCaseFeedbacks(caseId: string) {
    return this.prisma.case_feedback.findMany({
      where: { case_id: caseId },
      orderBy: { submitted_at: 'desc' },
    });
  }
}
