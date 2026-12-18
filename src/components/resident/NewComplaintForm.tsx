import React, { useState, useEffect, useRef } from 'react';
import { 
  ComplaintCategory, 
  PriorityLevel, 
  Language, 
  Village, 
  ComplaintDraft,
  Complaint
} from '../../types';
import { translations } from '../../i18n/translations';
import { storage } from '../../services/storage';
import { submitComplaint } from '../../services/complaintAdapters';
import { isStrictLiveMode, isSupabaseConfigured } from '../../services/supabaseClient';
import { supabaseService } from '../../services/supabaseService';
import { generateIdempotencyKey } from '../../services/ids';
import { prepareImageForUpload } from '../../services/images';
import { 
  Milestone, 
  Droplets, 
  Zap, 
  Trash2, 
  Sparkles, 
  MoreHorizontal, 
  Camera, 
  Image as ImageIcon,
  X, 
  MapPin, 
  Save, 
  Send, 
  Info, 
  AlertCircle,
  CheckCircle2,
  Navigation,
  RefreshCw
} from 'lucide-react';

interface NewComplaintFormProps {
  lang: Language;
  village: Village;
  isOnline: boolean;
  onSuccess: (complaint: Complaint, isOfflineQueued: boolean) => void;
  onCancel: () => void;
}

