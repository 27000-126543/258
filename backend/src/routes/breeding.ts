import { Router } from 'express';
import { z } from 'zod';
import { differenceInMonths } from 'date-fns';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { findBestMatches, suggestMatingDates, PetProfile } from '../utils/matching';
import { sendNotification } from '../utils/notification';

const router = Router();

const createRequestSchema = z.object({
  petId: z.number(),
  notes: z.string().optional(),
});

router.use(authMiddleware);
router.use(requireRoles('BREEDER', 'OWNER'));

router.get('/matches/:petId', async (req: AuthRequest, res) => {
  const petId = parseInt(req.params.petId);
  const pet = await prisma.pet.findUnique({ where: { id: petId } });

  if (!pet) return res.status(404).json({ error: '宠物不存在' });
  if (pet.ownerId !== req.user!.id && pet.breederId !== req.user!.id) {
    return res.status(403).json({ error: '无权操作此宠物' });
  }

  const targetProfile: PetProfile = {
    id: pet.id,
    breed: pet.breed,
    ageMonths: differenceInMonths(new Date(), pet.birthDate),
    healthScore: pet.healthScore,
    geneId: pet.geneId || undefined,
  };

  const oppositeGender = pet.gender === 'MALE' ? 'FEMALE' : 'MALE';
  const candidates = await prisma.pet.findMany({
    where: {
      gender: oppositeGender,
      healthStatus: 'HEALTHY',
      NOT: { id: pet.id },
    },
    include: { owner: { select: { id: true, name: true } } },
  });

  const candidateProfiles: PetProfile[] = candidates.map((c) => ({
    id: c.id,
    breed: c.breed,
    ageMonths: differenceInMonths(new Date(), c.birthDate),
    healthScore: c.healthScore,
    geneId: c.geneId || undefined,
  }));

  const matches = findBestMatches(targetProfile, candidateProfiles);

  const result = matches.map((m) => {
    const fullPet = candidates.find((c) => c.id === m.pet.id);
    return {
      pet: fullPet,
      score: m.score,
      suggestedDates: pet.gender === 'FEMALE' ? suggestMatingDates(targetProfile) : suggestMatingDates(m.pet),
    };
  });

  res.json(result);
});

router.post('/request', async (req: AuthRequest, res) => {
  try {
    const data = createRequestSchema.parse(req.body);
    const userId = req.user!.id;

    const myPet = await prisma.pet.findUnique({ where: { id: data.petId } });
    if (!myPet || (myPet.ownerId !== userId && myPet.breederId !== userId)) {
      return res.status(403).json({ error: '无权操作此宠物' });
    }

    const matchPetId = req.body.matchPetId;
    if (!matchPetId) return res.status(400).json({ error: '请选择配种对象' });

    const matchPet = await prisma.pet.findUnique({
      where: { id: matchPetId },
      include: { owner: true },
    });
    if (!matchPet) return res.status(404).json({ error: '配种对象不存在' });

    const myProfile: PetProfile = {
      id: myPet.id,
      breed: myPet.breed,
      ageMonths: differenceInMonths(new Date(), myPet.birthDate),
      healthScore: myPet.healthScore,
      geneId: myPet.geneId || undefined,
    };
    const matchProfile: PetProfile = {
      id: matchPet.id,
      breed: matchPet.breed,
      ageMonths: differenceInMonths(new Date(), matchPet.birthDate),
      healthScore: matchPet.healthScore,
      geneId: matchPet.geneId || undefined,
    };

    const score = require('../utils/matching').calculateCompatibilityScore(myProfile, matchProfile);
    const suggestedDates = suggestMatingDates(myPet.gender === 'FEMALE' ? myProfile : matchProfile);

    const malePet = myPet.gender === 'MALE' ? myPet : matchPet;
    const femalePet = myPet.gender === 'FEMALE' ? myPet : matchPet;

    const request = await prisma.matingRequest.create({
      data: {
        requesterId: userId,
        receiverId: matchPet.ownerId || matchPet.breederId!,
        malePetId: malePet.id,
        femalePetId: femalePet.id,
        matchScore: score,
        suggestedDates,
        notes: data.notes,
        status: 'PENDING',
      },
      include: {
        malePet: true,
        femalePet: true,
        requester: { select: { id: true, name: true } },
        receiver: { select: { id: true, name: true } },
      },
    });

    if (matchPet.ownerId) {
      await sendNotification(
        matchPet.ownerId,
        'MATING_MATCH',
        '新的配种请求',
        `${req.user!.name} 向您发送了配种请求，匹配度 ${score.toFixed(0)}%`,
        request.id,
        'MATING_REQUEST'
      );
    }

    res.status(201).json(request);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '发送配种请求失败' });
  }
});

router.get('/requests', async (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const requests = await prisma.matingRequest.findMany({
    where: {
      OR: [{ requesterId: userId }, { receiverId: userId }],
    },
    include: {
      malePet: true,
      femalePet: true,
      requester: { select: { id: true, name: true } },
      receiver: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(requests);
});

router.put('/requests/:id/confirm', async (req: AuthRequest, res) => {
  const requestId = parseInt(req.params.id);
  const confirmedDate = req.body.confirmedDate ? new Date(req.body.confirmedDate) : undefined;

  const request = await prisma.matingRequest.findUnique({ where: { id: requestId } });
  if (!request || request.receiverId !== req.user!.id) {
    return res.status(403).json({ error: '无权操作' });
  }

  const updated = await prisma.matingRequest.update({
    where: { id: requestId },
    data: {
      status: 'CONFIRMED',
      confirmedDate,
    },
  });

  await sendNotification(
    request.requesterId,
    'MATING_CONFIRM',
    '配种请求已确认',
    '对方已确认您的配种请求',
    requestId,
    'MATING_REQUEST'
  );

  res.json(updated);
});

router.put('/requests/:id/reject', async (req: AuthRequest, res) => {
  const requestId = parseInt(req.params.id);

  const request = await prisma.matingRequest.findUnique({ where: { id: requestId } });
  if (!request || request.receiverId !== req.user!.id) {
    return res.status(403).json({ error: '无权操作' });
  }

  const updated = await prisma.matingRequest.update({
    where: { id: requestId },
    data: { status: 'CANCELLED' },
  });

  res.json(updated);
});

export default router;
