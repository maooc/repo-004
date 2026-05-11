import { Controller, Get, UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('users')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class UserController {
  constructor(private userService: UserService) {}

  @Get('handler-units')
  @Roles(UserRole.intake_staff, UserRole.supervisor, UserRole.admin)
  async getHandlerUnits() {
    return this.userService.findAllHandlerUnits();
  }
}
