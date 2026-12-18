// Real Supabase Service Layer for GramReport
// Handles authentication, PostgreSQL data, RLS enforcement, idempotency, and private photo storage
import { supabase, isSupabaseConfigured } from './supabaseClient.ts';
import { generateIdempotencyKey, generateTrackingToken, isSecureTrackingToken } from './ids.ts';
import {
  formatPublicTimelineDate,
  mapPublicComplaintRow,
  normalizePublicActorRole,
  normalizePublicCategory,
  normalizePublicEventType,
  normalizePublicPriority,
  normalizePublicStatus
} from './publicTracking.ts';
import { parseDataUrl, base64ByteLength } from './images.ts';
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
  // Security guard: When live SMS/OTP gateway is not configured, we do not fabricate
  // email aliases or treat unverified passcodes as verified phone accounts.
  async signUpResident(data: {
    name: string;
    phone: string;
    password: string;
    ward: string;
    villageId: string;
    preferredLanguage: Language;
  }): Promise<{ account?: ResidentAccount; error?: string; isSmsNotConfigured?: boolean }> {
    return { 
      error: 'थेट एसएमएस गेटवे (SMS OTP Gateway) अद्याप कॉन्फिगर केलेला नाही. अनधिकृत किंवा अपडताळित खाती टाळण्यासाठी थेट उत्पादन नोंदणी मर्यादित आहे. कृपया स्थानिक चाचणी/डेमो खात्याचा वापर करा.',
      isSmsNotConfigured: true 
    };
  }

  // Resident Sign-in with Supabase Auth
  async signInResident(phoneOrId: string, password: string): Promise<{ account?: ResidentAccount; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured' };

    try {
      const cleanInput = phoneOrId.trim();
      let authEmail = '';

      if (/^\d{10}$/.test(cleanInput.replace(/\D/g, ''))) {
        authEmail = `resident.${cleanInput.replace(/\D/g, '')}@gramreport.org`;
      } else {
        // Find auth user by friendly resident_id
        const { data: profile } = await supabase
          .from('residents')
          .select('phone')
          .eq('resident_id', cleanInput)
          .maybeSingle();

        if (profile?.phone) {
          authEmail = `resident.${profile.phone.replace(/\D/g, '')}@gramreport.org`;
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
      // Authenticate first. The previous implementation read staff_users with
      // the anon key before login, which both leaked account existence and
      // could never succeed once RLS was enabled (only staff may read the
      // directory).
      const normalizedId = staffId.trim();
      if (!normalizedId || !passcode) {
        return { error: 'कृपया कर्मचारी ID व सुरक्षा पासकोड प्रविष्ट करा.' };
      }

      const staffAuthEmail = `staff.${normalizedId.toLowerCase().replace(/[^a-z0-9]/g, '')}@gramreport.org`;
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: staffAuthEmail,
        password: passcode
      });

      if (authError || !authData.user) {
        return { error: 'चुकीचा कर्मचारी ID किंवा सुरक्षा पासकोड.' };
      }

      // Read the caller's own row after authentication (RLS: staff directory).
      const { data: staffRow, error } = await supabase
        .from('staff_users')
        .select('*')
        .eq('auth_uid', authData.user.id)
        .maybeSingle();

      if (error || !staffRow) {
        await supabase.auth.signOut();
        return { error: 'कर्मचारी खाते आढळले नाही.' };
      }

      if (staffRow.is_active === false) {
        await supabase.auth.signOut();
        return { error: 'हे कर्मचारी खाते निष्क्रिय करण्यात आले आहे. कृपया पंचायत ॲडमिनशी संपर्क साधा.' };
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

  /**
   * Guest submission through the M2b Edge Function. Anonymous direct INSERT
   * is denied by RLS, so the function validates the payload, rate-limits the
   * client and writes the complaint atomically with the service role.
   */
  private async submitGuestComplaint(data: {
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

    const idempotencyKey =
      data.idempotencyKey || `IDEM-${Date.now()}-${generateTrackingToken().slice(4)}`;

    let photoDataUrl = data.photoDataUrl || '';
    if (!photoDataUrl && data.photoFile) {
      const converted = await this.fileToDataUrl(data.photoFile);
      if (converted) photoDataUrl = converted;
    }

    let photoBase64: string | undefined;
    let photoMimeType: string | undefined;
    let photoFileName: string | undefined;

    if (photoDataUrl) {
      const parsed = parseDataUrl(photoDataUrl);
      if (parsed && base64ByteLength(parsed.base64) <= 2_000_000) {
        photoBase64 = parsed.base64;
        photoMimeType = parsed.mimeType;
        photoFileName = data.photoFile?.name || 'complaint.jpg';
      }
    }

    const body = {
      villageId: data.villageId,
      category: data.category,
      priority: data.priority,
      title: data.title,
      description: data.description,
      ward: data.ward,
      landmark: data.landmark || '',
      latitude: data.location?.latitude,
      longitude: data.location?.longitude,
      reporterName: data.reporterName,
      reporterPhone: data.reporterPhone,
      idempotencyKey,
      photoBase64,
      photoMimeType,
      photoFileName
    };

    try {
      const { data: result, error } = await supabase.functions.invoke(
        'submit-guest-complaint',
        { body }
      );

      if (error) {
        const status = this.functionErrorStatus(error);
        const code = await this.functionErrorCode(error);

        if (status === 404) return { error: 'GUEST_SUBMISSION_NOT_DEPLOYED' };
        if (status === 429 || code === 'RATE_LIMITED') return { error: 'RATE_LIMITED' };
        if (status === 422 || code === 'VALIDATION_FAILED' || code === 'INVALID_SUBMISSION') {
          return { error: 'INVALID_SUBMISSION' };
        }
        if (status === 409 || code === 'IDEMPOTENCY_CONFLICT') {
          return { error: 'IDEMPOTENCY_CONFLICT' };
        }
        return { error: 'GUEST_SUBMISSION_FAILED' };
      }

      const row = (result as any)?.complaint;
      if (!row || typeof row.id !== 'string' || typeof row.trackingToken !== 'string') {
        return { error: 'GUEST_SUBMISSION_FAILED' };
      }

      return {
        complaint: {
          id: row.id,
          trackingToken: row.trackingToken,
          idempotencyKey,
          reporterId: 'guest',
          reporterName: row.reporterName || data.reporterName || 'नागरिक (Guest)',
          reporterPhone: row.reporterPhone || data.reporterPhone,
          villageId: row.villageId,
          category: normalizePublicCategory(row.category),
          priority: normalizePublicPriority(row.priority),
          title: row.title,
          description: row.description,
          ward: row.ward,
          landmark: row.landmark || '',
          location: {
            ward: row.ward,
            landmark: row.landmark || '',
            villageName: row.villageId
          },
          status: normalizePublicStatus(row.status),
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          publicUpdates: [],
          events: [
            {
              id: `${row.id}-submitted`,
              complaintId: row.id,
              timestamp: row.createdAt,
              actorName: row.reporterName || 'नागरिक',
              actorRole: 'resident',
              eventType: 'submitted',
              description: 'तक्रार यशस्वीरित्या नोंदवली गेली.',
              isPublic: true
            }
          ]
        },
        isDuplicate: Boolean((result as any)?.isDuplicate)
      };
    } catch {
      return { error: 'GUEST_SUBMISSION_FAILED' };
    }
  }

  private fileToDataUrl(file: File): Promise<string | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  private functionErrorStatus(error: unknown): number | null {
    const context = (error as { context?: { status?: number } })?.context;
    return typeof context?.status === 'number' ? context.status : null;
  }

  private async functionErrorCode(error: unknown): Promise<string | null> {
    const context = (error as { context?: Response })?.context;
    if (!context || typeof context.json !== 'function') return null;
    try {
      const body = await context.json();
      return typeof body?.error === 'string' ? body.error : null;
    } catch {
      return null;
    }
  }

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

      // Signed-out visitors must not use a direct table INSERT: RLS denies it
      // by design. The Edge Function is the only guest write path.
      if (!user) {
        return await this.submitGuestComplaint(data);
      }

      const idempotencyKey = data.idempotencyKey || generateIdempotencyKey('SUB');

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

      // Friendly id for pre-M1 environments. M1's trigger replaces both the id
      // and the token server-side; the token here is already 128-bit so a
      // pre-M1 environment does not fall back to a guessable value.
      const nextNum = 250422 + Math.floor(Math.random() * 800);
      const newId = `#GR${nextNum}`;
      const trackingToken = generateTrackingToken();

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
        // A concurrent retry can win the unique(client_submission_id) race
        // after the pre-check above. Treat it as success, not as an error.
        if ((insertError as { code?: string }).code === '23505') {
          const { data: duplicateRow } = await supabase
            .from('complaints')
            .select('*')
            .eq('client_submission_id', idempotencyKey)
            .maybeSingle();

          if (duplicateRow) {
            return { complaint: await this.mapComplaintRowToModel(duplicateRow), isDuplicate: true };
          }
        }

        // Do not leave an orphaned photo in private storage.
        if (photoStoragePath) {
          await supabase.storage.from('complaint-photos').remove([photoStoragePath]);
        }

        return { error: insertError.message };
      }

      // M1 transition fix: the database is the single authority for complaint ids.
      // M1's BEFORE INSERT trigger discards any client-supplied id, so child rows
      // must always reference the id returned by the server, never the locally
      // generated `newId`. Before M1 the server echoes the same value, so
      // behaviour is unchanged for existing environments.
      //
      // Treat the returned id as untrusted: a missing or malformed value must
      // abort the child inserts instead of silently writing incorrect FKs.
      const returnedComplaintId = insertedRow?.id;
      if (
        typeof returnedComplaintId !== 'string' ||
        !/^#GR[0-9]{6,}$/.test(returnedComplaintId)
      ) {
        return { error: 'तक्रार नोंदवली गेली, परंतु सर्व्हरकडून वैध संदर्भ मिळाला नाही. कृपया पुन्हा प्रयत्न करा.' };
      }

      const serverComplaintId: string = returnedComplaintId;

      // 4. Record initial status event
      await supabase.from('complaint_status_events').insert({
        complaint_id: serverComplaintId,
        event_type: 'submitted',
        actor_name: data.reporterName || 'नागरिक',
        actor_role: user ? 'resident' : 'guest',
        description: 'तक्रार यशस्वीरित्या नोंदवली गेली.',
        is_public: true
      });

      // 5. Record attachment metadata if photo was attached
      if (photoStoragePath && data.photoFile) {
        await supabase.from('complaint_attachments').insert({
          complaint_id: serverComplaintId,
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
  async fetchResidentComplaints(villageId?: string): Promise<Complaint[] | null> {
    if (!supabase) return null;

    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return null;

      let query = supabase
        .from('complaints')
        .select('*')
        .eq('reporter_auth_uid', auth.user.id)
        .order('created_at', { ascending: false });
      if (villageId) {
        query = query.eq('village_id', villageId);
      }

      const { data, error } = await query;
      if (error || !data) return null;

      const mapped = await this.mapComplaintRows(data);
      return this.hydrateComplaintRelations(mapped, false);
    } catch {
      return null;
    }
  }

  // Fetch village complaints for authorized staff
  async fetchStaffComplaints(villageId: string): Promise<Complaint[] | null> {
    if (!supabase) return null;

    try {
      const { data, error } = await supabase
        .from('complaints')
        .select('*')
        .eq('village_id', villageId)
        .order('created_at', { ascending: false });

      if (error || !data) return null;

      const mapped = await this.mapComplaintRows(data);
      return this.hydrateComplaintRelations(mapped, true);
    } catch {
      return null;
    }
  }

  // ==========================================
  // STAFF WRITES
  // ==========================================

  /**
   * Persist a staff update to the live backend. Authorization is enforced by
   * RLS (`is_staff(village_id)`), and the caller's own staff row is read first
   * so the audit trail uses server-verified identity, not a client value.
   */
  async updateComplaintOnline(
    complaintId: string,
    updates: {
      status?: ComplaintStatus;
      assignedDepartment?: string;
      publicMessage?: string;
      internalNote?: string;
      resolutionNote?: string;
      resolutionPhotoUrl?: string;
    }
  ): Promise<{ complaint?: Complaint; error?: string }> {
    if (!supabase) return { error: 'Supabase backend not configured' };

    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return { error: 'कृपया पुन्हा लॉगिन करा.' };

      const { data: staffRow, error: staffError } = await supabase
        .from('staff_users')
        .select('*')
        .eq('auth_uid', auth.user.id)
        .maybeSingle();

      if (staffError || !staffRow || staffRow.is_active === false) {
        return { error: 'कर्मचारी खाते सक्रिय नाही.' };
      }

      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString()
      };

      if (updates.status) patch.status = updates.status;
      if (updates.assignedDepartment) {
        patch.assigned_department = updates.assignedDepartment;
        patch.assigned_staff_id = staffRow.staff_id;
        patch.assigned_staff_name = staffRow.name;
      }
      if (updates.resolutionNote) patch.resolution_note = updates.resolutionNote;

      // Resolution photo: upload the data URL to the private bucket and store
      // only the path. The bucket is never public.
      let resolutionPhotoPath: string | null = null;
      let resolutionPhotoSize = 0;
      let resolutionPhotoMime = 'image/jpeg';
      if (
        updates.resolutionPhotoUrl &&
        updates.resolutionPhotoUrl.startsWith('data:image/')
      ) {
        const blobResponse = await fetch(updates.resolutionPhotoUrl);
        const blob = await blobResponse.blob();
        if (blob.size > 5 * 1024 * 1024) {
          return { error: 'रिझोल्यूशन फोटो ५ MB पेक्षा मोठा आहे.' };
        }
        const mime = blob.type || 'image/jpeg';
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
          return { error: 'फोटोचा प्रकार समर्थित नाही.' };
        }
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        resolutionPhotoPath = `${auth.user.id}/${complaintId}_resolution_${Date.now()}.${ext}`;
        resolutionPhotoSize = blob.size;
        resolutionPhotoMime = mime;

        const { error: uploadError } = await supabase.storage
          .from('complaint-photos')
          .upload(resolutionPhotoPath, blob, {
            cacheControl: '3600',
            upsert: false,
            contentType: mime
          });

        if (uploadError) return { error: uploadError.message };
        patch.resolution_photo_storage_path = resolutionPhotoPath;
      }

      const { data: row, error: updateError } = await supabase
        .from('complaints')
        .update(patch)
        .eq('id', complaintId)
        .select('*')
        .single();

      if (updateError || !row) {
        if (resolutionPhotoPath) {
          await supabase.storage.from('complaint-photos').remove([resolutionPhotoPath]);
        }
        return { error: updateError?.message || 'तक्रार अद्ययावत करता आली नाही.' };
      }

      const events: Array<Record<string, unknown>> = [];
      const actorRole =
        staffRow.role === 'panchayat_admin'
          ? 'panchayat_admin'
          : staffRow.role === 'water_manager'
          ? 'water_manager'
          : 'panchayat_staff';

      if (updates.status) {
        events.push({
          complaint_id: complaintId,
          event_type: updates.status === 'resolved' ? 'resolved' : 'status_changed',
          actor_name: staffRow.name,
          actor_role: actorRole,
          description: `स्थिती बदल: ${updates.status}`,
          is_public: true
        });
      }

      if (updates.assignedDepartment) {
        events.push({
          complaint_id: complaintId,
          event_type: 'assigned',
          actor_name: staffRow.name,
          actor_role: actorRole,
          description: `तक्रार सोपवली: ${updates.assignedDepartment}`,
          is_public: true
        });
      }

      if (updates.publicMessage && updates.publicMessage.trim()) {
        const message = updates.publicMessage.trim();
        events.push({
          complaint_id: complaintId,
          event_type: 'public_note',
          actor_name: staffRow.name,
          actor_role: actorRole,
          description: message,
          is_public: true
        });

        const { error: publicError } = await supabase
          .from('complaint_public_updates')
          .insert({
            complaint_id: complaintId,
            author_name: staffRow.name,
            message
          });
        if (publicError) return { error: publicError.message };
      }

      if (updates.internalNote && updates.internalNote.trim()) {
        const note = updates.internalNote.trim();
        events.push({
          complaint_id: complaintId,
          event_type: 'internal_note',
          actor_name: staffRow.name,
          actor_role: actorRole,
          description: note,
          is_public: false
        });

        const { error: noteError } = await supabase
          .from('complaint_internal_notes')
          .insert({
            complaint_id: complaintId,
            author_name: staffRow.name,
            author_staff_id: staffRow.staff_id,
            note
          });
        if (noteError) return { error: noteError.message };
      }

      if (events.length > 0) {
        const { error: eventError } = await supabase
          .from('complaint_status_events')
          .insert(events);
        if (eventError) return { error: eventError.message };
      }

      if (resolutionPhotoPath) {
        const { error: attachmentError } = await supabase
          .from('complaint_attachments')
          .insert({
            complaint_id: complaintId,
            storage_bucket: 'complaint-photos',
            storage_path: resolutionPhotoPath,
            file_name: resolutionPhotoPath.split('/').pop() || 'resolution.jpg',
            file_size_bytes: resolutionPhotoSize,
            mime_type: resolutionPhotoMime,
            uploader_auth_uid: auth.user.id,
            is_resolution_photo: true
          });
        if (attachmentError) {
          return { error: attachmentError.message };
        }
      }

      const mapped = await this.mapComplaintRowToModel(row);
      const [hydrated] = await this.hydrateComplaintRelations([mapped], true);
      return { complaint: hydrated };
    } catch (err: any) {
      return { error: err?.message || 'तक्रार अद्ययावत करताना त्रुटी आली.' };
    }
  }

  // ==========================================
  // PUBLIC TRACKING (M2 RPCs)
  // ==========================================

  /**
   * Token-only public lookup. The token is sent in the RPC body, never in a
   * URL. An invalid/unknown token returns `notFound`, not an error, so the
   * caller cannot use the response as a token oracle.
   */
  async getPublicComplaintByToken(token: string): Promise<{
    complaint?: Complaint;
    notFound?: boolean;
    error?: string;
  }> {
    if (!supabase) return { error: 'Supabase backend is not configured' };

    const trimmed = token.trim();
    const cleanToken = /^trk-[0-9a-f]{32}$/i.test(trimmed)
      ? `TRK-${trimmed.slice(4).toLowerCase()}`
      : trimmed;
    if (!isSecureTrackingToken(cleanToken)) {
      return { notFound: true };
    }

    try {
      const { data, error } = await supabase.rpc('get_public_complaint', {
        p_token: cleanToken
      });

      if (error) {
        if (this.isMissingRpcError(error)) {
          return { error: 'M2_PUBLIC_TRACKING_NOT_INSTALLED' };
        }
        if (error.code === 'PT429' || error.message?.includes('PT429') || error.message?.toLowerCase().includes('rate limit')) {
          return { error: 'RATE_LIMITED' };
        }
        return { error: error.message };
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return { notFound: true };

      const { data: timelineData, error: timelineError } = await supabase.rpc(
        'get_public_timeline',
        { p_token: cleanToken }
      );

      if (timelineError && !this.isMissingRpcError(timelineError)) {
        return { error: timelineError.message };
      }

      const timeline = Array.isArray(timelineData) ? timelineData : [];
      return { complaint: mapPublicComplaintRow(row, timeline, cleanToken) };
    } catch (err: any) {
      return { error: err?.message || 'Error looking up complaint' };
    }
  }

  private isMissingRpcError(error: { code?: string; message?: string }): boolean {
    const message = (error.message || '').toLowerCase();
    return (
      error.code === 'PGRST202' ||
      error.code === '42883' ||
      message.includes('could not find the function')
    );
  }

  // Map Supabase database row to frontend Complaint model
  private async mapComplaintRowToModel(row: any): Promise<Complaint> {
    const signedPhotoUrl = row.photo_storage_path
      ? (await this.getSignedPhotoUrl(row.photo_storage_path)) || undefined
      : undefined;
    return this.mapComplaintRow(row, signedPhotoUrl);
  }

  /**
   * Batch mapping avoids one signed-URL request per complaint. Photo URLs are
   * short-lived and never stored in the database.
   */
  private async mapComplaintRows(rows: any[]): Promise<Complaint[]> {
    const paths = Array.from(
      new Set(
        rows
          .map((row) => row.photo_storage_path)
          .filter((path): path is string => typeof path === 'string' && path.length > 0)
      )
    );
    const signedUrls = await this.getSignedPhotoUrls(paths);
    return rows.map((row) =>
      this.mapComplaintRow(row, row.photo_storage_path ? signedUrls.get(row.photo_storage_path) : undefined)
    );
  }

  private mapComplaintRow(row: any, signedPhotoUrl?: string): Complaint {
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

  private async getSignedPhotoUrls(paths: string[]): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (!supabase || paths.length === 0) return result;

    try {
      const { data, error } = await supabase.storage
        .from('complaint-photos')
        .createSignedUrls(paths, 3600);

      if (error || !data) return result;
      for (const entry of data) {
        if (entry.signedUrl && entry.path) {
          result.set(entry.path, entry.signedUrl);
        }
      }
    } catch {
      // Photo URLs are optional; the complaint still renders without one.
    }
    return result;
  }

  /**
   * Attach the timeline tables that the list queries do not join. RLS still
   * decides which rows are visible, so this is safe for both roles.
   */
  private async hydrateComplaintRelations(
    complaints: Complaint[],
    includeInternalNotes: boolean
  ): Promise<Complaint[]> {
    if (!supabase || complaints.length === 0) return complaints;

    const byId = new Map(complaints.map((complaint) => [complaint.id, complaint]));
    const ids = Array.from(byId.keys());

    // Keep PostgREST URLs bounded for large villages.
    const chunks: string[][] = [];
    for (let index = 0; index < ids.length; index += 100) {
      chunks.push(ids.slice(index, index + 100));
    }

    await Promise.all(
      chunks.map(async (chunk) => {
        const [eventsRes, updatesRes, notesRes] = await Promise.all([
          supabase!
            .from('complaint_status_events')
            .select('*')
            .in('complaint_id', chunk)
            .order('timestamp', { ascending: true }),
          supabase!
            .from('complaint_public_updates')
            .select('*')
            .in('complaint_id', chunk)
            .order('created_at', { ascending: true }),
          includeInternalNotes
            ? supabase!
                .from('complaint_internal_notes')
                .select('*')
                .in('complaint_id', chunk)
                .order('created_at', { ascending: true })
            : Promise.resolve({ data: [], error: null } as const)
        ]);

        for (const row of eventsRes.data || []) {
          const complaint = byId.get(row.complaint_id);
          if (!complaint) continue;
          complaint.events.push({
            id: String(row.id),
            complaintId: row.complaint_id,
            timestamp: row.timestamp || row.created_at || new Date().toISOString(),
            actorName: row.actor_name || 'Gram Panchayat',
            actorRole: normalizePublicActorRole(row.actor_role),
            eventType: normalizePublicEventType(row.event_type),
            description: row.description || '',
            isPublic: row.is_public !== false
          });
        }

        for (const row of updatesRes.data || []) {
          const complaint = byId.get(row.complaint_id);
          if (!complaint) continue;
          complaint.publicUpdates.push({
            id: String(row.id),
            date: formatPublicTimelineDate(row.created_at),
            message: row.message || '',
            author: row.author_name || 'Gram Panchayat'
          });
        }

        for (const row of (notesRes.data as any[]) || []) {
          const complaint = byId.get(row.complaint_id);
          if (!complaint) continue;
          complaint.internalNotes = complaint.internalNotes || [];
          complaint.internalNotes.push({
            id: String(row.id),
            date: formatPublicTimelineDate(row.created_at),
            note: row.note || '',
            author: row.author_name || 'Gram Panchayat'
          });
        }
      })
    );

    return complaints;
  }

  // ==========================================
  // WARDS & AREAS
  // ==========================================

  async fetchActiveWards(villageId: string): Promise<WardArea[] | null> {
    if (!supabase) return null;

    try {
      const { data, error } = await supabase
        .from('wards')
        .select('*')
        .eq('village_id', villageId)
        .eq('is_active', true)
        .order('code', { ascending: true });

      if (error || !data) return null;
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
      return null;
    }
  }

  // ==========================================
  // WATER SCHEDULES & VILLAGE UPDATES
  // ==========================================

  async fetchWaterSchedules(villageId: string): Promise<WaterSchedule[] | null> {
    if (!supabase) return null;

    try {
      const { data, error } = await supabase
        .from('water_schedules')
        .select('*')
        .eq('village_id', villageId)
        .order('date', { ascending: true });

      if (error || !data) return null;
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
      return null;
    }
  }

  async fetchVillageUpdates(villageId: string): Promise<VillageUpdate[] | null> {
    if (!supabase) return null;

    try {
      const { data, error } = await supabase
        .from('village_updates')
        .select('*')
        .eq('village_id', villageId)
        .order('published_at', { ascending: false });

      if (error || !data) return null;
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
      return null;
    }
  }

  // ==========================================
  // M3: ADMIN STAFF DIRECTORY & PROVISIONING
  // ==========================================

  private mapStaffRow(row: any): StaffUser {
    return {
      id: row.id,
      staffId: row.staff_id,
      authUid: row.auth_uid,
      name: row.name,
      role: row.role,
      roleTitleMr:
        row.role === 'panchayat_admin'
          ? 'ग्रामसेवक / पंचायत अधिकारी'
          : row.role === 'water_manager'
            ? 'पाणी व्यवस्थापक'
            : 'पंचायत कर्मचारी',
      roleTitleEn:
        row.role === 'panchayat_admin'
          ? 'Panchayat Admin'
          : row.role === 'water_manager'
            ? 'Water Manager'
            : 'Panchayat Staff',
      villageId: row.village_id,
      department: row.department,
      isActive: row.is_active !== false,
      mustChangePasscode: Boolean(row.must_change_passcode),
      lastPasscodeResetAt: row.last_passcode_reset_at ?? undefined
    };
  }

  private async extractFunctionError(error: any, fallback: string): Promise<string> {
    if (!error) return fallback;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const parsed = await ctx.json();
        if (parsed && typeof parsed.message === 'string') return parsed.message;
      }
    } catch {
      // Ignore unparseable body
    }
    return error.message || fallback;
  }

  async fetchStaffDirectory(villageId: string): Promise<{ staff: StaffUser[]; error?: string }> {
    if (!supabase) return { staff: [], error: 'Supabase backend is not configured.' };
    try {
      const { data, error } = await supabase
        .from('staff_users')
        .select('*')
        .eq('village_id', villageId)
        .order('created_at', { ascending: true });
      if (error || !data) {
        return { staff: [], error: error?.message || 'Could not load staff directory.' };
      }
      return { staff: data.map((row) => this.mapStaffRow(row)) };
    } catch (err: any) {
      return { staff: [], error: err?.message || 'Could not load staff directory.' };
    }
  }

  async fetchStaffAuditLogs(villageId: string): Promise<StaffAuditLog[]> {
    if (!supabase) return [];
    try {
      const { data, error } = await supabase
        .from('staff_audit_logs')
        .select('*')
        .eq('village_id', villageId)
        .order('timestamp', { ascending: false })
        .limit(100);
      if (error || !data) return [];
      return data.map((row: any) => ({
        id: row.id,
        villageId: row.village_id,
        actorStaffId: row.actor_staff_id,
        actorName: row.actor_name,
        targetStaffId: row.target_staff_id,
        targetName: row.target_name,
        action: row.action,
        details: row.details,
        timestamp: row.timestamp
      }));
    } catch {
      return [];
    }
  }

  async provisionStaffOnline(input: {
    villageId: string;
    name: string;
    role: 'panchayat_admin' | 'panchayat_staff' | 'water_manager';
    department: string;
  }): Promise<{ staff?: StaffUser; temporaryPasscode?: string; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured.' };
    const { data, error } = await supabase.functions.invoke('admin-staff-provisioning', {
      body: {
        action: 'create',
        villageId: input.villageId,
        name: input.name,
        role: input.role,
        department: input.department
      }
    });
    if (error) {
      return { error: await this.extractFunctionError(error, 'Could not provision staff account.') };
    }
    return {
      staff: data?.staff,
      temporaryPasscode: data?.temporaryPasscode
    };
  }

  async updateStaffOnline(input: {
    villageId: string;
    targetId: string;
    name: string;
    role: 'panchayat_admin' | 'panchayat_staff' | 'water_manager';
    department: string;
    isActive?: boolean;
  }): Promise<{ staff?: StaffUser; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured.' };
    const { data, error } = await supabase.functions.invoke('admin-staff-provisioning', {
      body: {
        action: 'update',
        villageId: input.villageId,
        targetId: input.targetId,
        name: input.name,
        role: input.role,
        department: input.department,
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      }
    });
    if (error) {
      return { error: await this.extractFunctionError(error, 'Could not update staff account.') };
    }
    return { staff: data?.staff };
  }

  async resetStaffPasscodeOnline(
    villageId: string,
    targetId: string
  ): Promise<{ staff?: StaffUser; temporaryPasscode?: string; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured.' };
    const { data, error } = await supabase.functions.invoke('admin-staff-provisioning', {
      body: {
        action: 'reset_passcode',
        villageId,
        targetId
      }
    });
    if (error) {
      return { error: await this.extractFunctionError(error, 'Could not reset passcode.') };
    }
    return {
      staff: data?.staff,
      temporaryPasscode: data?.temporaryPasscode
    };
  }

  // ==========================================
  // M4: PROFILE UPDATE (RESIDENT & STAFF)
  // ==========================================

  async updateResidentProfileOnline(input: {
    name: string;
    ward: string;
    preferredLanguage: Language;
  }): Promise<{ account?: ResidentAccount; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured.' };
    const { data, error } = await supabase.functions.invoke('update-profile', {
      body: {
        accountType: 'resident',
        name: input.name,
        ward: input.ward,
        preferredLanguage: input.preferredLanguage
      }
    });
    if (error) {
      return { error: await this.extractFunctionError(error, 'Could not update resident profile.') };
    }
    return { account: data?.resident };
  }

  async updateStaffProfileOnline(input: {
    name?: string;
    currentPasscode?: string;
    newPasscode?: string;
  }): Promise<{ staff?: StaffUser; error?: string }> {
    if (!supabase) return { error: 'Supabase backend is not configured.' };
    const { data, error } = await supabase.functions.invoke('update-profile', {
      body: {
        accountType: 'staff',
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.currentPasscode !== undefined ? { currentPasscode: input.currentPasscode } : {}),
        ...(input.newPasscode !== undefined ? { newPasscode: input.newPasscode } : {})
      }
    });
    if (error) {
      return { error: await this.extractFunctionError(error, 'Could not update staff profile.') };
    }
    return { staff: data?.staff };
  }
}

export const supabaseService = SupabaseService.getInstance();
