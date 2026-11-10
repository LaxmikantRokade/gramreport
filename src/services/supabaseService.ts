// Real Supabase Service Layer for GramReport
// Handles authentication, PostgreSQL data, RLS enforcement, idempotency, and private photo storage
import { supabase, isSupabaseConfigured } from './supabaseClient.ts';
import type { 
  Complaint, 
  ComplaintDraft, 
  StaffUser, 
  ResidentAccount, 
  WardArea, 
  WaterSchedule, 
  VillageUpdate,
  Language,
  PriorityLevel,
  ComplaintCategory,
  ComplaintStatus,
  StaffAuditLog,
  WardAuditLog
} from '../types/index.ts';

export class SupabaseService {
  private static instance: SupabaseService;

  static getInstance(): SupabaseService {
    if (!SupabaseService.instance) {
      SupabaseService.instance = new SupabaseService();
    }
    return SupabaseService.instance;
  }

  // ==========================================
  // AUTHENTICATION & SESSIONS
  // ==========================================

  async getCurrentUser() {
    if (!supabase) return null;
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  }

  // Resident Sign-up with Supabase Auth
  async signUpResident(data: {
    name: string;
    phone: string;
    password: string;
    ward: string;
    villageId: string;
    preferredLanguage: Language;
  }): Promise<{ account?: ResidentAccount; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured' };

    try {
      const cleanPhone = data.phone.replace(/\D/g, '');
      const authEmail = `resident.${cleanPhone}@gramreport.local`;

      // 1. Create auth user in Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: authEmail,
        password: data.password,
        options: {
          data: {
            name: data.name,
            phone: data.phone,
            role: 'resident'
          }
        }
      });

      if (authError || !authData.user) {
        return { error: authError?.message || 'Failed to create resident auth user' };
      }

      // 2. Generate friendly Resident ID (e.g. "GR-U-000108")
      const randomSuffix = Math.floor(100000 + Math.random() * 900000);
      const residentId = `GR-U-${randomSuffix}`;

      // 3. Insert profile into public.residents
      const { data: residentRow, error: profileError } = await supabase
        .from('residents')
        .insert({
          auth_uid: authData.user.id,
          resident_id: residentId,
          name: data.name,
          phone: data.phone,
          preferred_language: data.preferredLanguage,
          ward: data.ward,
          village_id: data.villageId,
          is_verified: false
        })
        .select()
        .single();

      if (profileError) {
        return { error: profileError.message };
      }

      const account: ResidentAccount = {
        id: residentRow.id,
        residentId: residentRow.resident_id,
        authUid: residentRow.auth_uid,
        name: residentRow.name,
        phone: residentRow.phone,
        preferredLanguage: residentRow.preferred_language,
        ward: residentRow.ward,
        villageId: residentRow.village_id,
        createdAt: residentRow.created_at,
        isVerified: residentRow.is_verified
      };