export const NewComplaintForm: React.FC<NewComplaintFormProps> = ({
  lang,
  village,
  isOnline,
  onSuccess,
  onCancel
}) => {
  const t = translations[lang];

  // Form State
  const [liveWards, setLiveWards] = useState<string[] | null>(null);
  const demoActiveWards = isStrictLiveMode ? [] : storage.getActiveWardNames(village.id, lang);
  const activeWards = isStrictLiveMode
    ? liveWards !== null
      ? liveWards
      : village.wards || []
    : demoActiveWards;
  const [category, setCategory] = useState<ComplaintCategory>('road');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ward, setWard] = useState(activeWards[0] || '');
  const [landmark, setLandmark] = useState('');
  
  // Media State & Input Refs
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Location State
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationCoordinates, setLocationCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [locationName, setLocationName] = useState('ग्रामपंचायत रस्ता, ' + village.nameMr);

  // Draft / Status state
  const [draftSavedToast, setDraftSavedToast] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // One key per form session. Retrying the same complaint (network error,
  // double tap, offline replay) must reuse it so the server can deduplicate.
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey('IDEM'));

  // Load existing draft if present
  useEffect(() => {
    const existingDraft = storage.getDraft();
    if (existingDraft) {
      if (existingDraft.idempotencyKey) idempotencyKeyRef.current = existingDraft.idempotencyKey;
      if (existingDraft.category) setCategory(existingDraft.category);
      if (existingDraft.priority) setPriority(existingDraft.priority);
      if (existingDraft.title) setTitle(existingDraft.title);
      if (existingDraft.description) setDescription(existingDraft.description);
      if (existingDraft.ward) setWard(existingDraft.ward);
      if (existingDraft.landmark) setLandmark(existingDraft.landmark);
      if (existingDraft.photoDataUrl) setPhotoUrl(existingDraft.photoDataUrl);
      if (existingDraft.location?.latitude && existingDraft.location?.longitude) {
        setLocationCoordinates({
          lat: existingDraft.location.latitude,
          lng: existingDraft.location.longitude
        });
        setLocationName(existingDraft.location.landmark || locationName);
      }
    }
  }, []);

  // Load Admin-managed active wards from Supabase when configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    supabaseService.fetchActiveWards(village.id).then((wards) => {
      if (cancelled || !wards) return;
      const names = wards.map((w) =>
        lang === 'mr'
          ? w.fullNameMr
          : lang === 'hi'
          ? w.fullNameHi || w.fullNameMr
          : w.fullNameEn || w.fullNameMr
      );
      setLiveWards(names);
      if (names.length > 0 && (!ward || !names.includes(ward))) {
        setWard(names[0]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [village.id, lang]);

  // Category Configuration
  const categoryTiles: Array<{ id: ComplaintCategory; icon: any; color: string }> = [
    { id: 'road', icon: Milestone, color: 'text-emerald-700 bg-emerald-50' },
    { id: 'water', icon: Droplets, color: 'text-blue-700 bg-blue-50' },
    { id: 'electricity', icon: Zap, color: 'text-amber-700 bg-amber-50' },
    { id: 'waste', icon: Trash2, color: 'text-stone-700 bg-stone-50' },
    { id: 'cleanliness', icon: Sparkles, color: 'text-teal-700 bg-teal-50' },
    { id: 'other', icon: MoreHorizontal, color: 'text-slate-700 bg-slate-50' }
  ];

  // Save Draft
  const handleSaveDraft = () => {
    const currentResident = storage.getCurrentResident();
    const draft: ComplaintDraft = {
      id: `draft-${Date.now()}`,
      villageId: village.id,
      category,
      priority,
      title,
      description,
      ward,
      landmark,
      location: locationCoordinates ? {
        latitude: locationCoordinates.lat,
        longitude: locationCoordinates.lng,
        ward,
        landmark: locationName,
        villageName: village.id
      } : undefined,
      photoDataUrl: photoUrl || undefined,
      reporterId: currentResident?.authUid,
      reporterName: currentResident?.name,
      reporterPhone: currentResident?.phone,
      idempotencyKey: idempotencyKeyRef.current,
      lastSaved: new Date().toISOString()
    };
    storage.saveDraft(draft);
    setDraftSavedToast(true);
    setTimeout(() => setDraftSavedToast(false), 3000);
  };

  // Validate and process selected image file locally without uploading before submission
  const processSelectedFile = async (file: File) => {
    setPhotoError(null);

    // 1. Validate file size (max 5MB)
    const MAX_SIZE_BYTES = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      setPhotoError(t.errPhotoSize);
      return;
    }

    // 2. Validate file type
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    const hasValidMime = file.type ? file.type.startsWith('image/') : false;
    const hasValidExt = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);

    if (!hasValidMime && !hasValidExt) {
      setPhotoError(t.errPhotoType);
      return;
    }

    setSelectedPhotoFile(file);

    // 3. Downscale/re-encode for preview, offline storage and guest upload.
    //    A raw phone photo is too large for localStorage and for the Edge
    //    Function request limit once base64-encoded.
    const prepared = await prepareImageForUpload(file);
    if (!prepared.ok) {
      setSelectedPhotoFile(null);
      setPhotoError(
        prepared.error === 'too_large' ? t.errPhotoSize : t.errPhotoType
      );
      return;
    }

    setPhotoUrl(prepared.image.dataUrl);
    setPhotoError(null);
  };

  // Separate actions: Camera vs Gallery
  const handleTriggerCamera = () => {
    setPhotoError(null);
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
      cameraInputRef.current.click();
    }
  };

  const handleTriggerGallery = () => {
    setPhotoError(null);
    if (galleryInputRef.current) {
      galleryInputRef.current.value = '';
      galleryInputRef.current.click();
    }
  };

  // Quick preset photos for demo testing
  const setPresetPhoto = (url: string) => {
    setPhotoError(null);
    setPhotoUrl(url);
  };

  // Location handler (optional GPS)
  const handleDetectLocation = () => {
    setIsDetectingLocation(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocationCoordinates({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
          setLocationName(`${village.nameMr}, वॉर्ड ${ward.slice(0, 7)} (GPS)`);
          setIsDetectingLocation(false);
        },
        () => {
          // Graceful fallback for simulator / permission denied
          setLocationCoordinates({
            lat: 18.8256,
            lng: 74.3789
          });
          setLocationName(`ग्रामपंचायत रस्ता, गावकूडी (${ward})`);
          setIsDetectingLocation(false);
        },
        { timeout: 5000 }
      );
    } else {
      setLocationCoordinates({ lat: 18.8256, lng: 74.3789 });
      setIsDetectingLocation(false);
    }
  };

  // Validation & Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    const errors: Record<string, string> = {};

    if (!category) errors.category = t.valCategoryRequired;
    if (!title || title.trim().length < 5) errors.title = t.valTitleRequired;
    if (!description || description.trim().length < 10) errors.desc = t.valDescRequired;
    if (!ward) errors.ward = t.valWardRequired;

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setIsSubmitting(true);

    const currentResident = storage.getCurrentResident();
    const idempotencyKey = idempotencyKeyRef.current;

    const complaintData = {
      villageId: village.id,
      category,
      priority,
      title: title.trim(),
      description: description.trim(),
      ward,
      landmark: landmark.trim() || locationName,
      location: locationCoordinates ? {
        latitude: locationCoordinates.lat,
        longitude: locationCoordinates.lng,
        ward,
        landmark: locationName,
        villageName: village.nameMr
      } : undefined,
      photoFile: selectedPhotoFile || undefined,
      photoUrl: photoUrl || undefined,
      photoDataUrl: photoUrl || undefined,
      reporterId: currentResident?.authUid,
      reporterName: currentResident?.name,
      reporterPhone: currentResident?.phone,
      idempotencyKey
    };

    // A queued complaint has no server reference or tracking token yet.
    // Showing a fabricated `OFFLINE-1234` token would be misleading.
    const buildQueuedComplaint = (): Complaint => ({
      id: 'QUEUED-LOCAL',
      trackingToken: '',
      idempotencyKey,
      reporterId: currentResident?.authUid || 'guest',
      reporterName: currentResident?.name,
      reporterPhone: currentResident?.phone,
      villageId: village.id,
      category,
      priority,
      title: title.trim(),
      description: description.trim(),
      ward,
      landmark: landmark.trim() || locationName,
      status: 'submitted',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      publicUpdates: [],
      events: []
    });

    const queueForLater = () => {
      const offlineDraft: ComplaintDraft = {
        id: `queue-${Date.now()}`,
        ...complaintData,
        photoDataUrl: photoUrl || undefined,
        lastSaved: new Date().toISOString(),
        isQueuedOffline: true,
        idempotencyKey
      };
      return storage.queueOfflineComplaint(offlineDraft);
    };

    const storageFullMessage =
      lang === 'mr'
        ? 'फोनची साठवण क्षमता भरली आहे. कृपया काही जुनी तक्रार/फोटो काढून पुन्हा प्रयत्न करा. आपला मजकूर अजूनही या फॉर्ममध्ये सुरक्षित आहे.'
        : lang === 'hi'
        ? 'फ़ोन का स्टोरेज भर गया है। कृपया कुछ पुरानी शिकायत/फ़ोटो हटाकर फिर प्रयास करें। आपका टेक्स्ट अभी भी इस फ़ॉर्म में सुरक्षित है।'
        : 'Device storage is full. Remove an old draft/photo and try again. Your text is still in this form.';

    if (!isOnline) {
      const queued = queueForLater();
      setIsSubmitting(false);
      if (!queued.queued) {
        setSubmitError(storageFullMessage);
        return;
      }
      onSuccess(buildQueuedComplaint(), true);
      return;
    }

    // Online submission via typed backend adapter (never silently falls back to demo in live mode)
    submitComplaint(complaintData)
      .then((result) => {
        setIsSubmitting(false);
        if (result.status === 'SUBMITTED') {
          onSuccess(result.complaint, false);
          return;
        }

        // Non-retryable / unconfigured errors must NOT be queued offline as pending retries.
        if (result.status === 'NOT_CONFIGURED') {
          const notConfiguredMessages: Record<string, { mr: string; hi: string; en: string }> = {
            GUEST_ENDPOINT_NOT_DEPLOYED: {
              mr: 'अतिथी तक्रार सेवा अद्याप सर्व्हरवर उपलब्ध नाही. कृपया पंचायतशी संपर्क साधा.',
              hi: 'अतिथि शिकायत सेवा अभी सर्वर पर उपलब्ध नहीं है। कृपया पंचायत से संपर्क करें।',
              en: 'Guest submission is not available on the server yet. Please contact the Panchayat.'
            },
            BACKEND_NOT_CONFIGURED: {
              mr: 'थेट सर्व्हर कॉन्फिगरेशन अपूर्ण आहे (NOT_CONFIGURED). डेमो मोडमध्ये स्विच केलेले नाही.',
              hi: 'लाइव सर्वर कॉन्फ़िगरेशन अधूरा है (NOT_CONFIGURED)। डेमो मोड पर स्विच नहीं किया गया है।',
              en: 'Live backend is not configured (NOT_CONFIGURED). Demo fallback is disabled.'
            },
            INVALID_DATA_SOURCE: {
              mr: 'अवैध डेटा स्रोत सेटिंग (VITE_DATA_SOURCE). कृपया व्यवस्थापकाशी संपर्क साधा.',
              hi: 'अमान्य डेटा स्रोत सेटिंग (VITE_DATA_SOURCE)। कृपया व्यवस्थापक से संपर्क करें।',
              en: 'Invalid data source configuration (VITE_DATA_SOURCE). Please contact the administrator.'
            }
          };
          const chosen = notConfiguredMessages[result.code] || notConfiguredMessages.BACKEND_NOT_CONFIGURED;
          setSubmitError(chosen[lang] || chosen.en);
          return;
        }

        const nonRetryableMessages: Partial<Record<typeof result.status, { mr: string; hi: string; en: string }>> = {
          VALIDATION_ERROR: {
            mr: 'तक्रारीतील काही माहिती अयोग्य आहे. कृपया तपशील तपासून पुन्हा प्रयत्न करा.',
            hi: 'शिकायत की कुछ जानकारी अमान्य है। कृपया विवरण जांचकर पुनः प्रयास करें।',
            en: 'Some complaint details are invalid. Please review them and try again.'
          },
          RATE_LIMITED: {
            mr: 'खूप जास्त तक्रारी पाठवल्या गेल्या. कृपया काही मिनिटांनी पुन्हा प्रयत्न करा.',
            hi: 'बहुत अधिक शिकायतें भेजी गईं। कृपया कुछ मिनटों बाद पुनः प्रयास करें।',
            en: 'Too many submissions. Please wait a few minutes and try again.'
          },
          IDEMPOTENCY_CONFLICT: {
            mr: 'ही तक्रार आधीच नोंदवली गेली आहे. कृपया तक्रार ट्रॅक करा.',
            hi: 'यह शिकायत पहले ही दर्ज है। कृपया शिकायत ट्रैक करें।',
            en: 'This complaint was already submitted. Please use tracking instead.'
          }
        };
        const nonRetryable = nonRetryableMessages[result.status];
        if (nonRetryable) {
          setSubmitError(nonRetryable[lang] || nonRetryable.en);
          return;
        }

        // Never drop user input on a transient server/network failure: queue it and let
        // the offline sync retry with the same idempotency key.
        const queued = queueForLater();
        if (!queued.queued) {
          setSubmitError(storageFullMessage);
          return;
        }
        setSubmitError(
          lang === 'mr'
            ? 'सर्व्हर त्रुटी: तक्रार ऑफलाइन रांगेत सुरक्षित सेव्ह केली आहे. इंटरनेट परत आल्यावर आपोआप पाठवली जाईल.'
            : lang === 'hi'
            ? 'सर्वर त्रुटि: शिकायत ऑफ़लाइन कतार में सुरक्षित सहेजी गई है। इंटरनेट लौटने पर स्वतः भेज दी जाएगी।'
            : 'Server error: the complaint was saved to the offline queue and will retry automatically.'
        );
        onSuccess(buildQueuedComplaint(), true);
      })
      .catch((err) => {
        setIsSubmitting(false);
        const queued = queueForLater();
        if (!queued.queued) {
          setSubmitError(storageFullMessage);
          return;
        }
        setSubmitError(
          lang === 'mr'
            ? `तक्रार ऑफलाइन रांगेत सेव्ह झाली (${err?.message || 'network error'}).`
            : `Complaint saved to the offline queue (${err?.message || 'network error'}).`
        );
        onSuccess(buildQueuedComplaint(), true);
      });
  };

  return (
    <div className="max-w-md mx-auto sm:max-w-xl md:max-w-2xl px-4 pt-3 pb-24">
      {/* Top Title Bar */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-black text-[#0F3822] tracking-tight">
            {t.newComplaintTitle}
          </h1>
          <p className="text-xs text-[#64748B]">
            {village.nameMr} • {village.districtMr}
          </p>
        </div>
        <button
          onClick={onCancel}
          className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg border border-slate-200"
        >
          {t.cancel}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. Category Selection - 6 tactile tiles */}
        <div className="card-tactile p-4">
          <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-2.5">
            {t.stepCategory} <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {categoryTiles.map((cat) => {
              const Icon = cat.icon;
              const isSelected = category === cat.id;
              return (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => {
                    setCategory(cat.id);
                    if (validationErrors.category) {
                      setValidationErrors(prev => ({ ...prev, category: '' }));
                    }
                  }}
                  className={`tile-category p-3 flex flex-col items-center justify-center gap-1.5 transition-all text-center ${
                    isSelected ? 'selected ring-2 ring-[#1E834B]' : 'hover:border-slate-300'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${cat.color} ${
                    isSelected ? 'scale-110 shadow-sm' : ''
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className={`text-xs font-bold ${isSelected ? 'text-[#0F3822]' : 'text-slate-700'}`}>
                    {t.categories[cat.id]}
                  </span>
                </button>
              );
            })}
          </div>
          {validationErrors.category && (
            <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              {validationErrors.category}
            </p>
          )}
        </div>

        {/* 2. Priority Radio Selector */}
        <div className="card-tactile p-4">
          <label className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-2">
            {t.stepPriority} <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['normal', 'high', 'urgent'] as PriorityLevel[]).map((p) => {
              const isSelected = priority === p;
              const styles = {
                normal: { dot: 'bg-emerald-500', activeBg: 'bg-emerald-50 border-emerald-500' },
                high: { dot: 'bg-amber-500', activeBg: 'bg-amber-50 border-amber-500' },
                urgent: { dot: 'bg-red-500', activeBg: 'bg-red-50 border-red-500' }
              }[p];

              return (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`py-2 px-2.5 rounded-xl border text-center transition-all flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? `${styles.activeBg} font-bold text-[#0F3822] shadow-sm`
                      : 'border-slate-200 text-slate-700 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${styles.dot}`} />
                  <span className="text-xs">{t.priorities[p]}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#64748B] mt-2 bg-slate-50 p-2 rounded-lg">
            ℹ️ {t.priorityHints[priority]}
          </p>
        </div>

        {/* 3. Title & Description */}
        <div className="card-tactile p-4 space-y-3">
          <div>
            <label htmlFor="complaint-title" className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
              {t.titleLabel} <span className="text-red-500">*</span>
            </label>
            <input
              id="complaint-title"
              type="text"
              value={title}
              aria-invalid={Boolean(validationErrors.title)}
              aria-describedby={validationErrors.title ? 'complaint-title-error' : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                if (validationErrors.title) setValidationErrors(prev => ({ ...prev, title: '' }));
              }}
              placeholder={t.titlePlaceholder}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] ${
                validationErrors.title ? 'border-red-400' : 'border-slate-200'
              }`}
            />
            {validationErrors.title && (
              <p id="complaint-title-error" role="alert" className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {validationErrors.title}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="complaint-description" className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
              {t.descLabel} <span className="text-red-500">*</span>
            </label>
            <textarea
              id="complaint-description"
              rows={3}
              value={description}
              aria-invalid={Boolean(validationErrors.desc)}
              aria-describedby={validationErrors.desc ? 'complaint-description-error' : undefined}
              onChange={(e) => {
                setDescription(e.target.value);
                if (validationErrors.desc) setValidationErrors(prev => ({ ...prev, desc: '' }));
              }}
              placeholder={t.descPlaceholder}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E834B] ${
                validationErrors.desc ? 'border-red-400' : 'border-slate-200'
              }`}
            />
            {validationErrors.desc && (
              <p id="complaint-description-error" role="alert" className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {validationErrors.desc}
              </p>
            )}
          </div>

          {/* Ward Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="complaint-ward" className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                {t.wardLabel} <span className="text-red-500">*</span>
              </label>
              {activeWards.length > 0 ? (
                <select
                  id="complaint-ward"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
                >
                  {activeWards.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              ) : (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
                  {t.noWardsFound}
                </div>
              )}
            </div>
            <div>
              <label htmlFor="complaint-landmark" className="block text-xs font-bold text-[#0F3822] uppercase tracking-wider mb-1.5">
                {t.landmarkLabel}
              </label>
              <input
                id="complaint-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder={t.landmarkPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 bg-[#FDFCFB] focus:outline-none focus:ring-2 focus:ring-[#1E834B]"
              />
            </div>
          </div>
        </div>

        {/* 4. Photo Section with two separate actions: Camera & Gallery */}
        <div className="card-tactile p-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-[#0F3822] uppercase tracking-wider">
              {t.photoTitle}
            </label>
            <span className="text-[10px] text-slate-500 font-medium">
              {t.photoLimitHint}
            </span>
          </div>

          <p className="text-[11px] text-slate-500 mb-3">
            {t.photoHint}
          </p>

          {/* Hidden File Inputs for Camera and Gallery */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processSelectedFile(file);
            }}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) processSelectedFile(file);
            }}
            className="hidden"
          />

          {/* Validation Error Message */}
          {photoError && (
            <div className="mb-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <div className="flex-1">
                <span>{photoError}</span>
              </div>
              <button
                type="button"
                onClick={() => setPhotoError(null)}
                className="text-red-500 hover:text-red-700 text-xs font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {photoUrl ? (
            /* Selected Photo Preview with Replace and Remove Controls */
            <div className="space-y-3 animate-fade-in">
              <div className="relative rounded-2xl overflow-hidden border border-slate-300 w-full aspect-video bg-black/5 shadow-sm">
                <img
                  src={photoUrl}
                  alt="Complaint preview"
                  className="w-full h-full object-cover"
                />

                {/* Remove Button in Top Right */}
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl(null);
                    setSelectedPhotoFile(null);
                    setPhotoError(null);
                  }}
                  title={t.removePhotoBtn}
                  className="absolute top-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-black/75 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-xs shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-300" />
                  <span>{t.removePhotoBtn}</span>
                </button>

                {/* Status Badge: Attached Locally, Uploaded on Submit */}
                <div className="absolute bottom-2.5 left-2.5 bg-[#0F3822]/90 backdrop-blur-xs text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-md border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.photoReadyBadge}</span>
                </div>
              </div>

              {/* Replace Controls */}
              <div className="p-3 bg-[#F8F6F0] rounded-xl border border-[#E3DFC9] space-y-2">
                <span className="text-xs font-bold text-[#0F3822] uppercase tracking-wider block">
                  {t.replacePhotoBtn}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleTriggerCamera}
                    className="py-2.5 px-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#0F3822] text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-98 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#1E834B]" />
                    <span>{t.takePhotoBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerGallery}
                    className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-98 shadow-xs cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-slate-600" />
                    <span>{t.chooseGalleryBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Two Large, Easy-to-Tap Buttons: Camera vs Gallery */
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* 1. Take a Photo (Rear Camera on Mobile / File picker fallback on Desktop) */}
                <button
                  type="button"
                  onClick={handleTriggerCamera}
                  className="p-4 rounded-2xl border-2 border-[#1E834B]/30 hover:border-[#1E834B] bg-[#E8F5E9]/50 hover:bg-[#E8F5E9] text-left transition-all group flex items-center gap-3.5 cursor-pointer shadow-xs active:scale-[0.99] min-h-[58px]"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#0F3822] text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                    <Camera className="w-6 h-6 text-amber-300" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#0F3822] leading-tight">
                      {t.takePhotoBtn}
                    </h4>
                    <span className="text-[10px] sm:text-[11px] text-[#165634] mt-0.5 block">
                      {lang === 'mr'
                        ? 'मागील कॅमेरा उघडून फोटो काढा'
                        : lang === 'hi'
                        ? 'रियर कैमरा खोलकर फोटो लें'
                        : 'Open rear camera to snap photo'}
                    </span>
                  </div>
                </button>

                {/* 2. Choose from Gallery */}
                <button
                  type="button"
                  onClick={handleTriggerGallery}
                  className="p-4 rounded-2xl border-2 border-slate-200 hover:border-[#0F3822]/40 bg-white hover:bg-slate-50 text-left transition-all group flex items-center gap-3.5 cursor-pointer shadow-xs active:scale-[0.99] min-h-[58px]"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform group-hover:bg-[#F1EFEA]">
                    <ImageIcon className="w-6 h-6 text-[#0F3822]" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                      {t.chooseGalleryBtn}
                    </h4>
                    <span className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 block">
                      {lang === 'mr'
                        ? 'फोनच्या गॅलरी / फाइल्समधून निवडा'
                        : lang === 'hi'
                        ? 'फोन की गैलरी या फ़ाइलों से चुनें'
                        : 'Select from device gallery or files'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Camera Fallback & Permission Guidance Notice */}
              <div className="p-2.5 rounded-xl bg-[#F8F6F0] border border-[#E3DFC9] text-[11px] text-slate-600 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-[#1E834B] shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  {t.cameraFallbackNotice}
                </span>
              </div>

              {/* Sample Photo Presets for Quick Testing in Demo Mode only */}
              {!isStrictLiveMode && (
                <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1">
                  <span className="text-[10px] font-bold text-slate-500 shrink-0">
                    {lang === 'mr' ? 'नमुना फोटो:' : lang === 'hi' ? 'नमूना फोटो:' : 'Sample Presets:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPresetPhoto('https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80')}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] text-slate-700 font-medium shrink-0 cursor-pointer"
                  >
                    {t.categories.road}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetPhoto('https://images.unsplash.com/photo-1541888946425-d0fbb186f5f7?auto=format&fit=crop&w=800&q=80')}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] text-slate-700 font-medium shrink-0 cursor-pointer"
                  >
                    {t.categories.water}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetPhoto('https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=80')}
                    className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] text-slate-700 font-medium shrink-0 cursor-pointer"
                  >
                    {t.categories.electricity}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 5. Location Section with explicit explanation */}
        <div className="card-tactile p-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-[#0F3822] uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#1E834B]" />
              <span>{t.locationTitle}</span>
            </label>
            {locationCoordinates && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {t.locationDetected}
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
            {t.locationRequestedExplain}
          </p>

          <div className="p-3 bg-[#F8F6F0] rounded-xl border border-[#E3DFC9] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Navigation className="w-4 h-4 text-[#0F3822] shrink-0" />
              <span className="text-xs font-semibold text-slate-800 truncate">
                {locationName}
              </span>
            </div>
            <button
              type="button"
              disabled={isDetectingLocation}
              onClick={handleDetectLocation}
              className="px-3 py-1.5 rounded-lg bg-[#0F3822] text-white text-xs font-semibold hover:bg-[#165634] active:scale-95 transition-all shrink-0 flex items-center gap-1"
            >
              {isDetectingLocation ? 'शोधत आहे...' : t.detectLocationBtn}
            </button>
          </div>
        </div>

        {/* 6. Offline Draft banner matching visual reference */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-950 to-[#0F3822] text-white flex items-center justify-between gap-3 shadow-sm border border-emerald-800">
          <div>
            <h4 className="text-xs font-bold text-amber-300">
              {t.offlineDraftNotice}
            </h4>
            <p className="text-[11px] text-emerald-100 mt-0.5">
              {t.offlineDraftSub}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-white text-xs font-semibold border border-white/20 shrink-0 flex items-center gap-1 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t.saveDraftBtn}</span>
          </button>
        </div>

        {draftSavedToast && (
          <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold text-center animate-fade-in">
            ✓ {t.draftSavedMsg}
          </div>
        )}

        {/* 7. Action Button: Submit Complaint */}
        <div className="pt-2 space-y-2">
          {submitError && (
            <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary w-full py-3.5 px-4 text-base font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>{t.submittingBtn}</span>
            ) : (
              <>
                <Send className="w-5 h-5 text-amber-300" />
                <span>{t.submitComplaintBtn}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
