import { Router } from 'express';
import { z } from 'zod';
import { differenceInMonths } from 'date-fns';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { calculateSuggestedPrice, checkCreditRisk, CREDIT_SCORE_THRESHOLD } from '../utils/pricing';
import { sendNotification, broadcastToAdmins } from '../utils/notification';

const router = Router();

const createListingSchema = z.object({
  petId: z.number(),
  title: z.string().min(5),
  description: z.string().min(10),
  price: z.number().positive(),
  images: z.array(z.string()).optional(),
});

router.use(authMiddleware);

router.get('/listings', async (req: AuthRequest, res) => {
  const listings = await prisma.listing.findMany({
    where: { status: 'ACTIVE' },
    include: {
      pet: true,
      seller: { select: { id: true, name: true, creditScore: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(listings);
});

router.get('/listings/mine', async (req: AuthRequest, res) => {
  const listings = await prisma.listing.findMany({
    where: { sellerId: req.user!.id },
    include: { pet: true, transactions: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(listings);
});

router.post('/listings', requireRoles('OWNER', 'BREEDER'), async (req: AuthRequest, res) => {
  try {
    const data = createListingSchema.parse(req.body);
    const userId = req.user!.id;

    const pet = await prisma.pet.findUnique({ where: { id: data.petId } });
    if (!pet || pet.ownerId !== userId) {
      return res.status(403).json({ error: '无权出售此宠物' });
    }

    const ageMonths = differenceInMonths(new Date(), pet.birthDate);
    const suggestedPrice = calculateSuggestedPrice(
      pet.breed,
      pet.healthScore,
      !!pet.pedigreeCertUrl,
      ageMonths
    );

    const listing = await prisma.listing.create({
      data: {
        ...data,
        sellerId: userId,
        suggestedMinPrice: suggestedPrice.min,
        suggestedMaxPrice: suggestedPrice.max,
        images: data.images || [],
      },
      include: { pet: true },
    });

    res.status(201).json({ ...listing, suggestedPrice });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '发布出售信息失败' });
  }
});

router.get('/listings/:id', async (req: AuthRequest, res) => {
  const listing = await prisma.listing.findUnique({
    where: { id: parseInt(req.params.id) },
    include: {
      pet: true,
      seller: { select: { id: true, name: true, phone: true, creditScore: true, avatar: true } },
    },
  });
  if (!listing) return res.status(404).json({ error: '出售信息不存在' });
  res.json(listing);
});

router.post('/listings/:id/buy', requireRoles('OWNER'), async (req: AuthRequest, res) => {
  const listingId = parseInt(req.params.id);
  const buyerId = req.user!.id;

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: { seller: true },
  });

  if (!listing || listing.status !== 'ACTIVE') {
    return res.status(400).json({ error: '该宠物已售出或不存在' });
  }
  if (listing.sellerId === buyerId) {
    return res.status(400).json({ error: '不能购买自己的宠物' });
  }

  const buyer = await prisma.user.findUnique({ where: { id: buyerId } });
  if (!buyer) return res.status(404).json({ error: '买家不存在' });

  const creditCheck = checkCreditRisk(buyer.creditScore, listing.seller.creditScore);

  const needsAdminApproval = !creditCheck.passed;

  const transaction = await prisma.transaction.create({
    data: {
      listingId,
      buyerId,
      sellerId: listing.sellerId,
      price: listing.price,
      status: needsAdminApproval ? 'ADMIN_APPROVAL_REQUIRED' : 'PENDING_VERIFICATION',
    },
    include: {
      listing: { include: { pet: true } },
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
    },
  });

  if (needsAdminApproval) {
    await broadcastToAdmins(
      'TRANSACTION_ALERT',
      '交易需要审批',
      `交易 #${transaction.id} ${creditCheck.reason}，需要管理员审批`,
      transaction.id
    );
  }

  await sendNotification(
    listing.sellerId,
    'TRANSACTION_ALERT',
    '新的购买订单',
    `${req.user!.name} 想要购买您的宠物 ${listing.title}`,
    transaction.id,
    'TRANSACTION'
  );

  res.status(201).json({ transaction, needsAdminApproval, reason: creditCheck.reason });
});

router.get('/transactions', async (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const transactions = await prisma.transaction.findMany({
    where: {
      OR: [{ buyerId: userId }, { sellerId: userId }],
    },
    include: {
      listing: { include: { pet: true } },
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(transactions);
});

router.put('/transactions/:id/approve', requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  const transactionId = parseInt(req.params.id);
  const { note } = req.body;

  const transaction = await prisma.transaction.update({
    where: { id: transactionId },
    data: {
      status: 'APPROVED',
      adminReviewNote: note,
      reviewedById: req.user!.id,
      reviewedAt: new Date(),
    },
    include: {
      listing: true,
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
    },
  });

  await sendNotification(
    transaction.buyerId,
    'TRANSACTION_APPROVED',
    '交易已通过审批',
    '您的交易 #' + transactionId + ' 已通过管理员审批',
    transactionId,
    'TRANSACTION'
  );

  await sendNotification(
    transaction.sellerId,
    'TRANSACTION_APPROVED',
    '交易已通过审批',
    '您的交易 #' + transactionId + ' 已通过管理员审批',
    transactionId,
    'TRANSACTION'
  );

  res.json(transaction);
});

router.put('/transactions/:id/reject', requireRoles('ADMIN'), async (req: AuthRequest, res) => {
  const transactionId = parseInt(req.params.id);
  const { note } = req.body;

  const transaction = await prisma.transaction.update({
    where: { id: transactionId },
    data: {
      status: 'REJECTED',
      adminReviewNote: note,
      reviewedById: req.user!.id,
      reviewedAt: new Date(),
    },
  });

  res.json(transaction);
});

router.put('/transactions/:id/complete', async (req: AuthRequest, res) => {
  const transactionId = parseInt(req.params.id);

  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) return res.status(404).json({ error: '交易不存在' });
  if (transaction.buyerId !== req.user!.id && transaction.sellerId !== req.user!.id && req.user!.role !== 'ADMIN') {
    return res.status(403).json({ error: '无权操作' });
  }

  const updated = await prisma.transaction.update({
    where: { id: transactionId },
    data: { status: 'COMPLETED' },
  });

  await prisma.listing.update({
    where: { id: transaction.listingId },
    data: { status: 'SOLD' },
  });

  res.json(updated);
});

export default router;
