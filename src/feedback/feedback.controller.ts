import { Controller, Post, Body, UseGuards, Request, Get, Param } from '@nestjs/common';
import { FeedbackService } from './feedback.service';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ReturnCaseDto } from './dto/return-case.dto';
import { CloseCaseDto } from './dto/close-case.dto';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('feedbacks')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class FeedbackController {
  constructor(private feedbackService: FeedbackService) {}

  @Post('submit')
  @Roles(UserRole.handler_unit)
  async submitFeedback(@Body() dto: SubmitFeedbackDto, @Request() req) {
    return this.feedbackService.submitFeedback(
      dto,
      req.user.userId,
      req.user.unitId,
    );
  }

  @Post('return')
  @Roles(UserRole.handler_unit)
  async returnCase(@Body() dto: ReturnCaseDto, @Request() req) {
    return this.feedbackService.returnCase(
      dto,
      req.user.userId,
      req.user.unitId,
    );
  }

  @Post('close')
  @Roles(UserRole.intake_staff, UserRole.supervisor, UserRole.admin)
  async closeCase(@Body() dto: CloseCaseDto, @Request() req) {
    return this.feedbackService.closeCase(
      dto,
      req.user.userId,
      req.user.role,
    );
  }

  @Get('case/:caseId')
  @Roles(UserRole.intake_staff, UserRole.handler_unit, UserRole.supervisor, UserRole.admin)
  async getCaseFeedbacks(@Param('caseId') caseId: string) {
    return this.feedbackService.getCaseFeedbacks(caseId);
  }
}
