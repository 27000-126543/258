import { Router } from 'express';
import { startOfMonth, endOfMonth, subMonths, format } from 'date-fns';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);
router.use(requireRoles('ADMIN'));

router.get('/stats/overview', async (req: AuthRequest, res) => {
  const now = new Date();
  const thisMonthStart = startOfMonth(now);

  const [
    totalUsers,
    totalPets,
    totalTransactions,
    pendingTransactions,
    totalOrders,
    totalConsultations,
    difficultCases,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.pet.count(),
    prisma.transaction.count({ where: { createdAt: { gte: thisMonthStart } } }),
    prisma.transaction.count({ where: { status: 'ADMIN_APPROVAL_REQUIRED' } }),
    prisma.serviceOrder.count({ where: { createdAt: { gte: thisMonthStart } } }),
    prisma.consultation.count({ where: { createdAt: { gte: thisMonthStart } } }),
    prisma.consultation.count({ where: { isDifficultCase: true, createdAt: { gte: thisMonthStart } } }),
  ]);

  res.json({
    totalUsers,
    totalPets,
    totalTransactions,
    pendingTransactions,
    totalOrders,
    totalConsultations,
    difficultCases,
  });
});

router.get('/stats/breeding-by-breed', async (req: AuthRequest, res) => {
  const pets = await prisma.pet.groupBy({
    by: ['breed', 'species'],
    _count: { id: true },
  });

  const result = pets.map((p) => ({
    breed: p.breed,
    species: p.species,
    count: p._count.id,
  }));

  res.json(result);
});

router.get('/stats/transactions-trend', async (req: AuthRequest, res) => {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const month = subMonths(new Date(), i);
    months.push({
      start: startOfMonth(month),
      end: endOfMonth(month),
      label: format(month, 'yyyy-MM'),
    });
  }

  const result = await Promise.all(
    months.map(async (m) => {
      const [count, total] = await Promise.all([
        prisma.transaction.count({
          where: { createdAt: { gte: m.start, lte: m.end } },
        }),
        prisma.transaction.aggregate({
          where: { createdAt: { gte: m.start, lte: m.end } },
          _sum: { price: true },
        }),
      ]);
      return {
        month: m.label,
        count,
        totalAmount: total._sum.price || 0,
      };
    })
  );

  res.json(result);
});

router.get('/stats/mortality', async (req: AuthRequest, res) => {
  const healthRecords = await prisma.healthRecord.findMany({
    where: { recordType: 'DEATH' },
    include: { pet: { select: { breed: true, species: true } } },
  });

  const breedMortality: Record<string, number> = {};
  healthRecords.forEach((r) => {
    const breed = r.pet.breed;
    breedMortality[breed] = (breedMortality[breed] || 0) + 1;
  });

  const result = Object.entries(breedMortality).map(([breed, count]) => ({
    breed,
    count,
  }));

  res.json(result);
});

router.get('/stats/regional', async (req: AuthRequest, res) => {
  const users = await prisma.user.groupBy({
    by: ['region'],
    _count: { id: true },
  });

  const result = await Promise.all(
    users.map(async (u) => {
      if (!u.region) return null;
      const orders = await prisma.serviceOrder.count({
        where: { customer: { region: u.region } },
      });
      return {
        region: u.region,
        userCount: u._count.id,
        orderCount: orders,
      };
    })
  );

  res.json(result.filter(Boolean));
});

router.get('/reports/monthly', async (req: AuthRequest, res) => {
  const reports = await prisma.monthlyReport.findMany({
    orderBy: { generatedAt: 'desc' },
    take: 12,
  });
  res.json(reports);
});

router.post('/reports/generate', async (req: AuthRequest, res) => {
  const now = new Date();
  const lastMonth = subMonths(now, 1);
  const monthLabel = format(lastMonth, 'yyyy-MM');

  const regions = ['华北', '华东', '华南', '华中', '西南', '西北', '东北'];

  const reports = await Promise.all(
    regions.map(async (region) => {
      const regionUsers = await prisma.user.findMany({
        where: { region },
        select: { id: true },
      });
      const userIds = regionUsers.map((u) => u.id);

      const [totalOrders, totalRevenue] = await Promise.all([
        prisma.serviceOrder.count({
          where: {
            customerId: { in: userIds },
            createdAt: { gte: startOfMonth(lastMonth), lte: endOfMonth(lastMonth) },
          },
        }),
        prisma.serviceOrder.aggregate({
          where: {
            customerId: { in: userIds },
            createdAt: { gte: startOfMonth(lastMonth), lte: endOfMonth(lastMonth) },
            status: 'COMPLETED',
          },
          _sum: { price: true },
        }),
      ]);

      return prisma.monthlyReport.create({
        data: {
          month: monthLabel,
          region,
          totalOrders,
          medicalDisputeRate: 0.02,
          platformRevenue: (totalRevenue._sum.price || 0) * 0.1,
          breedingCounts: {},
          transactionCounts: {},
          mortalityData: {},
        },
      });
    })
  );

  res.json(reports);
});

router.get('/transactions/pending', async (req: AuthRequest, res) => {
  const pending = await prisma.transaction.findMany({
    where: { status: 'ADMIN_APPROVAL_REQUIRED' },
    include: {
      listing: { include: { pet: true } },
      buyer: { select: { id: true, name: true, email: true, creditScore: true } },
      seller: { select: { id: true, name: true, email: true, creditScore: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json(pending);
});

router.get('/users', async (req: AuthRequest, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      creditScore: true,
      createdAt: true,
      _count: {
        select: { ownedPets: true, listings: true, consultationsAsOwner: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json(users);
});

export default router;
