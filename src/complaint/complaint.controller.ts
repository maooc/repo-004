import { Controller, Post, Body, Get, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ComplaintService } from './complaint.service';
import { SubmitComplaintDto } from './dto/submit-complaint.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('complaints')
export class ComplaintController {
  constructor(private complaintService: ComplaintService) {}

  @Post('submit')
  async submitComplaint(@Body() dto: SubmitComplaintDto) {
    return this.complaintService.submitComplaint(dto);
  }

  @Get('progress')
  async getProgress(@Query('queryCode') queryCode: string) {
    return this.complaintService.getProgressByQueryCode(queryCode);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get()
  @Roles(UserRole.intake_staff, UserRole.supervisor, UserRole.admin)
  async getCaseList(@Request() req) {
    return this.complaintService.getIntakeStaffCases(req.user.userId, req.user.role);
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Get(':id')
  async getCaseDetail(@Param('id') id: string, @Request() req) {
    return this.complaintService.getCaseDetail(
      id,
      req.user.userId,
      req.user.role,
      req.user.unitId,
    );
  }
}
