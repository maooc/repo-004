import { Controller, Get, Post, Query, UseGuards, Request } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('notifications')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  @Post('scan-overdue')
  @Roles(UserRole.intake_staff, UserRole.supervisor, UserRole.admin)
  async scanOverdueCases() {
    return this.notificationService.scanOverdueCases();
  }

  @Get('logs')
  @Roles(UserRole.supervisor, UserRole.admin)
  async getNotificationLogs(
    @Query('caseId') caseId?: string,
    @Query('isSent') isSent?: boolean,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    return this.notificationService.getNotificationLogs(
      caseId,
      isSent,
      skip ? parseInt(skip.toString(), 10) : 0,
      take ? parseInt(take.toString(), 10) : 50,
    );
  }
}
