import { Router } from 'express';
import { z } from 'zod';
import { differenceInMonths } from 'date-fns';
import prisma from '../prisma';
import { authMiddleware, AuthRequest, requireRoles } from '../middleware/auth';
import { generateVaccinationPlan, generateCheckupPlan, calculateHealthScore } from '../utils/healthPlan';
import { sendNotification } from '../utils/notification';

const router = Router();

const createPetSchema = z.object({
  name: z.string().min(1),
  species: z.string().min(1),
  breed: z.string().min(1),
  gender: z.enum(['MALE', 'FEMALE']),
  birthDate: z.string().transform((s) => new Date(s)),
  weight: z.number().optional(),
  avatar: z.string().optional(),
  microchipId: z.string().optional(),
  bloodType: z.string().optional(),
  pedigreeCertUrl: z.string().optional(),
  geneId: z.string().optional(),
});

router.use(authMiddleware);

router.get('/', async (req: AuthRequest, res) => {
  const pets = await prisma.pet.findMany({
    where: { ownerId: req.user!.id },
    include: { vaccinations: true, checkups: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(pets);
});

router.post('/', requireRoles('OWNER', 'BREEDER'), async (req: AuthRequest, res) => {
  try {
    const data = createPetSchema.parse(req.body);
    const userId = req.user!.id;

    const pet = await prisma.pet.create({
      data: {
        ...data,
        ownerId: userId,
        breederId: req.user!.role === 'BREEDER' ? userId : undefined,
      },
    });

    const ageMonths = differenceInMonths(new Date(), pet.birthDate);
    const vaccinePlans = generateVaccinationPlan(pet.species, pet.breed, pet.birthDate);
    const checkupPlans = generateCheckupPlan(pet.species, pet.breed, pet.birthDate);

    await prisma.$transaction([
      ...vaccinePlans.map((v) =>
        prisma.vaccination.create({
          data: { ...v, petId: pet.id },
        })
      ),
      ...checkupPlans.map((c) =>
        prisma.checkup.create({
          data: { ...c, petId: pet.id },
        })
      ),
    ]);

    const healthScore = calculateHealthScore(vaccinePlans.length, checkupPlans.length, 0, ageMonths);
    await prisma.pet.update({ where: { id: pet.id }, data: { healthScore } });

    res.status(201).json({ ...pet, healthScore, vaccinePlans, checkupPlans });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: '创建宠物档案失败' });
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  const pet = await prisma.pet.findUnique({
    where: { id: parseInt(req.params.id) },
    include: {
      vaccinations: { orderBy: { scheduledDate: 'asc' } },
      checkups: { orderBy: { scheduledDate: 'asc' } },
      healthRecords: { orderBy: { date: 'desc' } },
      medicalRecords: { orderBy: { createdAt: 'desc' } },
      owner: { select: { id: true, name: true, phone: true } },
      breeder: { select: { id: true, name: true } },
    },
  });

  if (!pet) return res.status(404).json({ error: '宠物不存在' });
  if (pet.ownerId !== req.user!.id && pet.breederId !== req.user!.id && req.user!.role !== 'VET' && req.user!.role !== 'ADMIN') {
    return res.status(403).json({ error: '无权查看此宠物信息' });
  }

  res.json(pet);
});

router.put('/:id/vaccination/:vacId', async (req: AuthRequest, res) => {
  const petId = parseInt(req.params.id);
  const vacId = parseInt(req.params.vacId);

  const pet = await prisma.pet.findUnique({ where: { id: petId } });
  if (!pet || pet.ownerId !== req.user!.id) {
    return res.status(403).json({ error: '无权操作' });
  }

  const vaccination = await prisma.vaccination.update({
    where: { id: vacId },
    data: {
      status: 'COMPLETED',
      completedDate: new Date(),
    },
  });

  res.json(vaccination);
});

router.get('/:id/health-plan', async (req: AuthRequest, res) => {
  const pet = await prisma.pet.findUnique({ where: { id: parseInt(req.params.id) } });
  if (!pet) return res.status(404).json({ error: '宠物不存在' });

  const vaccines = await prisma.vaccination.findMany({
    where: { petId: pet.id },
    orderBy: { scheduledDate: 'asc' },
  });

  const checkups = await prisma.checkup.findMany({
    where: { petId: pet.id },
    orderBy: { scheduledDate: 'asc' },
  });

  res.json({ vaccines, checkups });
});

export default router;
