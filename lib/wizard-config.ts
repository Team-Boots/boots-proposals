// lib/wizard-config.ts
// Data-driven config for the proposal creation wizard.
// Edit this file to add industries, project types, budgets, or timelines.

export interface IndustryOption {
  id: string;
  label: string;
  icon: string; // Lucide icon name
  color: string; // Hex color for card accent
}

export interface ProjectTypeOption {
  id: string;
  label: string;
}

export interface SelectionOption {
  id: string;
  label: string;
}

export const INDUSTRIES: IndustryOption[] = [
  { id: 'technology', label: 'Technology', icon: 'Monitor', color: '#3B82F6' },
  { id: 'healthcare', label: 'Healthcare', icon: 'Heart', color: '#EC4899' },
  { id: 'marketing', label: 'Marketing', icon: 'Megaphone', color: '#F59E0B' },
  { id: 'construction', label: 'Construction', icon: 'HardHat', color: '#F97316' },
  { id: 'education', label: 'Education', icon: 'GraduationCap', color: '#8B5CF6' },
  { id: 'retail', label: 'Retail / E-com', icon: 'ShoppingBag', color: '#10B981' },
  { id: 'legal', label: 'Legal', icon: 'Scale', color: '#6366F1' },
  { id: 'finance', label: 'Finance', icon: 'TrendingUp', color: '#14B8A6' },
  { id: 'food', label: 'Food & Bev', icon: 'UtensilsCrossed', color: '#EF4444' },
  { id: 'real_estate', label: 'Real Estate', icon: 'Home', color: '#06B6D4' },
  { id: 'creative', label: 'Creative', icon: 'Palette', color: '#D946EF' },
  { id: 'other', label: 'Other', icon: 'MoreHorizontal', color: '#6B7280' },
];

export const PROJECT_TYPES: Record<string, ProjectTypeOption[]> = {
  technology: [
    { id: 'web_app', label: 'Web Application' },
    { id: 'mobile_app', label: 'Mobile App' },
    { id: 'ai_automation', label: 'AI / Automation' },
    { id: 'api_integration', label: 'API Integration' },
    { id: 'data_platform', label: 'Data Platform' },
    { id: 'other', label: 'Other' },
  ],
  healthcare: [
    { id: 'patient_portal', label: 'Patient Portal' },
    { id: 'ehr_integration', label: 'EHR Integration' },
    { id: 'telehealth', label: 'Telehealth' },
    { id: 'compliance', label: 'Compliance System' },
    { id: 'other', label: 'Other' },
  ],
  marketing: [
    { id: 'brand_strategy', label: 'Brand Strategy' },
    { id: 'social_media', label: 'Social Media' },
    { id: 'seo_content', label: 'SEO / Content' },
    { id: 'paid_ads', label: 'Paid Ads' },
    { id: 'website_redesign', label: 'Website Redesign' },
    { id: 'other', label: 'Other' },
  ],
  construction: [
    { id: 'project_management', label: 'Project Management' },
    { id: 'estimating', label: 'Estimating System' },
    { id: 'safety_compliance', label: 'Safety & Compliance' },
    { id: 'fleet_tracking', label: 'Fleet Tracking' },
    { id: 'other', label: 'Other' },
  ],
  education: [
    { id: 'lms', label: 'Learning Platform' },
    { id: 'student_portal', label: 'Student Portal' },
    { id: 'curriculum', label: 'Curriculum Tools' },
    { id: 'assessment', label: 'Assessment System' },
    { id: 'other', label: 'Other' },
  ],
  retail: [
    { id: 'ecommerce', label: 'E-commerce Store' },
    { id: 'inventory', label: 'Inventory System' },
    { id: 'pos', label: 'POS Integration' },
    { id: 'loyalty', label: 'Loyalty Program' },
    { id: 'other', label: 'Other' },
  ],
  legal: [
    { id: 'case_management', label: 'Case Management' },
    { id: 'document_automation', label: 'Document Automation' },
    { id: 'client_portal', label: 'Client Portal' },
    { id: 'billing', label: 'Billing System' },
    { id: 'other', label: 'Other' },
  ],
  finance: [
    { id: 'accounting', label: 'Accounting Tool' },
    { id: 'reporting', label: 'Financial Reporting' },
    { id: 'payment_processing', label: 'Payment Processing' },
    { id: 'compliance', label: 'Compliance / Audit' },
    { id: 'other', label: 'Other' },
  ],
  food: [
    { id: 'ordering', label: 'Online Ordering' },
    { id: 'reservation', label: 'Reservation System' },
    { id: 'delivery', label: 'Delivery Platform' },
    { id: 'menu_management', label: 'Menu Management' },
    { id: 'other', label: 'Other' },
  ],
  real_estate: [
    { id: 'listing_platform', label: 'Listing Platform' },
    { id: 'crm', label: 'Real Estate CRM' },
    { id: 'virtual_tours', label: 'Virtual Tours' },
    { id: 'property_management', label: 'Property Management' },
    { id: 'other', label: 'Other' },
  ],
  creative: [
    { id: 'portfolio', label: 'Portfolio Site' },
    { id: 'brand_identity', label: 'Brand Identity' },
    { id: 'content_platform', label: 'Content Platform' },
    { id: 'collaboration', label: 'Collaboration Tool' },
    { id: 'other', label: 'Other' },
  ],
  other: [
    { id: 'web_app', label: 'Web Application' },
    { id: 'mobile_app', label: 'Mobile App' },
    { id: 'ai_automation', label: 'AI / Automation' },
    { id: 'consulting', label: 'Consulting' },
    { id: 'design', label: 'Design Project' },
    { id: 'other', label: 'Other' },
  ],
};

export const BUDGET_RANGES: SelectionOption[] = [
  { id: 'under_5k', label: 'Under $5K' },
  { id: '5k_15k', label: '$5K – $15K' },
  { id: '15k_50k', label: '$15K – $50K' },
  { id: 'over_50k', label: '$50K+' },
  { id: 'not_sure', label: 'Not Sure' },
];

export const TIMELINE_OPTIONS: SelectionOption[] = [
  { id: '1_2_weeks', label: '1–2 Weeks' },
  { id: '3_4_weeks', label: '3–4 Weeks' },
  { id: '1_3_months', label: '1–3 Months' },
  { id: '3_plus_months', label: '3+ Months' },
  { id: 'flexible', label: 'Flexible' },
];

/**
 * Compile wizard selections into a notes string for the AI generation endpoint.
 * This matches the format expected by /api/generate-proposal.
 */
export function compileWizardNotes(data: {
  industry: string | null;
  projectType: string | null;
  budgetRange: string | null;
  timeline: string | null;
  description: string;
}): string {
  const industryLabel = INDUSTRIES.find((i) => i.id === data.industry)?.label || data.industry || '';
  const projectLabel =
    (data.industry && PROJECT_TYPES[data.industry]?.find((p) => p.id === data.projectType)?.label) ||
    data.projectType ||
    '';
  const budgetLabel = BUDGET_RANGES.find((b) => b.id === data.budgetRange)?.label || '';
  const timelineLabel = TIMELINE_OPTIONS.find((t) => t.id === data.timeline)?.label || '';

  return [
    industryLabel && `INDUSTRY: ${industryLabel}`,
    projectLabel && `PROJECT TYPE: ${projectLabel}`,
    data.description && `DESCRIPTION: ${data.description}`,
    budgetLabel && `BUDGET RANGE: ${budgetLabel}`,
    timelineLabel && `TIMELINE: ${timelineLabel}`,
  ]
    .filter(Boolean)
    .join('\n');
}
