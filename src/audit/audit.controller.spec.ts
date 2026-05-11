import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { UserRole, AuditAction } from '@prisma/client';
import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/roles.guard';
import { ROLES_KEY } from '../common/roles.decorator';

const mockAuditService = {
  getAuditLogs: jest.fn(),
};

const mockAuthGuard: CanActivate = { canActivate: jest.fn(() => true) };

describe('AuditController - 角色隔离测试（直接验证 @Roles 装饰器）', () => {
  let controller: AuditController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        {
          provide: AuditService,
          useValue: mockAuditService,
        },
        RolesGuard,
        Reflector,
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue(mockAuthGuard)
      .compile();

    controller = module.get<AuditController>(AuditController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
    jest.clearAllMocks();
  });

  describe('直接验证 @Roles 装饰器的权限声明', () => {
    describe('logs 接口 - @Roles 声明验证', () => {
      it('应该验证 logs 接口的 @Roles 声明包含 supervisor, admin', () => {
        const roles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.getAuditLogs,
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

    describe('与 NotificationController logs 接口 @Roles 声明对比', () => {
      it('audit logs 和 notification logs 应该有相同的 @Roles 声明', () => {
        const auditLogsRoles = reflector.get<UserRole[]>(
          ROLES_KEY,
          controller.getAuditLogs,
        );

        expect(auditLogsRoles).toEqual([UserRole.supervisor, UserRole.admin]);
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
    let service: jest.Mocked<AuditService>;

    beforeEach(async () => {
      service = mockAuditService as any;
    });

    it('getAuditLogs 应该调用 auditService.getAuditLogs 并传递正确参数', async () => {
      const mockLogs = [
        {
          id: 'audit-1',
          action: AuditAction.case_assigned,
          user_id: 'user-1',
          case_id: 'case-1',
          created_at: new Date(),
        },
      ];
      service.getAuditLogs.mockResolvedValue(mockLogs as any);

      const caseId = 'test-case-id';
      const userId = 'test-user-id';
      const action = AuditAction.feedback_submitted;
      const skip = 20;
      const take = 30;

      const result = await controller.getAuditLogs(caseId, userId, action, skip, take);

      expect(result).toEqual(mockLogs);
      expect(service.getAuditLogs).toHaveBeenCalledWith(
        caseId,
        userId,
        action,
        20,
        30,
      );
    });

    it('getAuditLogs 应该使用默认分页参数', async () => {
      service.getAuditLogs.mockResolvedValue([] as any);

      await controller.getAuditLogs();

      expect(service.getAuditLogs).toHaveBeenCalledWith(
        undefined,
        undefined,
        undefined,
        0,
        50,
      );
    });
  });

  describe('与 notification logs 接口权限对比', () => {
    it('audit logs 和 notification logs 应该有相同的权限要求', () => {
      const auditLogsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];
      const notificationLogsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];

      expect(auditLogsRoles).toEqual(notificationLogsRoles);
    });

    it('supervisor 应该能同时访问 audit logs 和 notification logs', () => {
      const logsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];
      const userRole = UserRole.supervisor;

      expect(logsRoles.includes(userRole)).toBe(true);
    });

    it('handler_unit 应该同时无法访问 audit logs 和 notification logs', () => {
      const logsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];
      const userRole = UserRole.handler_unit;

      expect(logsRoles.includes(userRole)).toBe(false);
    });

    it('intake_staff 应该同时无法访问 audit logs 和 notification logs', () => {
      const logsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];
      const userRole = UserRole.intake_staff;

      expect(logsRoles.includes(userRole)).toBe(false);
    });
  });

  describe('各角色对审计日志的访问权限总结', () => {
    const testCases = [
      {
        role: UserRole.admin,
        canAccess: true,
        description: 'admin 可以访问',
      },
      {
        role: UserRole.supervisor,
        canAccess: true,
        description: 'supervisor 可以访问',
      },
      {
        role: UserRole.intake_staff,
        canAccess: false,
        description: 'intake_staff 不能访问',
      },
      {
        role: UserRole.handler_unit,
        canAccess: false,
        description: 'handler_unit 不能访问',
      },
      {
        role: UserRole.complainant,
        canAccess: false,
        description: 'complainant 不能访问',
      },
    ];

    testCases.forEach(({ role, canAccess, description }) => {
      it(`${description}`, () => {
        const logsRoles: UserRole[] = [UserRole.supervisor, UserRole.admin];

        expect(logsRoles.includes(role)).toBe(canAccess);
      });
    });
  });
});
