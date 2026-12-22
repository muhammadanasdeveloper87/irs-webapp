/**
 * Leak records are now loaded from the authenticated Client Portal API.
 * Keep type-only aliases here for any remaining imports; no mock records live
 * in this module.
 */
export type {
  ClientLeakRecord as Leak,
  ClientLeakStatus as LeakStatus,
  ClientLeakPhoto,
} from '@/services/client-portal.service';
