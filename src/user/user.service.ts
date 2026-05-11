import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) {}

  async findAllHandlerUnits() {
    return this.prisma.user_account.findMany({
      where: {
        role: UserRole.handler_unit,
        is_active: true,
      },
      select: {
        id: true,
        username: true,
        display_name: true,
        unit_id: true,
      },
    });
  }

  async findById(id: string) {
    return this.prisma.user_account.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        role: true,
        display_name: true,
        unit_id: true,
        phone: true,
        email: true,
      },
    });
  }
}
