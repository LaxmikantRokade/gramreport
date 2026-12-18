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
  idempotencyKey?: string; // Local/offline deduplication key (never used as a tracking token)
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
  villageId?: string;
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
  reporterId?: string;
  reporterName?: string;
  reporterPhone?: string;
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
  taluka?: string;
  state?: string;
  officeAddressMr?: string;
  officePhone?: string;
  sarpanchNameMr?: string;
  gramSevakNameMr?: string;
  wards: string[];
  departments: string[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VillageAuditLog {
  id: string;
  timestamp: string; // ISO
  actorStaffId: string;
  actorName: string;
  villageId: string;
  villageNameMr: string;
  action: 'created' | 'updated' | 'deactivated' | 'activated';
  details: string;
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

export type WaterScheduleStatus = 'scheduled' | 'live' | 'delayed' | 'cancelled' | 'completed';

export type VillageUpdateType = 
  | 'water_supply'       // Regular or rescheduled water supply
  | 'water_delayed'      // Delay notice with reason and estimated resumption
  | 'water_cancelled'    // Cancellation notice with reason
  | 'maintenance'        // Pipeline, valve or pump maintenance notice
  | 'general';           // General Gram Panchayat official announcement

export interface WaterScheduleChangeAudit {
  id: string;
  timestamp: string; // ISO string in Asia/Kolkata context
  changedBy: string; // Staff name & role
  action: 'created' | 'rescheduled' | 'delayed' | 'cancelled' | 'status_update' | 'edited';
  summary: string;
  previousStatus?: WaterScheduleStatus;
  newStatus?: WaterScheduleStatus;
  reason?: string;
}

export interface WaterSchedule {
  id: string;
  villageId: string;
  title: string;
  ward: string; // Specific ward or "संपूर्ण गाव (Entire Village)"
  date: string; // YYYY-MM-DD
  startTime: string; // e.g. "06:30"
  endTime: string; // e.g. "08:30"
  status: WaterScheduleStatus;
  recurrence?: 'none' | 'daily' | 'alternate' | 'weekdays';
  message: string;
  reasonForChange?: string;
  estimatedRestorationTime?: string; // for delayed/cancelled
  pressureLevel?: 'normal' | 'low' | 'high';
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  publishedBy: string;
  changeHistory: WaterScheduleChangeAudit[];
}

export interface VillageUpdate {
  id: string;
  villageId: string;
  type: VillageUpdateType;
  titleMr: string;
  titleHi: string;
  titleEn: string;
  contentMr: string;
  contentHi: string;
  contentEn: string;
  ward: string;
  date: string;
  timeRange?: string; // e.g. "सकाळी ०६:३० ते ०८:३०"
  statusTextMr: string;
  statusTextHi: string;
  statusTextEn: string;
  statusTone: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  isUrgent?: boolean;
  relatedWaterScheduleId?: string;
  authorName: string;
  authorRole: string;
  publishedAt: string; // ISO
  isPublished: boolean;
}

export interface StaffUser {
  id: string; // internal id e.g. 'staff-01'
  staffId: string; // friendly identifier e.g. 'GP-S-00010'
  authUid?: string; // private immutable authentication identifier
  name: string;
  role: 'panchayat_admin' | 'panchayat_staff' | 'water_manager' | 'sarpanch' | 'gram_sevak' | 'staff' | 'admin';
  roleTitleMr: string;
  roleTitleEn: string;
  villageId: string;
  department: string;
  avatarUrl?: string;
  provisionedBy?: string;
  provisionedAt?: string;
  isActive: boolean;
  passcodeHash?: string;
  mustChangePasscode?: boolean;
  lastPasscodeResetAt?: string;
  lastPasscodeResetBy?: string;
}

export interface StaffAuditLog {
  id: string;
  timestamp: string; // ISO
  actorStaffId: string;
  actorName: string;
  targetStaffId: string;
  targetName: string;
  action: 'created' | 'updated' | 'deactivated' | 'activated' | 'passcode_reset';
  details: string;
}

export interface WardArea {
  id: string; // e.g. "ward-shirur-01"
  villageId: string;
  code: string; // e.g. "वॉर्ड १"
  nameMr: string; // e.g. "बाजारपेठ"
  nameHi?: string; // e.g. "बाजार"
  nameEn?: string; // e.g. "Market Area"
  fullNameMr: string; // e.g. "वॉर्ड १: बाजारपेठ"
  fullNameHi: string;
  fullNameEn: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WardAuditLog {
  id: string;
  timestamp: string;
  actorStaffId: string;
  actorName: string;
  wardId: string;
  wardFullName: string;
  action: 'created' | 'renamed' | 'deactivated' | 'activated';
  details: string;
}

export interface ResidentAccount {
  authUid: string; // private immutable authentication key (UUID)
  residentId: string; // user-friendly format e.g. "GR-U-000108"
  name: string;
  phone: string; // e.g. "9822012345"
  preferredLanguage: Language;
  ward: string;
  villageId: string;
  createdAt: string;
  passwordHash?: string; // local demo passcode
  isVerified: boolean; // false unless confirmed via real SMS/OTP gateway
  isDemoAccount?: boolean;
  verificationStatus?: 'unverified_demo' | 'phone_otp_verified' | 'pending_sms';
}

export interface AuthSession {
  userType: 'resident' | 'staff' | 'guest';
  resident?: ResidentAccount;
  staff?: StaffUser;
  token?: string;
}