      return { account };
    } catch (err: any) {
      return { error: err.message || 'Error creating resident account' };
    }
  }

  // Resident Sign-in with Supabase Auth
  async signInResident(phoneOrId: string, password: string): Promise<{ account?: ResidentAccount; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured' };

    try {
      const cleanInput = phoneOrId.trim();
      let authEmail = '';

      if (/^\d{10}$/.test(cleanInput.replace(/\D/g, ''))) {
        authEmail = `resident.${cleanInput.replace(/\D/g, '')}@gramreport.local`;
      } else {
        // Find auth user by friendly resident_id
        const { data: profile } = await supabase
          .from('residents')
          .select('phone')
          .eq('resident_id', cleanInput)
          .maybeSingle();

        if (profile?.phone) {
          authEmail = `resident.${profile.phone.replace(/\D/g, '')}@gramreport.local`;
        } else {
          return { error: 'निवासी ID किंवा मोबाईल क्रमांक आढळला नाही.' };
        }
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: password
      });

      if (authError || !authData.user) {
        return { error: authError?.message || 'चुकीचा पासवर्ड किंवा माहिती.' };
      }

      // Fetch resident profile
      const { data: residentRow, error: profileError } = await supabase
        .from('residents')
        .select('*')
        .eq('auth_uid', authData.user.id)
        .single();

      if (profileError || !residentRow) {
        return { error: 'नागरिक प्रोफाइल लोड करता आले नाही.' };
      }

      const account: ResidentAccount = {
        id: residentRow.id,
        residentId: residentRow.resident_id,
        authUid: residentRow.auth_uid,
        name: residentRow.name,
        phone: residentRow.phone,
        preferredLanguage: residentRow.preferred_language,
        ward: residentRow.ward,
        villageId: residentRow.village_id,
        createdAt: residentRow.created_at,
        isVerified: residentRow.is_verified
      };

      return { account };
    } catch (err: any) {
      return { error: err.message || 'Error signing in' };
    }
  }

  // Staff Sign-in
  async signInStaff(staffId: string, passcode: string): Promise<{ staff?: StaffUser; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured' };

    try {
      // In Supabase, staff authentication verifies that staff_users row exists and is active
      const { data: staffRow, error } = await supabase
        .from('staff_users')
        .select('*')
        .eq('staff_id', staffId.trim())
        .maybeSingle();

      if (error || !staffRow) {
        return { error: 'कर्मचारी खाते आढळले नाही.' };
      }

      if (staffRow.is_active === false) {
        return { error: 'हे कर्मचारी खाते निष्क्रिय करण्यात आले आहे. कृपया पंचायत ॲडमिनशी संपर्क साधा.' };
      }

      // Sign in auth user using staff provisioned email
      const staffAuthEmail = `staff.${staffRow.staff_id.toLowerCase().replace(/[^a-z0-9]/g, '')}@gramreport.local`;
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: staffAuthEmail,
        password: passcode
      });

      if (authError) {
        return { error: 'चुकीचा सुरक्षा पासकोड.' };
      }

      const staff: StaffUser = {
        id: staffRow.id,
        staffId: staffRow.staff_id,
        authUid: staffRow.auth_uid,
        name: staffRow.name,
        role: staffRow.role,
        roleTitleMr: staffRow.role === 'panchayat_admin' ? 'ग्रामसेवक / पंचायत अधिकारी' : staffRow.role === 'water_manager' ? 'पाणी व्यवस्थापक' : 'पंचायत कर्मचारी',
        roleTitleEn: staffRow.role === 'panchayat_admin' ? 'Panchayat Admin' : staffRow.role === 'water_manager' ? 'Water Manager' : 'Panchayat Staff',
        villageId: staffRow.village_id,
        department: staffRow.department,
        isActive: staffRow.is_active,
        mustChangePasscode: staffRow.must_change_passcode,
        lastPasscodeResetAt: staffRow.last_passcode_reset_at
      };

      return { staff };
    } catch (err: any) {
      return { error: err.message || 'Error signing in staff' };
    }
  }

  async signOut(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    }
  }

  // ==========================================
  // PRIVATE PHOTO STORAGE
  // ==========================================

  // Upload photo to private Supabase storage bucket `complaint-photos`
  async uploadComplaintPhoto(
    file: File | Blob, 
    fileName: string, 
    complaintId: string
  ): Promise<{ storagePath?: string; error?: string }> {
    if (!supabase) return { error: 'Supabase backend not configured' };

    try {
      const user = await this.getCurrentUser();
      const userPrefix = user?.id || 'anonymous';
      const ext = fileName.split('.').pop() || 'jpg';
      const cleanPath = `${userPrefix}/${complaintId}_${Date.now()}.${ext}`;

      const { data, error } = await supabase.storage
        .from('complaint-photos')
        .upload(cleanPath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type || 'image/jpeg'
        });

      if (error) {
        return { error: error.message };
      }

      return { storagePath: data.path };
    } catch (err: any) {
      return { error: err.message || 'Error uploading photo' };
    }
  }

  // Obtain short-lived signed URL for private complaint photo (valid for 1 hour)
  async getSignedPhotoUrl(storagePath: string): Promise<string | null> {
    if (!supabase || !storagePath) return null;

    try {
      const { data, error } = await supabase.storage
        .from('complaint-photos')
        .createSignedUrl(storagePath, 3600); // 1 hour expiration

      if (error || !data?.signedUrl) {
        return null;
      }

      return data.signedUrl;
    } catch {
      return null;
    }
  }

  // ==========================================
  // COMPLAINTS (ONLINE & IDEMPOTENCY)
  // ==========================================

  async createComplaintOnline(data: {
    villageId: string;
    category: ComplaintCategory;
    priority: PriorityLevel;
    title: string;
    description: string;
    ward: string;
    landmark: string;
    location?: Complaint['location'];
    photoFile?: File;
    photoDataUrl?: string;
    reporterName?: string;
    reporterPhone?: string;
    idempotencyKey?: string;
  }): Promise<{ complaint?: Complaint; isDuplicate?: boolean; error?: string }> {
    if (!supabase) return { error: 'Supabase backend not configured' };

    try {
      const user = await this.getCurrentUser();
      const idempotencyKey = data.idempotencyKey || `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      // 1. Idempotency Check: Prevent duplicate complaint on retry
      const { data: existing } = await supabase
        .from('complaints')
        .select('*')
        .eq('client_submission_id', idempotencyKey)
        .maybeSingle();

      if (existing) {
        const mapped = await this.mapComplaintRowToModel(existing);
        return { complaint: mapped, isDuplicate: true };
      }

      // Generate friendly IDs
      const nextNum = 250422 + Math.floor(Math.random() * 800);
      const newId = `#GR${nextNum}`;
      const tokenPart = Math.floor(1000 + Math.random() * 9000);
      const trackingToken = `TRK-${tokenPart}-${nextNum % 1000}`;

      // 2. Upload photo if provided
      let photoStoragePath: string | undefined;
      if (data.photoFile) {
        const uploadRes = await this.uploadComplaintPhoto(data.photoFile, data.photoFile.name, newId);
        if (uploadRes.storagePath) {
          photoStoragePath = uploadRes.storagePath;
        }
      }

      // 3. Insert complaint record into Supabase PostgreSQL
      const { data: insertedRow, error: insertError } = await supabase
        .from('complaints')
        .insert({
          id: newId,
          client_submission_id: idempotencyKey,
          tracking_token: trackingToken,
          reporter_auth_uid: user?.id || null,
          reporter_name: data.reporterName || 'नागरिक',
          reporter_phone: data.reporterPhone || null,
          village_id: data.villageId,
          category: data.category,
          priority: data.priority,
          title: data.title,
          description: data.description,
          ward: data.ward,
          landmark: data.landmark,
          latitude: data.location?.latitude || null,
          longitude: data.location?.longitude || null,
          photo_storage_bucket: 'complaint-photos',
          photo_storage_path: photoStoragePath || null,
          status: 'submitted'
        })
        .select()
        .single();

      if (insertError) {
        return { error: insertError.message };
      }

      // 4. Record initial status event
      await supabase.from('complaint_status_events').insert({
        complaint_id: newId,
        event_type: 'submitted',
        actor_name: data.reporterName || 'नागरिक',
        actor_role: user ? 'resident' : 'guest',
        description: 'तक्रार यशस्वीरित्या नोंदवली गेली.',
        is_public: true
      });

      // 5. Record attachment metadata if photo was attached
      if (photoStoragePath && data.photoFile) {
        await supabase.from('complaint_attachments').insert({
          complaint_id: newId,
          storage_bucket: 'complaint-photos',
          storage_path: photoStoragePath,
          file_name: data.photoFile.name,
          file_size_bytes: data.photoFile.size,
          mime_type: data.photoFile.type || 'image/jpeg',
          uploader_auth_uid: user?.id || null,
          is_resolution_photo: false
        });
      }

      const mapped = await this.mapComplaintRowToModel(insertedRow);
      return { complaint: mapped, isDuplicate: false };
    } catch (err: any) {
      return { error: err.message || 'Error submitting complaint to Supabase' };
    }
  }

  // Fetch resident's own complaints (RLS enforces reporter_auth_uid = auth.uid())
  async fetchResidentComplaints(villageId?: string): Promise<Complaint[]> {
    if (!supabase) return [];

    try {
      let query = supabase.from('complaints').select('*').order('created_at', { ascending: false });
      if (villageId) {
        query = query.eq('village_id', villageId);
      }

      const { data, error } = await query;
      if (error || !data) return [];

      const results = await Promise.all(data.map(row => this.mapComplaintRowToModel(row)));
      return results;
    } catch {
      return [];
    }
  }

  // Fetch village complaints for authorized staff
  async fetchStaffComplaints(villageId: string): Promise<Complaint[]> {
    if (!supabase) return [];

    try {
      const { data, error } = await supabase
        .from('complaints')
        .select('*')
        .eq('village_id', villageId)
        .order('created_at', { ascending: false });

      if (error || !data) return [];

      const results = await Promise.all(data.map(row => this.mapComplaintRowToModel(row)));
      return results;
    } catch {
      return [];
    }
  }

  // Map Supabase database row to frontend Complaint model
  private async mapComplaintRowToModel(row: any): Promise<Complaint> {
    // Obtain short-lived signed URL for private photo if exists
    let signedPhotoUrl: string | undefined;
    if (row.photo_storage_path) {
      signedPhotoUrl = (await this.getSignedPhotoUrl(row.photo_storage_path)) || undefined;
    }

    return {
      id: row.id,
      trackingToken: row.tracking_token,
      reporterId: row.reporter_auth_uid || 'guest',
      reporterName: row.reporter_name,
      reporterPhone: row.reporter_phone,
      villageId: row.village_id,
      category: row.category,
      priority: row.priority,
      title: row.title,
      description: row.description,
      ward: row.ward,
      landmark: row.landmark,
      location: (row.latitude && row.longitude) ? {
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        ward: row.ward,
        landmark: row.landmark,
        villageName: row.village_id
      } : undefined,
      photoUrl: signedPhotoUrl || row.photo_url || undefined,
      resolutionPhotoUrl: row.resolution_photo_url || undefined,
      status: row.status,
      assignedDepartment: row.assigned_department,
      assignedStaffId: row.assigned_staff_id,
      assignedStaffName: row.assigned_staff_name,
      resolutionNote: row.resolution_note,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      publicUpdates: [],
      internalNotes: [],
      events: []
    };
  }

  // ==========================================
  // WARDS & AREAS
  // ==========================================

  async fetchActiveWards(villageId: string): Promise<WardArea[]> {
    if (!supabase) return [];

    try {
      const { data, error } = await supabase
        .from('wards')
        .select('*')
        .eq('village_id', villageId)
        .eq('is_active', true)
        .order('code', { ascending: true });

      if (error || !data) return [];
      return data.map(w => ({
        id: w.id,
        villageId: w.village_id,
        code: w.code,
        nameMr: w.name_mr,
        nameHi: w.name_hi,
        nameEn: w.name_en,
        fullNameMr: w.full_name_mr,
        fullNameHi: w.full_name_hi,
        fullNameEn: w.full_name_en,
        isActive: w.is_active,
        createdAt: w.created_at,
        updatedAt: w.updated_at
      }));
    } catch {
      return [];
    }
  }

  // ==========================================
  // WATER SCHEDULES & VILLAGE UPDATES
  // ==========================================

  async fetchWaterSchedules(villageId: string): Promise<WaterSchedule[]> {
    if (!supabase) return [];

    try {
      const { data, error } = await supabase
        .from('water_schedules')
        .select('*')
        .eq('village_id', villageId)
        .order('date', { ascending: true });

      if (error || !data) return [];
      return data.map(s => ({
        id: s.id,
        villageId: s.village_id,
        title: s.title,
        ward: s.ward,
        date: s.date,
        startTime: s.start_time,
        endTime: s.end_time,
        status: s.status,
        recurrence: s.recurrence,
        message: s.message,
        reasonForChange: s.reason_for_change,
        estimatedRestorationTime: s.estimated_restoration_time,
        pressureLevel: s.pressure_level,
        isPublished: s.is_published,
        publishedBy: s.published_by,
        createdAt: s.created_at,
        updatedAt: s.updated_at,
        changeHistory: []
      }));
    } catch {
      return [];
    }
  }

  async fetchVillageUpdates(villageId: string): Promise<VillageUpdate[]> {
    if (!supabase) return [];

    try {
      const { data, error } = await supabase
        .from('village_updates')
        .select('*')
        .eq('village_id', villageId)
        .order('published_at', { ascending: false });

      if (error || !data) return [];
      return data.map(u => ({
        id: u.id,
        villageId: u.village_id,
        type: u.type,
        titleMr: u.title_mr,
        titleHi: u.title_hi || '',
        titleEn: u.title_en || '',
        contentMr: u.content_mr,
        contentHi: u.content_hi || '',
        contentEn: u.content_en || '',
        ward: u.ward,
        date: u.date,
        timeRange: u.time_range,
        statusTextMr: 'माहिती',
        statusTextHi: 'जानकारी',
        statusTextEn: 'Information',
        statusTone: u.status_tone || 'info',
        isUrgent: u.is_urgent,
        relatedWaterScheduleId: u.related_water_schedule_id,
        authorName: u.author_name,
        authorRole: u.author_role,
        publishedAt: u.published_at,
        isPublished: u.is_published
      }));
    } catch {
      return [];
    }
  }
}

export const supabaseService = SupabaseService.getInstance();
