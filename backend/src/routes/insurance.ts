import { Router } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { sendNotification } from '../utils/notification';

const router = Router();

const createReimbursementSchema = z.object({
  petId: z.number(),
  policyId: z.number(),
  invoiceAmount: z.number().positive(),
  invoiceUrl: z.string().optional(),
  medicalRecordUrl: z.string().optional(),
});

router.use(authMiddleware);

router.get('/policies', async (req: AuthRequest, res) => {
  const policies = await prisma.insurancePolicy.findMany({
    where: { userId: req.user!.id },
    include: { pet: { select: { id: true, name: true, breed: true } } },
  });
  res.json(policies);
});

router.get('/reimbursements', async (req: AuthRequest, res) => {
  const reimbursements = await prisma.reimbursement.findMany({
    where: { userId: req.user!.id },
    include: {
      pet: { select: { id: true, name: true } },
      policy: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(reimbursements);
});

router.post('/reimbursements', requireRoles('OWNER'), async (req: AuthRequest, res) => {
  try {
    const data = createReimbursementSchema.parse(req.body);
    const userId = req.user!.id;

    const policy = await prisma.insurancePolicy.findUnique({
      where: { id: data.policyId },
    });

    if (!policy || policy.userId !== userId) {
      return res.status(403).json({ error: '保单不存在或无权操作' });
    }
    if (!policy.isActive) {
      return res.status(400).json({ error: '保单已失效' });
    }

    const payoutPercent = policy.coveragePercent / 100;
    const calculatedPayout = Math.min(
      data.invoiceAmount * payoutPercent,
      policy.remainingLimit
    );

    const reimbursement = await prisma.reimbursement.create({
      data: {
        ...data,
        userId,
        calculatedPayout,
        status: 'VET_REVIEWING',
      },
      include: {
        pet: true,
        policy: true,
      },
    });

    const vets = await prisma.user.findMany({
      where: { role: 'VET' },
      take: 1,
    });

    if (vets.length > 0) {
      await sendNotification(
        vets[0].id,
        'REIMBURSEMENT_UPDATE',
        '新的报销申请',
        `有新的医疗费用报销申请需要复核`,
        reimbursement.id,
        'REIMBURSEMENT'
      );
    }

    res.status(201).json(reimbursement);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '提交报销申请失败' });
  }
});

router.get('/reimbursements/pending', requireRoles('VET', 'ADMIN'), async (req: AuthRequest, res) => {
  const pending = await prisma.reimbursement.findMany({
    where: { status: 'VET_REVIEWING' },
    include: {
      pet: true,
      user: { select: { id: true, name: true, phone: true } },
      policy: true,
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json(pending);
});

router.put('/reimbursements/:id/review', requireRoles('VET'), async (req: AuthRequest, res) => {
  const reimbursementId = parseInt(req.params.id);
  const { approved, note } = req.body;
  const vetId = req.user!.id;

  const reimbursement = await prisma.reimbursement.findUnique({
    where: { id: reimbursementId },
    include: { policy: true },
  });

  if (!reimbursement) return res.status(404).json({ error: '报销申请不存在' });
  if (reimbursement.status !== 'VET_REVIEWING') {
    return res.status(400).json({ error: '该申请已处理' });
  }

  const updated = await prisma.reimbursement.update({
    where: { id: reimbursementId },
    data: {
      status: approved ? 'APPROVED' : 'REJECTED',
      vetReviewNote: note,
      reviewedByVetId: vetId,
      reviewedAt: new Date(),
    },
  });

  if (approved) {
    await prisma.insurancePolicy.update({
      where: { id: reimbursement.policyId },
      data: {
        remainingLimit: {
          decrement: reimbursement.calculatedPayout,
        },
      },
    });

    setTimeout(async () => {
      await prisma.reimbursement.update({
        where: { id: reimbursementId },
        data: { status: 'PAID', payoutTxId: `TX_${Date.now()}` },
      });
    }, 2000);
  }

  await sendNotification(
    reimbursement.userId,
    'REIMBURSEMENT_UPDATE',
    approved ? '报销已通过' : '报销被拒绝',
    approved
      ? `您的报销申请已通过，赔付款将在3个工作日内到账`
      : `您的报销申请被拒绝：${note || '不符合报销条件'}`,
    reimbursementId,
    'REIMBURSEMENT'
  );

  res.json(updated);
});

export default router;
