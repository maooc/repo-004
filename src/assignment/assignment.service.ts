import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssignCaseDto } from './dto/assign-case.dto';
import { CaseStatus, UserRole } from '@prisma/client';

@Injectable()
export class AssignmentService {
  constructor(private prisma: PrismaService) {}

  async assignCase(dto: AssignCaseDto, assignedBy: string) {
    const caseData = await this.prisma.complaint_case.findUnique({
      where: { id: dto.caseId },
    });

    if (!caseData) {
      throw new NotFoundException('案件不存在');
    }

    if (caseData.status === CaseStatus.closed) {
      throw new BadRequestException('案件已归档，无法派单');
    }

    const handlerUnit = await this.prisma.user_account.findUnique({
      where: { unit_id: dto.handlerUnitId },
    });

    if (!handlerUnit || handlerUnit.role !== UserRole.handler_unit) {
      throw new BadRequestException('无效的承办单位');
    }

    return this.prisma.$transaction(async (prisma) => {
      await prisma.case_assignment.updateMany({
        where: { case_id: dto.caseId, is_active: true },
        data: { is_active: false },
      });

      const assignment = await prisma.case_assignment.create({
        data: {
          case_id: dto.caseId,
          handler_unit_id: dto.handlerUnitId,
          assigned_by: assignedBy,
        },
      });

      await prisma.complaint_case.update({
        where: { id: dto.caseId },
        data: {
          status: CaseStatus.assigned,
          assigned_at: new Date(),
          category: dto.category || caseData.category,
        },
      });

      return assignment;
    });
  }

  async receiveCase(caseId: string, userId: string, unitId: string) {
    const assignment = await this.prisma.case_assignment.findFirst({
      where: {
        case_id: caseId,
        handler_unit_id: unitId,
        is_active: true,
      },
      include: { case: true },
    });

    if (!assignment) {
      throw new ForbiddenException('无权接收该案件');
    }

    if (assignment.case.status === CaseStatus.closed) {
      throw new BadRequestException('案件已归档');
    }

    await this.prisma.case_assignment.update({
      where: { id: assignment.id },
      data: { received_at: new Date() },
    });

    return this.prisma.complaint_case.update({
      where: { id: caseId },
      data: { status: CaseStatus.processing },
    });
  }

  async getMyAssignments(unitId: string) {
    return this.prisma.case_assignment.findMany({
      where: {
        handler_unit_id: unitId,
        is_active: true,
      },
      include: {
        case: true,
      },
      orderBy: { assigned_at: 'desc' },
    });
  }

  async checkHandlerUnitAccess(caseId: string, unitId: string): Promise<boolean> {
    const assignment = await this.prisma.case_assignment.findFirst({
      where: {
        case_id: caseId,
        handler_unit_id: unitId,
        is_active: true,
      },
    });
    return !!assignment;
  }
}
