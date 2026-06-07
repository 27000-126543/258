import { Router } from 'express';
import { z } from 'zod';
import { differenceInHours } from 'date-fns';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { findBestProvider, calculateServicePrice } from '../utils/serviceDispatch';
import { sendNotification } from '../utils/notification';

const router = Router();

const createOrderSchema = z.object({
  serviceType: z.enum(['BATH', 'GROOMING', 'BOARDING']),
  petId: z.number(),
  scheduledDate: z.string().transform((s) => new Date(s)),
  endDate: z.string().optional().transform((s) => s ? new Date(s) : undefined),
  address: z.string().min(5),
  notes: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

router.use(authMiddleware);

router.get('/orders', async (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const orders = await prisma.serviceOrder.findMany({
    where: { customerId: userId },
    include: {
      pet: { select: { id: true, name: true } },
      provider: { include: { user: { select: { name: true, phone: true } } } },
    },
    orderBy: { scheduledDate: 'desc' },
  });
  res.json(orders);
});

router.post('/orders', requireRoles('OWNER'), async (req: AuthRequest, res) => {
  try {
    const data = createOrderSchema.parse(req.body);
    const userId = req.user!.id;

    const pet = await prisma.pet.findUnique({ where: { id: data.petId } });
    if (!pet || pet.ownerId !== userId) {
      return res.status(403).json({ error: '无权操作此宠物' });
    }

    const durationHours = data.endDate
      ? Math.max(1, differenceInHours(data.endDate, data.scheduledDate))
      : 2;

    const price = calculateServicePrice(
      data.serviceType,
      pet.weight || 10,
      durationHours
    );

    const busyProviders = new Set(
      (
        await prisma.serviceOrder.findMany({
          where: {
            scheduledDate: data.scheduledDate,
            status: { in: ['ASSIGNED', 'IN_PROGRESS'] },
          },
          select: { providerId: true },
        })
      )
        .filter((o) => o.providerId)
        .map((o) => o.providerId!)
    );

    const providers = await prisma.serviceProvider.findMany({
      where: { serviceType: data.serviceType },
    });

    const customerLat = data.latitude || 39.9;
    const customerLon = data.longitude || 116.4;

    const bestProvider = findBestProvider(
      providers,
      customerLat,
      customerLon,
      data.serviceType,
      data.scheduledDate,
      busyProviders
    );

    const order = await prisma.serviceOrder.create({
      data: {
        customerId: userId,
        providerId: bestProvider?.id,
        serviceType: data.serviceType,
        petId: data.petId,
        scheduledDate: data.scheduledDate,
        endDate: data.endDate,
        address: data.address,
        price,
        status: bestProvider ? 'ASSIGNED' : 'PENDING',
        timeLocked: !!bestProvider,
        notes: data.notes,
      },
      include: {
        pet: true,
        provider: { include: { user: { select: { name: true, phone: true } } } },
      },
    });

    if (bestProvider) {
      const providerUser = await prisma.serviceProvider.findUnique({
        where: { id: bestProvider.id },
        include: { user: true },
      });
      if (providerUser) {
        await sendNotification(
          providerUser.userId,
          'SERVICE_ASSIGNED',
          '新的服务订单',
          `您有一个新的${data.serviceType === 'BATH' ? '洗澡' : data.serviceType === 'GROOMING' ? '美容' : '寄养'}订单`,
          order.id,
          'SERVICE_ORDER'
        );
      }
    }

    res.status(201).json(order);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '创建订单失败' });
  }
});

router.put('/orders/:id/complete', async (req: AuthRequest, res) => {
  const orderId = parseInt(req.params.id);

  const order = await prisma.serviceOrder.findUnique({
    where: { id: orderId },
    include: { provider: true },
  });

  if (!order) return res.status(404).json({ error: '订单不存在' });

  const isProvider = order.provider && req.user!.id === order.provider.userId;
  const isCustomer = order.customerId === req.user!.id;

  if (!isProvider && !isCustomer && req.user!.role !== 'ADMIN') {
    return res.status(403).json({ error: '无权操作' });
  }

  const updated = await prisma.serviceOrder.update({
    where: { id: orderId },
    data: { status: 'COMPLETED' },
  });

  if (order.provider) {
    await prisma.serviceProvider.update({
      where: { id: order.provider.id },
      data: { totalOrders: { increment: 1 } },
    });
  }

  await sendNotification(
    order.customerId,
    'SERVICE_COMPLETE',
    '服务已完成',
    '您的服务订单已完成，请评价',
    orderId,
    'SERVICE_ORDER'
  );

  res.json(updated);
});

router.get('/providers', async (req: AuthRequest, res) => {
  const providers = await prisma.serviceProvider.findMany({
    include: {
      user: { select: { id: true, name: true, phone: true, avatar: true } },
    },
  });
  res.json(providers);
});

export default router;
