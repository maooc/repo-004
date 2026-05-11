import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard } from './roles.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from './roles.decorator';

const createMockExecutionContext = (userRole?: UserRole): ExecutionContext => {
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

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  describe('角色权限检查', () => {
    it('当没有设置角色要求时，应该允许访问（返回 true）', () => {
      const context = createMockExecutionContext(UserRole.handler_unit);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
    });

    it('当设置了空角色数组时，应该拒绝访问（返回 false）', () => {
      const context = createMockExecutionContext(UserRole.admin);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('当用户角色匹配要求的角色时，应该允许访问', () => {
      const context = createMockExecutionContext(UserRole.admin);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('当用户角色不匹配任何要求的角色时，应该拒绝访问', () => {
      const context = createMockExecutionContext(UserRole.handler_unit);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('当用户角色是其中一个要求的角色时，应该允许访问', () => {
      const context = createMockExecutionContext(UserRole.intake_staff);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('各角色访问日志接口的权限测试（模拟 supervisor/admin 权限）', () => {
    it('supervisor 角色应该能访问需要 supervisor/admin 权限的接口', () => {
      const context = createMockExecutionContext(UserRole.supervisor);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('admin 角色应该能访问需要 supervisor/admin 权限的接口', () => {
      const context = createMockExecutionContext(UserRole.admin);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('handler_unit 角色不应该能访问需要 supervisor/admin 权限的接口', () => {
      const context = createMockExecutionContext(UserRole.handler_unit);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('intake_staff 角色不应该能访问需要 supervisor/admin 权限的接口', () => {
      const context = createMockExecutionContext(UserRole.intake_staff);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('complainant 角色不应该能访问需要 supervisor/admin 权限的接口', () => {
      const context = createMockExecutionContext(UserRole.complainant);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });
  });

  describe('各角色访问业务接口的权限测试（模拟 intake_staff/supervisor/admin 权限）', () => {
    it('intake_staff 角色应该能访问需要 intake_staff/supervisor/admin 权限的业务接口', () => {
      const context = createMockExecutionContext(UserRole.intake_staff);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('supervisor 角色应该能访问需要 intake_staff/supervisor/admin 权限的业务接口', () => {
      const context = createMockExecutionContext(UserRole.supervisor);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('admin 角色应该能访问需要 intake_staff/supervisor/admin 权限的业务接口', () => {
      const context = createMockExecutionContext(UserRole.admin);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('handler_unit 角色不应该能访问需要 intake_staff/supervisor/admin 权限的业务接口', () => {
      const context = createMockExecutionContext(UserRole.handler_unit);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.intake_staff, UserRole.supervisor, UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });
  });

  describe('handler_unit 专属接口权限测试', () => {
    it('handler_unit 角色应该能访问 handler_unit 专属接口', () => {
      const context = createMockExecutionContext(UserRole.handler_unit);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.handler_unit]);

      const result = guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('supervisor 角色不应该能访问 handler_unit 专属接口', () => {
      const context = createMockExecutionContext(UserRole.supervisor);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.handler_unit]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('admin 角色不应该能访问 handler_unit 专属接口', () => {
      const context = createMockExecutionContext(UserRole.admin);
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.handler_unit]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });
  });

  describe('请求中没有用户信息的情况', () => {
    it('当请求中没有用户信息时，应该拒绝访问', () => {
      const context = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue({}),
        }),
        getHandler: jest.fn(),
        getClass: jest.fn(),
      } as unknown as ExecutionContext;
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });

    it('当请求中没有用户角色时，应该拒绝访问', () => {
      const context = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue({
            user: { userId: 'test-id' },
          }),
        }),
        getHandler: jest.fn(),
        getClass: jest.fn(),
      } as unknown as ExecutionContext;
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.admin]);

      const result = guard.canActivate(context);

      expect(result).toBe(false);
    });
  });
});
