export type Language = 'mr' | 'hi' | 'en';

export type ComplaintCategory = 
  | 'road' 
  | 'water' 
  | 'electricity' 
  | 'waste' 
  | 'cleanliness' 
  | 'other';

export type PriorityLevel = 'normal' | 'high' | 'urgent';

export type ComplaintStatus = 
  | 'submitted' 
  | 'under_review' 
  | 'in_progress' 
  | 'resolved';

export interface LocationData {
  latitude?: number;
  longitude?: number;
  ward: string;
  landmark: string;
  villageName: string;
}

export interface ComplaintEvent {
  id: string;
  complaintId: string;
  timestamp: string;
  actorName: string;
  actorRole: 'resident' | 'staff' | 'admin' | 'system';
  eventType: 'submitted' | 'reviewed' | 'assigned' | 'status_changed' | 'public_note' | 'internal_note' | 'resolved';
  description: string;
  isPublic: boolean;
}

export interface Complaint {
  id: string; // e.g. #GR250421
  trackingToken: string; // High-entropy token for guest/resident verification
  reporterId: string; // anonymized or resident ID
  reporterName?: string;
  reporterPhone?: string; // Hidden from residents
  villageId: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  title: string;
  description: string;
  ward: string;
  landmark: string;
  location?: LocationData;
  photoUrl?: string;
  resolutionPhotoUrl?: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  assignedDepartment?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  resolutionNote?: string;
  publicUpdates: Array<{
    id: string;
    date: string;
    message: string;
    author: string;
  }>;
  internalNotes?: Array<{
    id: string;
    date: string;
    note: string;
    author: string;
  }>;
  events: ComplaintEvent[];
}

export interface ComplaintDraft {
  id: string;
  category?: ComplaintCategory;
  priority: PriorityLevel;
  title: string;
  description: string;
  ward: string;
  landmark: string;
  location?: LocationData;
  photoDataUrl?: string;
  lastSaved: string;
  isQueuedOffline?: boolean;
  idempotencyKey?: string;
}

export interface Village {
  id: string;
  nameMr: string;
  nameHi: string;
  nameEn: string;
  districtMr: string;
  districtHi: string;
  districtEn: string;
  pincode: string;
  wards: string[];
  departments: string[];
}

export interface Announcement {
  id: string;
  villageId: string;
  titleMr: string;
  titleHi: string;
  titleEn: string;
  contentMr: string;
  contentHi: string;
  contentEn: string;
  imageUrl?: string;
  date: string;
  authorName: string;
  isArchived: boolean;
  priority?: 'normal' | 'important';
}

export interface EmergencyContact {
  id: string;
  villageId: string;
  category: 'health' | 'police' | 'fire' | 'panchayat' | 'electricity' | 'water';
  nameMr: string;
  nameHi: string;
  nameEn: string;
  phone: string;
  availableHours: string;
  isDemoSample: boolean;
}

export interface StaffUser {
  id: string;
  name: string;
  role: 'staff' | 'admin' | 'sarpanch' | 'gram_sevak';
  roleTitleMr: string;
  roleTitleEn: string;
  villageId: string;
  department: string;
  avatarUrl?: string;
}
