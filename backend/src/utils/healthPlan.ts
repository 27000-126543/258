import { addMonths, addWeeks, addYears } from 'date-fns';

interface VaccineRule {
  name: string;
  ageWeeks: number;
  intervalWeeks?: number;
  boosterMonths?: number;
  species: string[];
}

const VACCINE_RULES: VaccineRule[] = [
  { name: '犬四联疫苗', ageWeeks: 6, intervalWeeks: 3, boosterMonths: 12, species: ['狗', '犬'] },
  { name: '犬四联疫苗', ageWeeks: 9, intervalWeeks: 3, boosterMonths: 12, species: ['狗', '犬'] },
  { name: '犬四联疫苗', ageWeeks: 12, boosterMonths: 12, species: ['狗', '犬'] },
  { name: '狂犬疫苗', ageWeeks: 12, boosterMonths: 12, species: ['狗', '犬', '猫'] },
  { name: '猫三联疫苗', ageWeeks: 8, intervalWeeks: 4, boosterMonths: 12, species: ['猫'] },
  { name: '猫三联疫苗', ageWeeks: 12, boosterMonths: 12, species: ['猫'] },
];

const CHECKUP_RULES = [
  { type: '幼犬基础体检', ageWeeks: 8, species: ['狗', '犬'] },
  { type: '成犬年度体检', ageMonths: 12, intervalMonths: 12, species: ['狗', '犬'] },
  { type: '幼猫基础体检', ageWeeks: 8, species: ['猫'] },
  { type: '成猫年度体检', ageMonths: 12, intervalMonths: 12, species: ['猫'] },
];

export function generateVaccinationPlan(
  species: string,
  breed: string,
  birthDate: Date,
  existingVaccines: string[] = []
) {
  const today = new Date();
  const plans = [];
  const birth = new Date(birthDate);

  for (const rule of VACCINE_RULES) {
    if (!rule.species.includes(species)) continue;
    if (existingVaccines.includes(rule.name)) continue;

    const scheduledDate = addWeeks(birth, rule.ageWeeks);

    if (scheduledDate >= today) {
      plans.push({
        vaccineName: rule.name,
        scheduledDate,
        status: 'SCHEDULED',
      });
    }

    if (rule.boosterMonths) {
      let boosterDate = addMonths(scheduledDate, rule.boosterMonths);
      while (boosterDate <= addYears(today, 2)) {
        if (boosterDate >= today) {
          plans.push({
            vaccineName: `${rule.name}(加强)`,
            scheduledDate: boosterDate,
            status: 'SCHEDULED',
          });
        }
        boosterDate = addMonths(boosterDate, rule.boosterMonths);
      }
    }
  }

  return plans;
}

export function generateCheckupPlan(
  species: string,
  breed: string,
  birthDate: Date,
  healthHistory: any[] = []
) {
  const today = new Date();
  const plans = [];
  const birth = new Date(birthDate);

  for (const rule of CHECKUP_RULES) {
    if (!rule.species.includes(species)) continue;

    if ('ageWeeks' in rule && rule.ageWeeks) {
      const scheduledDate = addWeeks(birth, rule.ageWeeks);
      if (scheduledDate >= today) {
        plans.push({
          checkupType: rule.type,
          scheduledDate,
          status: 'SCHEDULED',
        });
      }
    }

    if ('intervalMonths' in rule && rule.intervalMonths && rule.ageMonths) {
      let checkupDate = addMonths(birth, rule.ageMonths);
      while (checkupDate <= addYears(today, 2)) {
        if (checkupDate >= today) {
          plans.push({
            checkupType: rule.type,
            scheduledDate: checkupDate,
            status: 'SCHEDULED',
          });
        }
        checkupDate = addMonths(checkupDate, rule.intervalMonths);
      }
    }
  }

  return plans;
}

export function calculateHealthScore(
  vaccinationCount: number,
  regularCheckups: number,
  recentIllnesses: number,
  ageMonths: number
): number {
  let score = 80;

  score += Math.min(vaccinationCount * 2, 10);
  score += Math.min(regularCheckups * 3, 10);
  score -= recentIllnesses * 5;

  if (ageMonths > 120) score -= 5;

  return Math.max(0, Math.min(100, score));
}
