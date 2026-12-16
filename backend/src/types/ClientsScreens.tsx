import type {
  ClientFormValues,
  ClientRecord,
  ClientPortalStatus,
  ClientServiceType,
} from '@/services/clients.service';

export type {
  ClientFormValues,
  ClientRecord,
  ClientPortalStatus,
  ClientServiceType,
};

export interface AddClientInputs extends ClientFormValues {}
export type ClientItem = ClientRecord;
