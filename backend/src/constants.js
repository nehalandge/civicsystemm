export const roles = ['citizen', 'admin', 'department_officer', 'field_worker', 'operations_lead', 'auditor'];
export const categories = ['Roads & Potholes', 'Stormwater & Drainage', 'Streetlights', 'Solid Waste'];
export const departments = ['Stormwater & Drainage', 'Roads & Engineering', 'Electrical / Streetlights', 'Solid Waste Management'];
export const wards = ['Ward 14 · Dharampeth', 'Ward 18 · Sitabuldi', 'Ward 22 · Sadar', 'Ward 09 · Civil Lines'];
export const priorities = ['High — safety hazard', 'Normal — standard queue', 'Low — minor maintenance'];
export const statuses = ['submitted', 'under_triage', 'info_requested', 'assigned', 'in_progress', 'pending_verification', 'resolved', 'rejected', 'withdrawn'];
export const transitions = {
  submitted: ['under_triage', 'assigned', 'info_requested', 'rejected', 'withdrawn'],
  under_triage: ['assigned', 'info_requested', 'rejected', 'withdrawn'],
  info_requested: ['under_triage', 'assigned', 'rejected', 'withdrawn'],
  assigned: ['in_progress', 'assigned', 'withdrawn'],
  in_progress: ['pending_verification', 'assigned'],
  pending_verification: ['resolved', 'in_progress'],
  resolved: ['under_triage'], rejected: [], withdrawn: [],
};
export const categoryDepartment = {
  'Roads & Potholes': 'Roads & Engineering',
  'Stormwater & Drainage': 'Stormwater & Drainage',
  Streetlights: 'Electrical / Streetlights',
  'Solid Waste': 'Solid Waste Management',
};
