export const SERVICE_LIST = [
  { id: 'retail-operations', name: 'Retail Operations' },
  { id: 'internal-software-implementation', name: 'Internal Software Implementation' },
  { id: 'customer-implementation', name: 'Customer Implementation' },
  { id: 'data-migration', name: 'Data Migration' },
  { id: 'product-management', name: 'Product Management' },
  { id: 'development', name: 'Development' },
] as const;

export type ServiceId = (typeof SERVICE_LIST)[number]['id'];
