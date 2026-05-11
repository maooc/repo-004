import { Test, TestingModule } from '@nestjs/testing';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { UserRole, NotificationType } from '@prisma/client';
import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { ROLES_KEY } from '../common/roles.decorator';

const mockNotificationService = {
  scanOverdueCases: jest.fn(),
  getNotificationLogs: jest.fn(),
};

const mockAuthGuard: CanActivate = { canActivate: jest.fn(() => true) };

describe('NotificationController - 角色隔离测试（直接验证 @Roles 装饰器）', () => {
  let controller: NotificationController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationController],
      providers: [
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
        RolesGuard,
        Reflector,
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue(mockAuthGuard)
      .compile();

    controller = module.get<NotificationController>(NotificationController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
    jest.clearAllMocks();
  });

  describe('直接验证 @Roles 装饰器的权限声明', () => {
    describe('scan-overdue 接口 - @Roles 声明验证', () => {
      it('应该验证 scan-overdue 接口的 @Roles 声明包含 intake_staff, supervisor, admin', () => {
        const roles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.scanOverdueCases,
        );

        expect(roles).toBeDefined();
        expect(roles).toContain(UserRole.intake_staff);
        expect(roles).toContain(UserRole.supervisor);
        expect(roles).toContain(UserRole.admin);
        expect(roles).not.toContain(UserRole.handler_unit);
        expect(roles).not.toContain(UserRole.complainant);
        expect(roles).toEqual([
          UserRole.intake_staff,
          UserRole.supervisor,
          UserRole.admin,
        ]);
      });
    });

    describe('logs 接口 - @Roles 声明验证', () => {
      it('应该验证 logs 接口的 @Roles 声明包含 supervisor, admin', () => {
        const roles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.getNotificationLogs,
        );

        expect(roles).toBeDefined();
        expect(roles).toContain(UserRole.supervisor);
        expect(roles).toContain(UserRole.admin);
        expect(roles).not.toContain(UserRole.intake_staff);
        expect(roles).not.toContain(UserRole.handler_unit);
        expect(roles).not.toContain(UserRole.complainant);
        expect(roles).toEqual([UserRole.supervisor, UserRole.admin]);
      });
    });

    describe('业务接口 vs 日志接口 - @Roles 声明对比', () => {
      it('scan-overdue 接口比 logs 接口多了 intake_staff 权限', () => {
        const scanOverdueRoles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.scanOverdueCases,
        );
        const logsRoles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.getNotificationLogs,
        );

        expect(scanOverdueRoles).toContain(UserRole.intake_staff);
        expect(logsRoles).not.toContain(UserRole.intake_staff);
      });

      it('scan-overdue 和 logs 接口都包含 supervisor 和 admin 权限', () => {
        const scanOverdueRoles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.scanOverdueCases,
        );
        const logsRoles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.getNotificationLogs,
        );

        expect(scanOverdueRoles).toContain(UserRole.supervisor);
        expect(scanOverdueRoles).toContain(UserRole.admin);
        expect(logsRoles).toContain(UserRole.supervisor);
        expect(logsRoles).toContain(UserRole.admin);
      });
    });
  });

  describe('使用真实 RolesGuard 验证各角色访问权限', () => {
    const createMockContext = (userRole?: UserRole): ExecutionContext => {
      return {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue({
            user: userRole ? { role: userRole } : undefined,
          }),
        }),
        getHandler: jest.fn(),
        getClass: jest.fn(),
      } as unknown as ExecutionContext;
    };

    describe('scan-overdue 接口 - 角色访问权限验证', () => {
      it('intake_staff 角色应该能访问 scan-overdue 接口', () => {
        const context = createMockContext(UserRole.intake_staff);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(true);
      });

      it('supervisor 角色应该能访问 scan-overdue 接口', () => {
        const context = createMockContext(UserRole.supervisor);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(true);
      });

      it('admin 角色应该能访问 scan-overdue 接口', () => {
        const context = createMockContext(UserRole.admin);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(true);
      });

      it('handler_unit 角色不应该能访问 scan-overdue 接口', () => {
        const context = createMockContext(UserRole.handler_unit);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(false);
      });

      it('complainant 角色不应该能访问 scan-overdue 接口', () => {
        const context = createMockContext(UserRole.complainant);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(false);
      });
    });

    describe('logs 接口 - 角色访问权限验证', () => {
      it('supervisor 角色应该能访问 logs 接口', () => {
        const context = createMockContext(UserRole.supervisor);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(true);
      });

      it('admin 角色应该能访问 logs 接口', () => {
        const context = createMockContext(UserRole.admin);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(true);
      });

      it('intake_staff 角色不应该能访问 logs 接口', () => {
        const context = createMockContext(UserRole.intake_staff);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(false);
      });

      it('handler_unit 角色不应该能访问 logs 接口', () => {
        const context = createMockContext(UserRole.handler_unit);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(false);
      });

      it('complainant 角色不应该能访问 logs 接口', () => {
        const context = createMockContext(UserRole.complainant);
        jest
          .spyOn(reflector, 'getAllAndOverride')
          .mockReturnValue([UserRole.supervisor, UserRole.admin]);

        const canAccess = rolesGuard.canActivate(context);

        expect(canAccess).toBe(false);
      });
    });
  });

  describe('控制器方法功能测试', () => {
    let service: jest.Mocked<NotificationService>;

    beforeEach(async () => {
      service = mockNotificationService as any;
    });

    it('scanOverdueCases 应该调用 notificationService.scanOverdueCases', async () => {
      const mockResult = {
        scannedCount: 2,
        notificationCount: 1,
        notifications: [],
      };
      service.scanOverdueCases.mockResolvedValue(mockResult as any);

      const result = await controller.scanOverdueCases();

      expect(result).toEqual(mockResult);
      expect(service.scanOverdueCases).toHaveBeenCalled();
    });

    it('getNotificationLogs 应该调用 notificationService.getNotificationLogs 并传递正确参数', async () => {
      const mockLogs = [
        {
          id: 'log-1',
          recipient: '13800138000',
          notification_type: NotificationType.sms,
          content: '测试短信内容',
          is_sent: true,
        },
      ];
      service.getNotificationLogs.mockResolvedValue(mockLogs as any);

      const caseId = 'test-case-id';
      const isSent = true;
      const skip = 10;
      const take = 20;

      const result = await controller.getNotificationLogs(caseId, isSent, skip, take);

      expect(result).toEqual(mockLogs);
      expect(service.getNotificationLogs).toHaveBeenCalledWith(
        caseId,
        isSent,
        10,
        20,
      );
    });

    it('getNotificationLogs 应该使用默认分页参数', async () => {
      service.getNotificationLogs.mockResolvedValue([] as any);

      await controller.getNotificationLogs();

      expect(service.getNotificationLogs).toHaveBeenCalledWith(
        undefined,
        undefined,
        0,
        50,
      );
    });
  });

  describe('各角色访问权限总结', () => {
    const testCases = [
      {
        role: UserRole.admin,
        canAccessScanOverdue: true,
        canAccessLogs: true,
        description: 'admin 可以访问所有接口',
      },
      {
        role: UserRole.supervisor,
        canAccessScanOverdue: true,
        canAccessLogs: true,
        description: 'supervisor 可以访问所有接口',
      },
      {
        role: UserRole.intake_staff,
        canAccessScanOverdue: true,
        canAccessLogs: false,
        description: 'intake_staff 只能访问业务接口，不能访问日志接口',
      },
      {
        role: UserRole.handler_unit,
        canAccessScanOverdue: false,
        canAccessLogs: false,
        description: 'handler_unit 不能访问任何接口',
      },
      {
        role: UserRole.complainant,
        canAccessScanOverdue: false,
        canAccessLogs: false,
        description: 'complainant 不能访问任何接口',
      },
    ];

    testCases.forEach(
      ({ role, canAccessScanOverdue, canAccessLogs, description }) => {
        it(`${description}`, () => {
          const scanOverdueRoles: UserRole[] = [
            UserRole.intake_staff,
            UserRole.supervisor,
            UserRole.admin,
          ];
          const logsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];

          expect(scanOverdueRoles.includes(role)).toBe(canAccessScanOverdue);
          expect(logsRoles.includes(role)).toBe(canAccessLogs);
        });
      },
    );
  });
});
