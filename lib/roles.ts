export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  owner: 'Super User',
  admin: 'Admin User',
  member: 'Basic User',
  viewer: 'Basic User (View Only)',
};

export const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin User' },
  { value: 'member', label: 'Basic User' },
  { value: 'viewer', label: 'Basic User (View Only)' },
] as const;
