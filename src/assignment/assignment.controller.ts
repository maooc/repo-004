import { Controller, Post, Body, UseGuards, Request, Get } from '@nestjs/common';
import { AssignmentService } from './assignment.service';
import { AssignCaseDto } from './dto/assign-case.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('assignments')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AssignmentController {
  constructor(private assignmentService: AssignmentService) {}

  @Post('assign')
  @Roles(UserRole.intake_staff, UserRole.supervisor, UserRole.admin)
  async assignCase(@Body() dto: AssignCaseDto, @Request() req) {
    return this.assignmentService.assignCase(dto, req.user.userId);
  }

  @Post('receive')
  @Roles(UserRole.handler_unit)
  async receiveCase(@Body('caseId') caseId: string, @Request() req) {
    return this.assignmentService.receiveCase(
      caseId,
      req.user.userId,
      req.user.unitId,
    );
  }

  @Get('my')
  @Roles(UserRole.handler_unit)
  async getMyAssignments(@Request() req) {
    return this.assignmentService.getMyAssignments(req.user.unitId);
  }
}
