export interface Provider {
  id: number;
  userId: number;
  serviceType: string;
  latitude?: number;
  longitude?: number;
  rating: number;
  totalOrders: number;
}

export interface TimeSlot {
  start: Date;
  end: Date;
}

function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findBestProvider(
  providers: Provider[],
  customerLat: number,
  customerLon: number,
  serviceType: string,
  scheduledDate: Date,
  busyProviders: Set<number>
): Provider | null {
  const available = providers.filter(
    (p) => p.serviceType === serviceType && !busyProviders.has(p.id)
  );

  if (available.length === 0) return null;

  const scored = available.map((provider) => {
    let score = 0;

    if (provider.latitude && provider.longitude) {
      const distance = calculateDistance(
        customerLat,
        customerLon,
        provider.latitude,
        provider.longitude
      );
      score += Math.max(0, 40 - distance);
    }

    score += provider.rating * 6;

    const loadFactor = Math.max(0, 10 - provider.totalOrders / 10);
    score += loadFactor;

    return { provider, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored[0]?.provider || null;
}

export function calculateServicePrice(
  serviceType: string,
  petWeight: number,
  durationHours: number
): number {
  const basePrices: Record<string, number> = {
    BATH: 80,
    GROOMING: 150,
    BOARDING: 100,
  };

  const basePrice = basePrices[serviceType] || 100;

  let weightMultiplier = 1.0;
  if (petWeight > 20) weightMultiplier = 1.3;
  else if (petWeight > 10) weightMultiplier = 1.1;

  return Math.round(basePrice * weightMultiplier * durationHours);
}
