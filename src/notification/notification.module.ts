import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { SmsProvider } from './sms.provider';

@Module({
  imports: [PrismaModule],
  providers: [NotificationService, SmsProvider],
  controllers: [NotificationController],
  exports: [NotificationService, SmsProvider],
})
export class NotificationModule {}
