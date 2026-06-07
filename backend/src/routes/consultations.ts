import { Router } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { sendNotification, broadcastToAdmins } from '../utils/notification';

const router = Router();

const createConsultationSchema = z.object({
  petId: z.number(),
  symptoms: z.string().min(10),
});

const replySchema = z.object({
  message: z.string().min(1),
  diagnosis: z.string().optional(),
  prescription: z.string().optional(),
  isDifficultCase: z.boolean().optional(),
  referralReason: z.string().optional(),
});

router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const role = req.user!.role;

  const where = role === 'VET' ? { vetId: userId } : { ownerId: userId };

  const consultations = await prisma.consultation.findMany({
    where,
    include: {
      pet: { select: { id: true, name: true, breed: true } },
      owner: { select: { id: true, name: true, phone: true } },
      vet: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(consultations);
});

router.post('/', requireRoles('OWNER'), async (req: AuthRequest, res) => {
  try {
    const data = createConsultationSchema.parse(req.body);
    const userId = req.user!.id;

    const pet = await prisma.pet.findUnique({ where: { id: data.petId } });
    if (!pet || pet.ownerId !== userId) {
      return res.status(403).json({ error: '无权操作此宠物' });
    }

    const availableVet = await prisma.user.findFirst({
      where: { role: 'VET' },
      orderBy: { createdAt: 'asc' },
    });

    const pastRecords = await prisma.medicalRecord.findMany({
      where: { petId: data.petId },
      select: { symptoms: true, diagnosis: true },
    });

    const similarCases = pastRecords.filter(
      (r) =>
        r.symptoms &&
        data.symptoms.split('').some((c) => r.symptoms?.includes(c))
    );

    const isDifficult = similarCases.length >= 3;

    const consultation = await prisma.consultation.create({
      data: {
        ownerId: userId,
        vetId: availableVet?.id,
        petId: data.petId,
        symptoms: data.symptoms,
        isDifficultCase: isDifficult,
        status: availableVet ? 'IN_PROGRESS' : 'PENDING',
      },
      include: {
        pet: true,
        owner: { select: { id: true, name: true } },
        vet: { select: { id: true, name: true } },
      },
    });

    if (availableVet) {
      await sendNotification(
        availableVet.id,
        'CONSULTATION_REQUEST',
        '新的问诊请求',
        `${req.user!.name} 的 ${pet.name} 需要问诊`,
        consultation.id,
        'CONSULTATION'
      );
    }

    if (isDifficult) {
      await broadcastToAdmins(
        'ADMIN_ALERT',
        '疑难杂症提醒',
        `宠物 ${pet.name} 的问诊可能为疑难杂症，请关注`,
        consultation.id
      );
    }

    res.status(201).json(consultation);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '创建问诊失败' });
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  const consultation = await prisma.consultation.findUnique({
    where: { id: parseInt(req.params.id) },
    include: {
      pet: true,
      owner: { select: { id: true, name: true, phone: true } },
      vet: { select: { id: true, name: true } },
      chatMessages: { orderBy: { createdAt: 'asc' } },
      medicalRecords: true,
    },
  });

  if (!consultation) return res.status(404).json({ error: '问诊不存在' });
  if (
    consultation.ownerId !== req.user!.id &&
    consultation.vetId !== req.user!.id &&
    req.user!.role !== 'ADMIN'
  ) {
    return res.status(403).json({ error: '无权查看' });
  }

  res.json(consultation);
});

router.post('/:id/reply', requireRoles('VET'), async (req: AuthRequest, res) => {
  try {
    const data = replySchema.parse(req.body);
    const consultationId = parseInt(req.params.id);
    const vetId = req.user!.id;

    const consultation = await prisma.consultation.findUnique({
      where: { id: consultationId },
    });

    if (!consultation || consultation.vetId !== vetId) {
      return res.status(403).json({ error: '无权操作' });
    }

    await prisma.consultationMessage.create({
      data: {
        consultationId,
        senderId: vetId,
        message: data.message,
      },
    });

    const updateData: any = {};
    if (data.diagnosis) updateData.diagnosis = data.diagnosis;
    if (data.prescription) updateData.prescription = data.prescription;
    if (data.isDifficultCase !== undefined) updateData.isDifficultCase = data.isDifficultCase;
    if (data.referralReason) {
      updateData.referralReason = data.referralReason;
      updateData.status = 'REFERRED';
    }

    const updated = await prisma.consultation.update({
      where: { id: consultationId },
      data: updateData,
    });

    if (data.diagnosis) {
      await prisma.medicalRecord.create({
        data: {
          petId: consultation.petId,
          consultationId,
          vetId,
          diagnosis: data.diagnosis,
          symptoms: consultation.symptoms,
          treatment: data.prescription || '',
          isDifficult: data.isDifficultCase || false,
        },
      });

      await prisma.consultation.update({
        where: { id: consultationId },
        data: { status: 'COMPLETED' },
      });

      await sendNotification(
        consultation.ownerId,
        'CONSULTATION_COMPLETE',
        '问诊已完成',
        '兽医已完成诊断并上传了报告',
        consultationId,
        'CONSULTATION'
      );
    }

    res.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '回复失败' });
  }
});

router.post('/:id/message', async (req: AuthRequest, res) => {
  const consultationId = parseInt(req.params.id);
  const { message } = req.body;
  const userId = req.user!.id;

  const consultation = await prisma.consultation.findUnique({
    where: { id: consultationId },
  });

  if (!consultation) return res.status(404).json({ error: '问诊不存在' });
  if (consultation.ownerId !== userId && consultation.vetId !== userId) {
    return res.status(403).json({ error: '无权参与此问诊' });
  }

  const msg = await prisma.consultationMessage.create({
    data: { consultationId, senderId: userId, message },
  });

  res.json(msg);
});

export default router;
