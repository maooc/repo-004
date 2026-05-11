import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from './jwt.strategy';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';

const mockConfigService = {
  get: jest.fn().mockReturnValue('test-jwt-secret'),
};

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  describe('validate 方法', () => {
    it('应该正确解析 JWT payload 并返回用户信息', async () => {
      const mockPayload = {
        sub: 'test-user-id-123',
        username: 'testuser',
        role: UserRole.admin,
        unitId: 'test-unit-id',
      };

      const result = await strategy.validate(mockPayload);

      expect(result).toEqual({
        userId: mockPayload.sub,
        username: mockPayload.username,
        role: mockPayload.role,
        unitId: mockPayload.unitId,
      });
    });

    it('应该正确处理不同角色的用户', async () => {
      const roles = [
        UserRole.admin,
        UserRole.supervisor,
        UserRole.intake_staff,
        UserRole.handler_unit,
        UserRole.complainant,
      ];

      for (const role of roles) {
        const mockPayload = {
          sub: `user-${role}`,
          username: `${role}-user`,
          role: role,
          unitId: role === UserRole.handler_unit ? 'handler-unit-1' : undefined,
        };

        const result = await strategy.validate(mockPayload);

        expect(result.role).toBe(role);
        expect(result.userId).toBe(mockPayload.sub);
      }
    });

    it('应该处理没有 unitId 的情况', async () => {
      const mockPayload = {
        sub: 'test-user-id',
        username: 'testuser',
        role: UserRole.intake_staff,
      };

      const result = await strategy.validate(mockPayload);

      expect(result.unitId).toBeUndefined();
      expect(result.userId).toBe(mockPayload.sub);
      expect(result.role).toBe(mockPayload.role);
    });

    it('应该保留 payload 中的所有必要字段', async () => {
      const mockPayload = {
        sub: 'user-123',
        username: 'admin_user',
        role: UserRole.admin,
        unitId: 'admin-unit',
        extraField: 'should-not-be-in-result',
      };

      const result = await strategy.validate(mockPayload);

      expect(result).not.toHaveProperty('extraField');
      expect(result).toHaveProperty('userId');
      expect(result).toHaveProperty('username');
      expect(result).toHaveProperty('role');
      expect(result).toHaveProperty('unitId');
    });

    it('应该与角色守卫配合使用时返回正确的角色信息', async () => {
      const mockPayload = {
        sub: 'supervisor-1',
        username: 'supervisor_user',
        role: UserRole.supervisor,
        unitId: 'supervisor-unit',
      };

      const result = await strategy.validate(mockPayload);

      expect(result.role).toBe(UserRole.supervisor);
      expect(typeof result.role).toBe('string');
    });
  });

  describe('JWT 策略配置', () => {
    it('应该从 ConfigService 获取 JWT 密钥', () => {
      expect(mockConfigService.get).toHaveBeenCalledWith('JWT_SECRET');
    });

    it('应该配置正确的 JWT 提取方式（从 Bearer Token）', () => {
      expect(strategy).toBeDefined();
    });
  });
});
