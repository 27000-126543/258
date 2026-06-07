export type Role = 'OWNER' | 'BREEDER' | 'VET' | 'ADMIN';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  phone?: string;
  avatar?: string;
  address?: string;
  city?: string;
  region?: string;
  creditScore: number;
  createdAt: string;
}

export type PetGender = 'MALE' | 'FEMALE';
export type HealthStatus = 'HEALTHY' | 'SICK' | 'RECOVERING' | 'CRITICAL';

export interface Pet {
  id: number;
  name: string;
  species: string;
  breed: string;
  gender: PetGender;
  birthDate: string;
  weight?: number;
  avatar?: string;
  microchipId?: string;
  bloodType?: string;
  healthStatus: HealthStatus;
  ownerId?: number;
  breederId?: number;
  pedigreeCertUrl?: string;
  healthScore: number;
  geneId?: string;
  createdAt: string;
  updatedAt: string;
  vaccinations?: Vaccination[];
  checkups?: Checkup[];
}

export interface Vaccination {
  id: number;
  petId: number;
  vaccineName: string;
  scheduledDate: string;
  completedDate?: string;
  status: 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'OVERDUE';
  reminderSent: boolean;
  notes?: string;
}

export interface Checkup {
  id: number;
  petId: number;
  checkupType: string;
  scheduledDate: string;
  completedDate?: string;
  status: 'PENDING' | 'SCHEDULED' | 'COMPLETED' | 'OVERDUE';
  reminderSent: boolean;
  result?: string;
}

export interface MatingRequest {
  id: number;
  requesterId: number;
  receiverId: number;
  malePetId: number;
  femalePetId: number;
  status: 'PENDING' | 'MATCHED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  matchScore: number;
  suggestedDates: string[];
  confirmedDate?: string;
  notes?: string;
  malePet?: Pet;
  femalePet?: Pet;
  requester?: { id: number; name: string };
  receiver?: { id: number; name: string };
}

export interface Consultation {
  id: number;
  ownerId: number;
  vetId?: number;
  petId: number;
  symptoms: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'REFERRED';
  isDifficultCase: boolean;
  referralReason?: string;
  diagnosis?: string;
  prescription?: string;
  createdAt: string;
  pet?: Pet;
  owner?: { id: number; name: string; phone?: string };
  vet?: { id: number; name: string };
}

export type ServiceType = 'BATH' | 'GROOMING' | 'BOARDING';

export interface ServiceOrder {
  id: number;
  customerId: number;
  providerId?: number;
  serviceType: ServiceType;
  petId: number;
  scheduledDate: string;
  endDate?: string;
  address: string;
  status: 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  price: number;
  notes?: string;
  timeLocked: boolean;
  pet?: { id: number; name: string };
  provider?: { id: number; user: { name: string; phone?: string } };
}

export interface Listing {
  id: number;
  sellerId: number;
  petId: number;
  title: string;
  description: string;
  price: number;
  suggestedMinPrice: number;
  suggestedMaxPrice: number;
  images?: string[];
  status: 'ACTIVE' | 'SOLD' | 'REMOVED';
  createdAt: string;
  pet?: Pet;
  seller?: { id: number; name: string; phone?: string; creditScore: number; avatar?: string };
}

export interface Transaction {
  id: number;
  listingId: number;
  buyerId: number;
  sellerId: number;
  price: number;
  status:
    | 'PENDING_VERIFICATION'
    | 'ADMIN_APPROVAL_REQUIRED'
    | 'APPROVED'
    | 'PAID'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'REJECTED';
  contractUrl?: string;
  adminReviewNote?: string;
  reviewedById?: number;
  reviewedAt?: string;
  createdAt: string;
  listing?: Listing & { pet?: Pet };
  buyer?: { id: number; name: string };
  seller?: { id: number; name: string };
}

export interface Reimbursement {
  id: number;
  userId: number;
  petId: number;
  policyId: number;
  invoiceAmount: number;
  calculatedPayout: number;
  vetReviewNote?: string;
  reviewedByVetId?: number;
  reviewedAt?: string;
  status: 'SUBMITTED' | 'VET_REVIEWING' | 'APPROVED' | 'PAID' | 'REJECTED';
  invoiceUrl?: string;
  medicalRecordUrl?: string;
  payoutTxId?: string;
  pet?: { id: number; name: string };
  policy?: InsurancePolicy;
}

export interface InsurancePolicy {
  id: number;
  userId: number;
  petId: number;
  policyNumber: string;
  planType: string;
  coveragePercent: number;
  annualLimit: number;
  remainingLimit: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export type NotificationType =
  | 'VACCINE_REMINDER'
  | 'CHECKUP_REMINDER'
  | 'MATING_MATCH'
  | 'MATING_CONFIRM'
  | 'CONSULTATION_REQUEST'
  | 'CONSULTATION_COMPLETE'
  | 'SERVICE_ASSIGNED'
  | 'SERVICE_COMPLETE'
  | 'TRANSACTION_ALERT'
  | 'TRANSACTION_APPROVED'
  | 'REIMBURSEMENT_UPDATE'
  | 'ADMIN_ALERT'
  | 'SYSTEM_MESSAGE';

export interface Notification {
  id: number;
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: number;
  relatedType?: string;
  isRead: boolean;
  createdAt: string;
}
