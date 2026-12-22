/**
 * Roofing PM records now come from the authenticated Client Portal API.
 * This file intentionally contains no hardcoded inspection records.
 */
export type {
  ClientRoofingPmRecord as RoofingPm,
  ClientRoofingPmStatus as PmStatus,
  ClientRoofingPmPhoto,
} from '@/services/client-portal.service';
