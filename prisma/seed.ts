import { PrismaClient, UserRole, CaseStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = '123456';

async function main() {
  console.log('开始 seeding 数据...');

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  const admin = await prisma.user_account.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password_hash: hashedPassword,
      role: UserRole.admin,
      display_name: '系统管理员',
      phone: '13800138000',
      email: 'admin@example.com',
      unit_id: 'ADMIN_001',
    },
  });
  console.log('创建/更新管理员账号:', admin.username);

  const supervisor = await prisma.user_account.upsert({
    where: { username: 'supervisor' },
    update: {},
    create: {
      username: 'supervisor',
      password_hash: hashedPassword,
      role: UserRole.supervisor,
      display_name: '督导员',
      phone: '13800138001',
      email: 'supervisor@example.com',
      unit_id: 'SUP_001',
    },
  });
  console.log('创建/更新督导员账号:', supervisor.username);

  const intakeStaff = await prisma.user_account.upsert({
    where: { username: 'intake' },
    update: {},
    create: {
      username: 'intake',
      password_hash: hashedPassword,
      role: UserRole.intake_staff,
      display_name: '受理员张三',
      phone: '13800138002',
      email: 'intake@example.com',
      unit_id: 'INTAKE_001',
    },
  });
  console.log('创建/更新受理员账号:', intakeStaff.username);

  const cityMgmtUnit = await prisma.user_account.upsert({
    where: { username: 'city_mgmt' },
    update: {},
    create: {
      username: 'city_mgmt',
      password_hash: hashedPassword,
      role: UserRole.handler_unit,
      display_name: '城管承办单位',
      phone: '13800138010',
      email: 'city_mgmt@example.com',
      unit_id: 'CITY_MGMT_001',
    },
  });
  console.log('创建/更新城管承办单位账号:', cityMgmtUnit.username);

  const envUnit = await prisma.user_account.upsert({
    where: { username: 'env' },
    update: {},
    create: {
      username: 'env',
      password_hash: hashedPassword,
      role: UserRole.handler_unit,
      display_name: '环保承办单位',
      phone: '13800138011',
      email: 'env@example.com',
      unit_id: 'ENV_001',
    },
  });
  console.log('创建/更新环保承办单位账号:', envUnit.username);

  const sampleCase1 = await prisma.complaint_case.upsert({
    where: { query_code: 'TS2024010001' },
    update: {},
    create: {
      query_code: 'TS2024010001',
      title: '小区周边噪音扰民',
      content: '市民反映，XX小区周边工地夜间施工噪音严重，影响居民休息。施工时间通常持续到凌晨2点，家中老人和孩子无法正常入睡。已多次与施工方沟通无果。',
      complainant_name: '李市民',
      complainant_phone: '13912345678',
      category: '噪音污染',
      priority: 'high',
      status: CaseStatus.submitted,
      submitted_at: new Date('2024-01-15T09:30:00Z'),
    },
  });
  console.log('创建/更新示例案件1:', sampleCase1.query_code);

  const sampleCase2 = await prisma.complaint_case.upsert({
    where: { query_code: 'TS2024010002' },
    update: {},
    create: {
      query_code: 'TS2024010002',
      title: '河道水体发黑发臭',
      content: 'XX街道北侧河道水体发黑发臭，水面有大量漂浮物。该情况已持续半个月，周边居民不敢开窗。怀疑是周边企业偷排污水所致。',
      complainant_name: '王女士',
      complainant_phone: '13987654321',
      category: '水污染',
      priority: 'high',
      status: CaseStatus.assigned,
      submitted_at: new Date('2024-01-14T14:20:00Z'),
      accepted_at: new Date('2024-01-14T14:30:00Z'),
      assigned_at: new Date('2024-01-14T15:00:00Z'),
    },
  });
  console.log('创建/更新示例案件2:', sampleCase2.query_code);

  if (sampleCase2.status === CaseStatus.assigned) {
    await prisma.case_assignment.upsert({
      where: {
        case_id_handler_unit_id_is_active: {
          case_id: sampleCase2.id,
          handler_unit_id: envUnit.unit_id,
          is_active: true,
        },
      },
      update: {},
      create: {
        case_id: sampleCase2.id,
        handler_unit_id: envUnit.unit_id,
        assigned_by: intakeStaff.id,
        assigned_at: new Date('2024-01-14T15:00:00Z'),
        received_at: new Date('2024-01-14T15:30:00Z'),
        is_active: true,
      },
    });
    console.log('创建/更新案件2的派单记录');
  }

  console.log('\n==============================');
  console.log('Seeding 完成！');
  console.log('==============================\n');
  console.log('测试账号列表（密码均为: 123456）：');
  console.log('  - 管理员: admin');
  console.log('  - 督导员: supervisor');
  console.log('  - 受理员: intake');
  console.log('  - 城管承办单位: city_mgmt');
  console.log('  - 环保承办单位: env');
  console.log('\n示例案件：');
  console.log('  - TS2024010001: 小区周边噪音扰民 (状态: submitted)');
  console.log('  - TS2024010002: 河道水体发黑发臭 (状态: assigned)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
