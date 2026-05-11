import { Test, TestingModule } from '@nestjs/testing';
import { FeedbackService } from './feedback.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CaseStatus, UserRole } from '@prisma/client';

describe('FeedbackService', () => {
  let service: FeedbackService;
  let prisma: any;

  beforeEach(async () => {
    const mockPrismaService = {
      complaint_case: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      case_assignment: {
        findFirst: jest.fn(),
      },
      case_feedback: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeedbackService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<FeedbackService>(FeedbackService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
  });

  describe('closeCase - 归档回访测试', () => {
    const mockUserId = 'test-user-id';
    const mockCaseId = 'test-case-id';

    describe('角色权限检查', () => {
      it('应该拒绝 handler_unit 角色归档案件', async () => {
        const dto = { caseId: mockCaseId };

        await expect(
          service.closeCase(dto, mockUserId, UserRole.handler_unit),
        ).rejects.toThrow(ForbiddenException);
      });

      it('应该允许 intake_staff 角色归档案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockCase);
        prisma.$transaction = jest.fn().mockResolvedValue({
          id: mockCaseId,
          status: CaseStatus.closed,
          closedAt: new Date(),
        });

        await expect(
          service.closeCase(dto, mockUserId, UserRole.intake_staff),
        ).resolves.toBeDefined();
      });

      it('应该允许 supervisor 角色归档案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockCase);
        prisma.$transaction = jest.fn().mockResolvedValue({
          id: mockCaseId,
          status: CaseStatus.closed,
          closedAt: new Date(),
        });

        await expect(
          service.closeCase(dto, mockUserId, UserRole.supervisor),
        ).resolves.toBeDefined();
      });

      it('应该允许 admin 角色归档案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockCase);
        prisma.$transaction = jest.fn().mockResolvedValue({
          id: mockCaseId,
          status: CaseStatus.closed,
          closedAt: new Date(),
        });

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).resolves.toBeDefined();
      });
    });

    describe('案件不存在的情况', () => {
      it('应该在案件不存在时抛出 NotFoundException', async () => {
        const dto = { caseId: 'non-existent-case-id' };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(null);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(NotFoundException);
      });
    });

    describe('重复归档的幂等返回', () => {
      it('应该对已归档案件返回幂等结果，不抛出异常', async () => {
        const dto = { caseId: mockCaseId };
        const closedAt = new Date('2026-05-01');
        const mockClosedCase = {
          id: mockCaseId,
          status: CaseStatus.closed,
          closed_at: closedAt,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockClosedCase);

        const result = await service.closeCase(
          dto,
          mockUserId,
          UserRole.admin,
        );

        expect(result).toEqual({
          id: mockCaseId,
          status: CaseStatus.closed,
          closedAt: closedAt,
          message: '案件已归档（幂等操作）',
        });
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });

      it('多次调用归档已归档案件应该返回相同结果', async () => {
        const dto = { caseId: mockCaseId };
        const closedAt = new Date('2026-05-01');
        const mockClosedCase = {
          id: mockCaseId,
          status: CaseStatus.closed,
          closed_at: closedAt,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockClosedCase);

        const result1 = await service.closeCase(
          dto,
          mockUserId,
          UserRole.admin,
        );
        const result2 = await service.closeCase(
          dto,
          mockUserId,
          UserRole.admin,
        );

        expect(result1).toEqual(result2);
        expect(prisma.$transaction).not.toHaveBeenCalled();
      });
    });

    describe('已回复案件可归档', () => {
      it('应该成功归档已回复(replied)状态的案件', async () => {
        const dto = {
          caseId: mockCaseId,
          visitResult: '回访完成，投诉人满意',
          satisfaction: '满意',
        };
        const mockRepliedCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };
        const mockUpdatedCase = {
          id: mockCaseId,
          status: CaseStatus.closed,
          closed_at: new Date(),
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockRepliedCase);
        prisma.$transaction = jest.fn().mockImplementation(async (fn: any) => {
          return fn({
            complaint_case: {
              update: jest.fn().mockResolvedValue(mockUpdatedCase),
            },
            case_feedback: {
              create: jest.fn().mockResolvedValue({}),
            },
          });
        });

        const result = await service.closeCase(
          dto,
          mockUserId,
          UserRole.admin,
        );

        expect(result).toBeDefined();
        expect(prisma.$transaction).toHaveBeenCalled();
      });

      it('归档时应该记录回访结果到反馈表', async () => {
        const dto = {
          caseId: mockCaseId,
          visitResult: '问题已解决',
          satisfaction: '非常满意',
        };
        const mockRepliedCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };
        const mockUpdatedCase = {
          id: mockCaseId,
          status: CaseStatus.closed,
          closed_at: new Date(),
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockRepliedCase);

        const mockCreateFeedback = jest.fn().mockResolvedValue({});
        const mockUpdateCase = jest.fn().mockResolvedValue(mockUpdatedCase);

        prisma.$transaction = jest.fn().mockImplementation(async (fn: any) => {
          return fn({
            complaint_case: {
              update: mockUpdateCase,
            },
            case_feedback: {
              create: mockCreateFeedback,
            },
          });
        });

        await service.closeCase(dto, mockUserId, UserRole.admin);

        expect(mockCreateFeedback).toHaveBeenCalledWith({
          data: {
            case_id: mockCaseId,
            content: `回访结果：${dto.visitResult}，满意度：${dto.satisfaction}`,
            submitted_by: mockUserId,
          },
        });
      });

      it('归档时没有回访结果不创建反馈记录', async () => {
        const dto = { caseId: mockCaseId };
        const mockRepliedCase = {
          id: mockCaseId,
          status: CaseStatus.replied,
          closed_at: null,
        };
        const mockUpdatedCase = {
          id: mockCaseId,
          status: CaseStatus.closed,
          closed_at: new Date(),
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockRepliedCase);

        const mockCreateFeedback = jest.fn().mockResolvedValue({});
        const mockUpdateCase = jest.fn().mockResolvedValue(mockUpdatedCase);

        prisma.$transaction = jest.fn().mockImplementation(async (fn: any) => {
          return fn({
            complaint_case: {
              update: mockUpdateCase,
            },
            case_feedback: {
              create: mockCreateFeedback,
            },
          });
        });

        await service.closeCase(dto, mockUserId, UserRole.admin);

        expect(mockCreateFeedback).not.toHaveBeenCalled();
      });
    });

    describe('未回复案件归档失败', () => {
      it('应该拒绝归档 submitted 状态的案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockSubmittedCase = {
          id: mockCaseId,
          status: CaseStatus.submitted,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockSubmittedCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(BadRequestException);
      });

      it('应该拒绝归档 accepted 状态的案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockAcceptedCase = {
          id: mockCaseId,
          status: CaseStatus.accepted,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockAcceptedCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(BadRequestException);
      });

      it('应该拒绝归档 assigned 状态的案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockAssignedCase = {
          id: mockCaseId,
          status: CaseStatus.assigned,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockAssignedCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(BadRequestException);
      });

      it('应该拒绝归档 processing 状态的案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockProcessingCase = {
          id: mockCaseId,
          status: CaseStatus.processing,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockProcessingCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(BadRequestException);
      });

      it('应该拒绝归档 returned 状态的案件', async () => {
        const dto = { caseId: mockCaseId };
        const mockReturnedCase = {
          id: mockCaseId,
          status: CaseStatus.returned,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockReturnedCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow(BadRequestException);
      });

      it('应该在拒绝非replied状态时提示"仅已回复的案件可以归档"', async () => {
        const dto = { caseId: mockCaseId };
        const mockSubmittedCase = {
          id: mockCaseId,
          status: CaseStatus.submitted,
          closed_at: null,
        };

        prisma.complaint_case.findUnique = jest.fn().mockResolvedValue(mockSubmittedCase);

        await expect(
          service.closeCase(dto, mockUserId, UserRole.admin),
        ).rejects.toThrow('仅已回复的案件可以归档');
      });
    });
  });

  describe('getCaseFeedbacks', () => {
    it('应该获取案件的所有反馈列表', async () => {
      const mockCaseId = 'test-case-id';
      const mockFeedbacks = [
        { id: 'feedback-1', content: '反馈内容1', case_id: mockCaseId },
        { id: 'feedback-2', content: '反馈内容2', case_id: mockCaseId },
      ];

      prisma.case_feedback.findMany = jest.fn().mockResolvedValue(mockFeedbacks);

      const result = await service.getCaseFeedbacks(mockCaseId);

      expect(result).toEqual(mockFeedbacks);
      expect(prisma.case_feedback.findMany).toHaveBeenCalledWith({
        where: { case_id: mockCaseId },
        orderBy: { submitted_at: 'desc' },
      });
    });
  });
});
