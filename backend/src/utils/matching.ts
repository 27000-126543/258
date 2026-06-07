import { addDays } from 'date-fns';

export interface PetProfile {
  id: number;
  breed: string;
  ageMonths: number;
  healthScore: number;
  geneId?: string;
  bloodline?: string;
}

export function calculateCompatibilityScore(
  pet1: PetProfile,
  pet2: PetProfile,
  geneProfiles: Map<string, any> = new Map()
): number {
  let score = 0;

  if (pet1.breed === pet2.breed) {
    score += 30;
  } else {
    score += 10;
  }

  const ageDiff = Math.abs(pet1.ageMonths - pet2.ageMonths);
  if (ageDiff <= 12) {
    score += 20;
  } else if (ageDiff <= 24) {
    score += 10;
  } else {
    score += 5;
  }

  const avgHealth = (pet1.healthScore + pet2.healthScore) / 2;
  score += (avgHealth / 100) * 25;

  if (pet1.geneId && pet2.geneId) {
    const gene1 = geneProfiles.get(pet1.geneId);
    const gene2 = geneProfiles.get(pet2.geneId);
    if (gene1 && gene2) {
      const conflictRisk = checkGeneticConflict(gene1, gene2);
      if (!conflictRisk) {
        score += 25;
      } else {
        score -= 20;
      }
    } else {
      score += 10;
    }
  } else {
    score += 10;
  }

  return Math.max(0, Math.min(100, score));
}

function checkGeneticConflict(gene1: any, gene2: any): boolean {
  if (!gene1.geneticMarkers || !gene2.geneticMarkers) return false;

  const markers1 = new Set(Object.keys(gene1.geneticMarkers));
  const markers2 = new Set(Object.keys(gene2.geneticMarkers));

  for (const marker of markers1) {
    if (markers2.has(marker)) {
      const val1 = gene1.geneticMarkers[marker];
      const val2 = gene2.geneticMarkers[marker];
      if (val1 === val2 && marker.startsWith('recessive_')) {
        return true;
      }
    }
  }

  return false;
}

export function suggestMatingDates(femalePet: PetProfile): Date[] {
  const today = new Date();
  const dates: Date[] = [];

  for (let i = 0; i < 3; i++) {
    dates.push(addDays(today, 3 + i * 2));
  }

  return dates;
}

export function findBestMatches(
  targetPet: PetProfile,
  candidates: PetProfile[],
  geneProfiles: Map<string, any> = new Map(),
  limit: number = 5
) {
  const scored = candidates
    .filter((c) => c.id !== targetPet.id)
    .map((candidate) => ({
      pet: candidate,
      score: calculateCompatibilityScore(targetPet, candidate, geneProfiles),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}
