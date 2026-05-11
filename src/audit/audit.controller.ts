import { Controller, Get, Query, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole, AuditAction } from '@prisma/client';

@Controller('audit')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AuditController {
  constructor(private auditService: AuditService) {}

  @Get('logs')
  @Roles(UserRole.supervisor, UserRole.admin)
  async getAuditLogs(
    @Query('caseId') caseId?: string,
    @Query('userId') userId?: string,
    @Query('action') action?: AuditAction,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.auditService.getAuditLogs(
      caseId,
      userId,
      action,
      skip ? parseInt(skip.toString(), 10) : 0,
      take ? parseInt(take.toString(), 10) : 50,
    );
  }
}
