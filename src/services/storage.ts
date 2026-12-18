import type { 
  Complaint, 
  ComplaintDraft, 
  Village, 
  VillageAuditLog,
  Announcement, 
  EmergencyContact, 
  StaffUser,
  StaffAuditLog,
  WardArea,
  WardAuditLog,
  ResidentAccount,
  Language,
  ComplaintStatus,
  PriorityLevel,
  WaterSchedule,
  VillageUpdate,
  WaterScheduleStatus,
  WaterScheduleChangeAudit
} from '../types/index.ts';
import { isSupabaseConfigured, isStrictLiveMode } from './supabaseClient.ts';
import { supabaseService } from './supabaseService.ts';
import { generateIdempotencyKey, generateTrackingToken } from './ids.ts';

/**
 * Convert a queued data-URL photo back into a File so live submissions do not
 * silently lose the photo when replaying the offline queue.
 */
export function dataUrlToFile(dataUrl: string, fileName = 'complaint-photo.jpg'): File | undefined {
  if (!dataUrl.startsWith('data:')) return undefined;
  const match = dataUrl.match(/^data:([^;,]+)?(;base64)?,(.*)$/);
  if (!match) return undefined;

  const mime = match[1] || 'image/jpeg';
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || '';

  try {
    const binary = isBase64 ? atob(payload) : decodeURIComponent(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const extension = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
    return new File([bytes], `${fileName.replace(/\.[^.]+$/, '')}.${extension}`, { type: mime });
  } catch {
    return undefined;
  }
}

export const DEMO_VILLAGES: Village[] = [
  {
    id: 'shirur-rural',
    nameMr: 'गावकूडी (शिरूर)',
    nameHi: 'गावकूडी (शिरूर)',
    nameEn: 'Gawkudi (Shirur)',
    districtMr: 'पुणे',
    districtHi: 'पुणे',
    districtEn: 'Pune',
    pincode: '412210',
    taluka: 'शिरूर',
    state: 'महाराष्ट्र',
    officeAddressMr: 'ग्रामपंचायत कार्यालय, मुख्य बाजारपेठ, गावकूडी',
    officePhone: '०२१३८-२२२००१',
    sarpanchNameMr: 'सुनीता पाटील',
    gramSevakNameMr: 'रमेश शिंदे',
    wards: ['वॉर्ड १: बाजारपेठ', 'वॉर्ड २: गावठाण', 'वॉर्ड ३: मारुती गल्ली', 'वॉर्ड ४: स्टेशन रोड', 'वॉर्ड ५: शेतवस्ती'],
    departments: ['देखभाल पथक (Maintenance)', 'पाणीपुरवठा विभाग (Water)', 'विद्युत विभाग (Electrical)', 'आरोग्य व स्वच्छता (Sanitation)', 'प्रशासकीय कक्ष (Admin)'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'ralegan-siddhi',
    nameMr: 'राळेगण सिद्धी',
    nameHi: 'रालेगण सिद्धि',
    nameEn: 'Ralegan Siddhi',
    districtMr: 'अहमदनगर',
    districtHi: 'अहमदनगर',
    districtEn: 'Ahmednagar',
    pincode: '414302',
    taluka: 'पारनेर',
    state: 'महाराष्ट्र',
    officeAddressMr: 'ग्राम सचिवालय, राळेगण सिद्धी',
    officePhone: '०२४८८-२४०२२२',
    sarpanchNameMr: 'अण्णा हजारे / ग्रामसमिती',
    gramSevakNameMr: 'संजय कांबळे',
    wards: ['वॉर्ड १: मुख्य गावठाण', 'वॉर्ड २: जलसंधारण क्षेत्र', 'वॉर्ड ३: आदर्श वस्ती'],
    departments: ['जलसंधारण विभाग', 'ग्राम विकास पथक', 'सौर ऊर्जा विभाग'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'hiware-bazar',
    nameMr: 'हिवरे बाजार',
    nameHi: 'हिवरे बाजार',
    nameEn: 'Hiware Bazar',
    districtMr: 'अहमदनगर',
    districtHi: 'अहमदनगर',
    districtEn: 'Ahmednagar',
    pincode: '414103',
    taluka: 'पारनेर',
    state: 'महाराष्ट्र',
    officeAddressMr: 'ग्रामपंचायत संकुल, हिवरे बाजार',
    officePhone: '०२४८८-२२५१११',
    sarpanchNameMr: 'पोपटराव पवार',
    gramSevakNameMr: 'प्रकाश शिंदे',
    wards: ['वॉर्ड १: पूर्व प्रभाग', 'वॉर्ड २: पश्चिम प्रभाग'],
    departments: ['जल व्यवस्थापन', 'पर्यावरण व स्वच्छता'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  }
];

export const DEMO_STAFF_ACCOUNTS: StaffUser[] = [
  {
    id: 'staff-01',
    staffId: 'GP-S-00010',
    authUid: 'staff-auth-01',
    name: 'रमेश शिंदे (Ramesh Shinde)',
    role: 'panchayat_admin',
    roleTitleMr: 'ग्रामसेवक / पंचायत अधिकारी',
    roleTitleEn: 'Gram Sevak / Panchayat Admin',
    villageId: 'shirur-rural',
    department: 'प्रशासकीय कक्ष (Admin)',
    isActive: true
  },
  {
    id: 'staff-02',
    staffId: 'GP-S-00011',
    authUid: 'staff-auth-02',
    name: 'सुनीता पाटील (Sunita Patil)',
    role: 'panchayat_admin',
    roleTitleMr: 'सरपंच',
    roleTitleEn: 'Village Sarpanch / Admin',
    villageId: 'shirur-rural',
    department: 'ग्रामपंचायत समिती',
    isActive: true
  },
  {
    id: 'staff-03',
    staffId: 'GP-S-00025',
    authUid: 'staff-auth-03',
    name: 'अनिल मोरे (Anil More)',
    role: 'panchayat_staff',
    roleTitleMr: 'देखभाल व दुरुस्ती प्रमुख',
    roleTitleEn: 'Maintenance & Works Staff',
    villageId: 'shirur-rural',
    department: 'देखभाल पथक (Maintenance)',
    isActive: true
  },
  {
    id: 'staff-04',
    staffId: 'GP-S-00042',
    authUid: 'staff-auth-04',
    name: 'गजानन जाधव (Gajanan Jadhav)',
    role: 'water_manager',
    roleTitleMr: 'पाणीपुरवठा व्यवस्थापक',
    roleTitleEn: 'Village Water Supply Manager',
    villageId: 'shirur-rural',
    department: 'पाणीपुरवठा विभाग (Water Supply)',
    isActive: true
  }
];

export const INITIAL_WARDS: WardArea[] = [
  {
    id: 'ward-shirur-01',
    villageId: 'shirur-rural',
    code: 'वॉर्ड १',
    nameMr: 'बाजारपेठ',
    nameHi: 'बाजारपेठ',
    nameEn: 'Market Area',
    fullNameMr: 'वॉर्ड १: बाजारपेठ',
    fullNameHi: 'वॉर्ड १: बाजारपेठ',
    fullNameEn: 'Ward 1: Market Area',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'ward-shirur-02',
    villageId: 'shirur-rural',
    code: 'वॉर्ड २',
    nameMr: 'गावठाण',
    nameHi: 'गांवठाण',
    nameEn: 'Old Village Gaothan',
    fullNameMr: 'वॉर्ड २: गावठाण',
    fullNameHi: 'वॉर्ड २: गांवठाण',
    fullNameEn: 'Ward 2: Gaothan',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'ward-shirur-03',
    villageId: 'shirur-rural',
    code: 'वॉर्ड ३',
    nameMr: 'विठ्ठलवाडी',
    nameHi: 'विट्ठलवाड़ी',
    nameEn: 'Vitthalwadi',
    fullNameMr: 'वॉर्ड ३: विठ्ठलवाडी',
    fullNameHi: 'वॉर्ड ३: विट्ठलवाड़ी',
    fullNameEn: 'Ward 3: Vitthalwadi',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'ward-shirur-04',
    villageId: 'shirur-rural',
    code: 'वॉर्ड ४',
    nameMr: 'स्टेशन रोड',
    nameHi: 'स्टेशन रोड',
    nameEn: 'Station Road',
    fullNameMr: 'वॉर्ड ४: स्टेशन रोड',
    fullNameHi: 'वॉर्ड ४: स्टेशन रोड',
    fullNameEn: 'Ward 4: Station Road',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z'
  }
];

export const INITIAL_RESIDENT_ACCOUNTS: ResidentAccount[] = [
  {
    authUid: 'resident-demo-current',
    residentId: 'GR-U-000108',
    name: 'तुषार कांबळे (Tushar Kamble)',
    phone: '9822012345',
    preferredLanguage: 'mr',
    ward: 'वॉर्ड २: गावठाण',
    villageId: 'shirur-rural',
    createdAt: '2026-04-20T10:00:00Z',
    passwordHash: '1234',
    isVerified: false, // Demo account: unverified phone without live SMS gateway
    isDemoAccount: true,
    verificationStatus: 'unverified_demo'
  }
];

// Curated authentic rural Maharashtra imagery (village streets, roads, water supply, cleanliness)
export const IMAGES = {
  potholeRoad: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80',
  waterSupply: 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f7?auto=format&fit=crop&w=800&q=80',
  wasteCleaning: 'https://images.unsplash.com/photo-1618477461853-cf6ed80faba5?auto=format&fit=crop&w=800&q=80',
  streetLight: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=800&q=80',
  villageCleanDrive: 'https://images.unsplash.com/photo-1584467735871-8e85353a8413?auto=format&fit=crop&w=800&q=80',
  roadRepaired: 'https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=800&q=80',
  villageLandscape: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80'
};

const INITIAL_COMPLAINTS: Complaint[] = [
  {
    id: '#GR250421',
    trackingToken: 'TRK-9821-421',
    reporterId: 'resident-demo-current',
    reporterName: 'तुषार कांबळे (Tushar Kamble)',
    reporterPhone: '+91 98220 12345',
    villageId: 'shirur-rural',
    category: 'road',
    priority: 'high',
    title: 'रस्त्यावरील खड्डे / Road potholes',
    description: 'मुख्य रस्त्यावर अनेक खोल खड्डे पडले आहेत. दुचाकी घसरून अपघात होत असून पावसाचे पाणी साचत आहे.',
    ward: 'वॉर्ड २: गावठाण',
    landmark: 'ग्रामपंचायत रस्ता, गावकूडी',
    location: {
      latitude: 18.8256,
      longitude: 74.3789,
      ward: 'वॉर्ड २: गावठाण',
      landmark: 'ग्रामपंचायत रस्ता, गावकूडी',
      villageName: 'गावकूडी (शिरूर)'
    },
    photoUrl: IMAGES.potholeRoad,
    status: 'in_progress',
    createdAt: '2026-04-21T10:15:00Z',
    updatedAt: '2026-04-22T16:30:00Z',
    assignedDepartment: 'देखभाल पथक (Maintenance)',
    assignedStaffId: 'staff-03',
    assignedStaffName: 'अनिल मोरे (देखभाल प्रमुख)',
    publicUpdates: [
      {
        id: 'pub-01',
        date: '22 Apr, 4:30 PM',
        message: 'स्थळ पाहणी पूर्ण झाली आहे. खडी व डांबर भरण्याचे काम उद्या सकाळी सुरू केले जाईल. / Site inspection completed. Repair work will be started tomorrow.',
        author: 'अनिल मोरे (Anil More)'
      }
    ],
    internalNotes: [
      {
        id: 'int-01',
        date: '21 Apr, 5:00 PM',
        note: 'साहित्य मागविले आहे. सार्वजनिक बांधकाम विभागाशी समन्वय केला. पथकाला काम पूर्ण करण्याचे निर्देश दिले. / Materials requisitioned.',
        author: 'रमेश शिंदे (Gram Sevak)'
      }
    ],
    events: [
      {
        id: 'evt-01',
        complaintId: '#GR250421',
        timestamp: '2026-04-21T10:15:00Z',
        actorName: 'नागरिक (Resident)',
        actorRole: 'resident',
        eventType: 'submitted',
        description: 'तक्रार यशस्वीरित्या नोंदवली गेली.',
        isPublic: true
      },
      {
        id: 'evt-02',
        complaintId: '#GR250421',
        timestamp: '2026-04-22T11:00:00Z',
        actorName: 'रमेश शिंदे (Gram Sevak)',
        actorRole: 'staff',
        eventType: 'reviewed',
        description: 'तक्रारीची पाहणी करून देखभाल पथकाकडे सोपविले.',
        isPublic: true
      },
      {
        id: 'evt-03',
        complaintId: '#GR250421',
        timestamp: '2026-04-22T16:30:00Z',
        actorName: 'अनिल मोरे',
        actorRole: 'staff',
        eventType: 'status_changed',
        description: 'स्थिती: कार्यवाहीत (In Progress). सार्वजनिक अद्यतन जोडले.',
        isPublic: true
      }
    ]
  },
  {
    id: '#GR250398',
    trackingToken: 'TRK-7412-398',
    reporterId: 'resident-demo-current',
    reporterName: 'तुषार कांबळे (Tushar Kamble)',
    reporterPhone: '+91 98220 12345',
    villageId: 'shirur-rural',
    category: 'water',
    priority: 'high',
    title: 'पाणीपुरवठा अनियमित / Water supply issue',
    description: 'गेल्या दोन दिवसांपासून प्रभागात पिण्याच्या पाण्याचा दाब खूप कमी येत आहे.',
    ward: 'वॉर्ड १: बाजारपेठ',
    landmark: 'जुनी पाण्याची टाकीजवळ',
    photoUrl: IMAGES.waterSupply,
    status: 'under_review',
    createdAt: '2026-04-20T09:20:00Z',
    updatedAt: '2026-04-21T14:10:00Z',
    assignedDepartment: 'पाणीपुरवठा विभाग (Water)',
    publicUpdates: [
      {
        id: 'pub-02',
        date: '21 Apr, 2:10 PM',
        message: 'मुख्य व्हॉल्व्ह तपासणीचे काम सुरू आहे. संध्याकाळपर्यंत नियमित पाणी पुरवठा सुरू होईल.',
        author: 'पाणीपुरवठा पथक'
      }
    ],
    internalNotes: [
      {
        id: 'int-02',
        date: '21 Apr, 10:00 AM',
        note: 'पाइपलाइनमध्ये एअर लॉक असल्याचा अंदाज. ऑपरेटरला व्हॉल्व्ह रिलीज करण्यास सांगितले.',
        author: 'रमेश शिंदे (Gram Sevak)'
      }
    ],
    events: [
      {
        id: 'evt-04',
        complaintId: '#GR250398',
        timestamp: '2026-04-20T09:20:00Z',
        actorName: 'नागरिक (Resident)',
        actorRole: 'resident',
        eventType: 'submitted',
        description: 'तक्रार नोंदवली गेली.',
        isPublic: true
      },
      {
        id: 'evt-05',
        complaintId: '#GR250398',
        timestamp: '2026-04-21T14:10:00Z',
        actorName: 'पाणीपुरवठा विभाग',
        actorRole: 'staff',
        eventType: 'reviewed',
        description: 'तक्रार पुनरावलोकनात घेण्यात आली.',
        isPublic: true
      }
    ]
  },
  {
    id: '#GR250417',
    trackingToken: 'TRK-5521-417',
    reporterId: 'resident-other-01',
    reporterName: 'संजय देशमुख',
    villageId: 'shirur-rural',
    category: 'waste',
    priority: 'normal',
    title: 'कचरा व्यवस्थापन / Waste management',
    description: 'कचरा कुंडी भरून कचरा रस्त्यावर पसरला आहे. घंटागाडी दोन दिवसांपासून आलेली नाही.',
    ward: 'वॉर्ड ४: स्टेशन रोड',
    landmark: 'बस स्टॉप मागे',
    photoUrl: IMAGES.wasteCleaning,
    status: 'submitted',
    createdAt: '2026-04-22T08:00:00Z',
    updatedAt: '2026-04-22T08:00:00Z',
    assignedDepartment: 'आरोग्य व स्वच्छता (Sanitation)',
    publicUpdates: [],
    events: [
      {
        id: 'evt-06',
        complaintId: '#GR250417',
        timestamp: '2026-04-22T08:00:00Z',
        actorName: 'नागरिक',
        actorRole: 'resident',
        eventType: 'submitted',
        description: 'तक्रार नोंदवली गेली.',
        isPublic: true
      }
    ]
  },
  {
    id: '#GR250376',
    trackingToken: 'TRK-3319-376',
    reporterId: 'resident-other-02',
    reporterName: 'मीना भोसले',
    villageId: 'shirur-rural',
    category: 'electricity',
    priority: 'urgent',
    title: 'रस्त्यावरील दिवा बंद / Street light not working',
    description: 'मारुती गल्लीतील विजेच्या खांबावरील दिवा बंद असून रात्री अंधार असतो. लोंबकळलेली तार दुरुस्त करणे आवश्यक.',
    ward: 'वॉर्ड ३: मारुती गल्ली',
    landmark: 'मारुती मंदिर चौक',
    photoUrl: IMAGES.streetLight,
    status: 'submitted',
    createdAt: '2026-04-19T18:45:00Z',
    updatedAt: '2026-04-19T18:45:00Z',
    assignedDepartment: 'विद्युत विभाग (Electrical)',
    publicUpdates: [],
    events: [
      {
        id: 'evt-07',
        complaintId: '#GR250376',
        timestamp: '2026-04-19T18:45:00Z',
        actorName: 'नागरिक',
        actorRole: 'resident',
        eventType: 'submitted',
        description: 'तातडीची वीज तक्रार नोंदवली.',
        isPublic: true
      }
    ]
  },
  {
    id: '#GR250210',
    trackingToken: 'TRK-1102-210',
    reporterId: 'resident-demo-current',
    reporterName: 'तुषार कांबळे',
    villageId: 'shirur-rural',
    category: 'cleanliness',
    priority: 'normal',
    title: 'शाळा परिसरातील स्वच्छता / School cleaning',
    description: 'प्राथमिक शाळेसमोरील गवत वाढले असून स्वच्छता करणे गरजेचे होते.',
    ward: 'वॉर्ड २: गावठाण',
    landmark: 'जिल्हा परिषद शाळा',
    photoUrl: IMAGES.wasteCleaning,
    resolutionPhotoUrl: IMAGES.villageLandscape,
    resolutionNote: 'शाळा परिसरातील स्वच्छता पूर्ण करण्यात आली असून कचरा उचलण्यात आला आहे. मुख्याध्यापकांची स्वाक्षरी घेतली.',
    status: 'resolved',
    createdAt: '2026-04-10T11:00:00Z',
    updatedAt: '2026-04-12T15:00:00Z',
    assignedDepartment: 'आरोग्य व स्वच्छता (Sanitation)',
    publicUpdates: [
      {
        id: 'pub-03',
        date: '12 Apr, 3:00 PM',
        message: 'शाळा परिसराची स्वच्छता पूर्ण झाली आहे.',
        author: 'आरोग्य विभाग'
      }
    ],
    events: [
      {
        id: 'evt-08',
        complaintId: '#GR250210',
        timestamp: '2026-04-10T11:00:00Z',
        actorName: 'नागरिक',
        actorRole: 'resident',
        eventType: 'submitted',
        description: 'तक्रार नोंदवली गेली.',
        isPublic: true
      },
      {
        id: 'evt-09',
        complaintId: '#GR250210',
        timestamp: '2026-04-12T15:00:00Z',
        actorName: 'रमेश शिंदे (Gram Sevak)',
        actorRole: 'staff',
        eventType: 'resolved',
        description: 'तक्रार यशस्वीरित्या निकाली काढली.',
        isPublic: true
      }
    ]
  }
];

const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-01',
    villageId: 'shirur-rural',
    titleMr: 'ग्राम स्वच्छता मोहीम',
    titleHi: 'ग्राम स्वच्छता अभियान',
    titleEn: 'Village Cleanliness Drive',
    contentMr: 'रविवार, ९ वा. ग्रामपंचायत कार्यालयासमोर सर्वांनी एकत्र येऊन श्रमदानात सहभागी व्हावे ही नम्र विनंती.',
    contentHi: 'रविवार, सुबह ९ बजे सभी ग्रामवासी श्रमदान में भाग लें।',
    contentEn: 'This Sunday at 9 AM. Join hands at the Panchayat bhavan for the community cleanliness drive!',
    imageUrl: IMAGES.villageCleanDrive,
    date: '२५ एप्रिल २०२६',
    authorName: 'सुनीता पाटील (सरपंच)',
    isArchived: false,
    priority: 'important'
  },
  {
    id: 'ann-02',
    villageId: 'shirur-rural',
    titleMr: 'पिण्याच्या पाण्याचे नवीन वेळापत्रक',
    titleHi: 'पेयजल की नई समय सारिणी',
    titleEn: 'New Drinking Water Supply Timings',
    contentMr: 'उन्हाळ्याच्या पार्श्वभूमीवर पाणीपुरवठा सकाळी ६ ते ८ या वेळेत एक दिवसाआड केला जाईल. पाण्याचा अपव्यय टाळावा.',
    contentHi: 'ग्रीष्म ऋतु के कारण जलापूर्ति सुबह ६ से ८ बजे एक दिन छोड़कर होगी।',
    contentEn: 'Water will be supplied on alternate days from 6 AM to 8 AM. Please conserve water.',
    imageUrl: IMAGES.waterSupply,
    date: '२२ एप्रिल २०२६',
    authorName: 'रमेश शिंदे (ग्रामसेवक)',
    isArchived: false
  }
];

const INITIAL_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: 'emg-01',
    villageId: 'shirur-rural',
    category: 'health',
    nameMr: 'प्राथमिक आरोग्य केंद्र (PHC)',
    nameHi: 'प्राथमिक स्वास्थ्य केंद्र (PHC)',
    nameEn: 'Primary Health Centre (PHC)',
    phone: '02138-244102',
    availableHours: '२४ तास (24x7)',
    isDemoSample: true
  },
  {
    id: 'emg-02',
    villageId: 'shirur-rural',
    category: 'police',
    nameMr: 'पोलीस ठाणे / मदत कक्ष',
    nameHi: 'पुलिस स्टेशन सहायता',
    nameEn: 'Police Help Station',
    phone: '112 / 02138-220100',
    availableHours: '२४ तास (24x7)',
    isDemoSample: true
  },
  {
    id: 'emg-03',
    villageId: 'shirur-rural',
    category: 'panchayat',
    nameMr: 'ग्रामपंचायत कार्यालय',
    nameHi: 'ग्राम पंचायत कार्यालय',
    nameEn: 'Gram Panchayat Office',
    phone: '02138-220015',
    availableHours: 'सकाळी १० ते सायं ५:३०',
    isDemoSample: true
  },
  {
    id: 'emg-04',
    villageId: 'shirur-rural',
    category: 'electricity',
    nameMr: 'महावितरण वीज तक्रार',
    nameHi: 'विद्युत शिकायत केंद्र',
    nameEn: 'MSEDCL Electricity Emergency',
    phone: '1912 / 1800-212-3435',
    availableHours: '२४ तास (24x7)',
    isDemoSample: true
  }
];

const INITIAL_WATER_SCHEDULES: WaterSchedule[] = [
  {
    id: 'ws-101',
    villageId: 'shirur-rural',
    title: 'सकाळचा नियमित पाणीपुरवठा (Morning Supply)',
    ward: 'वॉर्ड १: बाजारपेठ & वॉर्ड २: गावठाण',
    date: '2026-11-10',
    startTime: '06:30',
    endTime: '08:30',
    status: 'scheduled',
    recurrence: 'daily',
    message: 'पूर्व जलकुंभातून पाणी सोडले जाईल. नागरिकांनी पाणी जपून वापरावे.',
    pressureLevel: 'normal',
    isPublished: true,
    createdAt: '2026-11-09T18:00:00Z',
    updatedAt: '2026-11-10T06:00:00Z',
    publishedBy: 'गजानन जाधव (जल व्यवस्थापक)',
    changeHistory: [
      {
        id: 'aud-01',
        timestamp: '2026-11-09T18:00:00Z',
        changedBy: 'गजानन जाधव (जल व्यवस्थापक)',
        action: 'created',
        summary: 'सकाळचे नियमित पाणीपुरवठा वेळापत्रक प्रसिद्ध केले.'
      }
    ]
  },
  {
    id: 'ws-102',
    villageId: 'shirur-rural',
    title: 'संध्याकाळचा पाणीपुरवठा - व्हॉल्व्ह दुरुस्तीमुळे विलंब',
    ward: 'वॉर्ड ४: स्टेशन रोड',
    date: '2026-11-10',
    startTime: '17:30',
    endTime: '19:30',
    status: 'delayed',
    recurrence: 'none',
    reasonForChange: 'स्टेशन रस्त्यावरील मुख्य व्हॉल्व्हची तातडीची गळती दुरुस्ती सुरू आहे.',
    estimatedRestorationTime: 'आज सायं ०६:४५ पर्यंत (06:45 PM)',
    message: 'दुरुस्तीचे काम युद्धपातळीवर सुरू असून अंदाजे सायं ०६:४५ पर्यंत पाणीपुरवठा पूर्ववत होईल.',
    pressureLevel: 'low',
    isPublished: true,
    createdAt: '2026-11-10T12:00:00Z',
    updatedAt: '2026-11-10T14:00:00Z',
    publishedBy: 'गजानन जाधव (जल व्यवस्थापक)',
    changeHistory: [
      {
        id: 'aud-02',
        timestamp: '2026-11-10T12:00:00Z',
        changedBy: 'गजानन जाधव',
        action: 'created',
        summary: 'वेळापत्रक निश्चित केले.'
      },
      {
        id: 'aud-03',
        timestamp: '2026-11-10T14:00:00Z',
        changedBy: 'गजानन जाधव (जल व्यवस्थापक)',
        action: 'delayed',
        summary: 'व्हॉल्व्ह दुरुस्तीमुळे पाणीपुरवठ्यास विलंब (Delayed). पूर्ववत वेळ: सायं ०६:४५.',
        previousStatus: 'scheduled',
        newStatus: 'delayed',
        reason: 'स्टेशन रोड मुख्य व्हॉल्व्ह गळती दुरुस्ती'
      }
    ]
  },
  {
    id: 'ws-103',
    villageId: 'shirur-rural',
    title: 'उद्याचा नियमित पाणीपुरवठा (Tomorrow Morning Supply)',
    ward: 'संपूर्ण गाव (Entire Village)',
    date: '2026-11-11',
    startTime: '06:00',
    endTime: '08:00',
    status: 'scheduled',
    recurrence: 'daily',
    message: 'उद्या सकाळी संपूर्ण गावात नियमित पाणी सोडण्यात येईल. पाण्याचा अपव्यय टाळावा.',
    pressureLevel: 'normal',
    isPublished: true,
    createdAt: '2026-11-10T11:00:00Z',
    updatedAt: '2026-11-10T11:00:00Z',
    publishedBy: 'गजानन जाधव (जल व्यवस्थापक)',
    changeHistory: [
      {
        id: 'aud-04',
        timestamp: '2026-11-10T11:00:00Z',
        changedBy: 'गजानन जाधव',
        action: 'created',
        summary: 'उद्याचे पाणीपुरवठा वेळापत्रक प्रकाशित केले.'
      }
    ]
  }
];

const INITIAL_VILLAGE_UPDATES: VillageUpdate[] = [
  {
    id: 'upd-01',
    villageId: 'shirur-rural',
    type: 'water_delayed',
    titleMr: 'वॉर्ड ४: पाणीपुरवठ्यास विलंब (व्हॉल्व्ह दुरुस्ती)',
    titleHi: 'वार्ड ४: जलापूर्ति में विलंब (वाल्व मरम्मत)',
    titleEn: 'Ward 4: Water Supply Delayed (Valve Repair)',
    contentMr: 'स्टेशन रस्त्यावरील मुख्य व्हॉल्व्ह गळती दुरुस्तीमुळे आज संध्याकाळचा पाणीपुरवठा अंदाजे सायं ०६:४५ वाजता सुरू होईल.',
    contentHi: 'स्टेशन रोड मुख्य वाल्व मरम्मत के कारण आज शाम की जलापूर्ति लगभग शाम ०६:४५ बजे शुरू होगी।',
    contentEn: 'Due to emergency valve repair on Station Road, evening supply is delayed and expected by 06:45 PM.',
    ward: 'वॉर्ड ४: स्टेशन रोड',
    date: '१० नोव्हेंबर २०२६',
    timeRange: 'सायं ०६:४५ पर्यंत पूर्ववत',
    statusTextMr: 'विलंब (Delayed)',
    statusTextHi: 'विलंबित (Delayed)',
    statusTextEn: 'Delayed',
    statusTone: 'warning',
    isUrgent: true,
    relatedWaterScheduleId: 'ws-102',
    authorName: 'गजानन जाधव',
    authorRole: 'पाणीपुरवठा व्यवस्थापक',
    publishedAt: '2026-11-10T14:00:00Z',
    isPublished: true
  },
  {
    id: 'upd-02',
    villageId: 'shirur-rural',
    type: 'water_supply',
    titleMr: 'उद्याचे पाणीपुरवठा वेळापत्रक जाहीर',
    titleHi: 'कल की जलापूर्ति समय सारिणी जारी',
    titleEn: 'Tomorrow Water Supply Schedule',
    contentMr: 'उद्या सकाळी ०६:०० ते ०८:०० या वेळेत संपूर्ण गावात नियमित पाणी सोडण्यात येईल. पाण्याचा अपव्यय टाळावा.',
    contentHi: 'कल सुबह ०६:०० से ०८:०० बजे पूरे गाँव में नियमित जलापूर्ति होगी।',
    contentEn: 'Regular water supply will be distributed across the entire village tomorrow between 06:00 AM and 08:00 AM.',
    ward: 'संपूर्ण गाव (Entire Village)',
    date: '११ नोव्हेंबर २०२६',
    timeRange: 'सकाळी ०६:०० - ०८:००',
    statusTextMr: 'नियोजित (Scheduled)',
    statusTextHi: 'अनुसूचित (Scheduled)',
    statusTextEn: 'Scheduled',
    statusTone: 'info',
    isUrgent: false,
    relatedWaterScheduleId: 'ws-103',
    authorName: 'गजानन जाधव',
    authorRole: 'जल व्यवस्थापक',
    publishedAt: '2026-11-10T11:00:00Z',
    isPublished: true
  },
  {
    id: 'upd-03',
    villageId: 'shirur-rural',
    type: 'general',
    titleMr: 'ग्राम स्वच्छता श्रमदान मोहीम',
    titleHi: 'ग्राम स्वच्छता श्रमदान अभियान',
    titleEn: 'Village Cleanliness Drive Notice',
    contentMr: 'रविवार सकाळी ९ वाजता ग्रामपंचायत चौकात सर्व ग्रामस्थांनी श्रमदानासाठी उपस्थित राहावे.',
    contentHi: 'रविवार सुबह ९ बजे ग्राम पंचायत चौक पर सभी ग्रामवासी श्रमदान हेतु एकत्र हों।',
    contentEn: 'All villagers are requested to participate in the community cleanliness drive this Sunday at 9 AM.',
    ward: 'संपूर्ण गाव (Entire Village)',
    date: '१५ नोव्हेंबर २०२६',
    timeRange: 'सकाळी ०९:०० वाजता',
    statusTextMr: 'अधिकृत सूचना',
    statusTextHi: 'आधिकारिक सूचना',
    statusTextEn: 'Official Notice',
    statusTone: 'success',
    isUrgent: false,
    authorName: 'सुनीता पाटील',
    authorRole: 'सरपंच',
    publishedAt: '2026-11-08T09:00:00Z',
    isPublished: true
  }
];

// Local Storage Keys
const STORAGE_KEYS = {
  COMPLAINTS: 'gramreport_complaints_v1',
  LIVE_COMPLAINTS: 'gramreport_live_complaints_cache_v1',
  DRAFTS: 'gramreport_drafts_v1',
  ANNOUNCEMENTS: 'gramreport_announcements_v1',
  EMERGENCY: 'gramreport_emergency_v1',
  WATER_SCHEDULES: 'gramreport_water_schedules_v1',
  VILLAGE_UPDATES: 'gramreport_village_updates_v1',
  RESIDENTS: 'gramreport_residents_v1',
  CURRENT_RESIDENT: 'gramreport_current_resident_session_v1',
  STAFF_ACCOUNTS: 'gramreport_staff_accounts_v1',
  CURRENT_STAFF: 'gramreport_current_staff_session',
  OFFLINE_QUEUE: 'gramreport_offline_queue_v1',
  CURRENT_VILLAGE: 'gramreport_selected_village',
  CURRENT_LANG: 'gramreport_language',
  WARDS: 'gramreport_wards_v1',
  STAFF_AUDIT: 'gramreport_staff_audit_v1',
  WARD_AUDIT: 'gramreport_ward_audit_v1',
  VILLAGES: 'gramreport_villages_v1',
  VILLAGE_AUDIT: 'gramreport_village_audit_v1'
};

class StorageService {
  constructor() {
    this.init();
  }

  private get complaintCacheKey(): string {
    return isStrictLiveMode ? STORAGE_KEYS.LIVE_COMPLAINTS : STORAGE_KEYS.COMPLAINTS;
  }

  private init() {
    if (typeof localStorage === 'undefined') return;
    // Strict mode separation: never seed demo complaints, demo accounts or
    // auto-login a demo resident when explicit live mode (`VITE_DATA_SOURCE=supabase`) is active.
    if (isStrictLiveMode) return;

    if (!localStorage.getItem(STORAGE_KEYS.VILLAGES)) {
      localStorage.setItem(STORAGE_KEYS.VILLAGES, JSON.stringify(DEMO_VILLAGES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.COMPLAINTS)) {
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(INITIAL_COMPLAINTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS)) {
      localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(INITIAL_ANNOUNCEMENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.EMERGENCY)) {
      localStorage.setItem(STORAGE_KEYS.EMERGENCY, JSON.stringify(INITIAL_EMERGENCY_CONTACTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.WATER_SCHEDULES)) {
      localStorage.setItem(STORAGE_KEYS.WATER_SCHEDULES, JSON.stringify(INITIAL_WATER_SCHEDULES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.VILLAGE_UPDATES)) {
      localStorage.setItem(STORAGE_KEYS.VILLAGE_UPDATES, JSON.stringify(INITIAL_VILLAGE_UPDATES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.RESIDENTS)) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(INITIAL_RESIDENT_ACCOUNTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.STAFF_ACCOUNTS)) {
      localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(DEMO_STAFF_ACCOUNTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.WARDS)) {
      localStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(INITIAL_WARDS));
    }
    // Default demo resident session for seamless out-of-the-box exploration.
    // Never seed the session blob with the account passcode.
    if (!localStorage.getItem(STORAGE_KEYS.CURRENT_RESIDENT)) {
      this.loginResidentSession(INITIAL_RESIDENT_ACCOUNTS[0]);
    }
  }

  // Complaints
  getAllComplaints(): Complaint[] {
    try {
      const data = localStorage.getItem(this.complaintCacheKey);
      if (data) return JSON.parse(data);
      return isStrictLiveMode ? [] : INITIAL_COMPLAINTS;
    } catch {
      return isStrictLiveMode ? [] : INITIAL_COMPLAINTS;
    }
  }

  /**
   * Upsert a confirmed complaint into the active mode's local cache without
   * creating duplicates. Always keys by server-confirmed `id` and `idempotencyKey`.
   */
  upsertComplaintInCache(complaint: Complaint): void {
    if (typeof localStorage === 'undefined' || !complaint?.id) return;
    const complaints = this.getAllComplaints();
    const filtered = complaints.filter(
      (c) =>
        c.id !== complaint.id &&
        !(complaint.idempotencyKey && c.idempotencyKey === complaint.idempotencyKey)
    );
    const updated = [complaint, ...filtered];
    try {
      localStorage.setItem(this.complaintCacheKey, JSON.stringify(updated));
    } catch {
      // If a base64 photo exceeds localStorage quota, drop only the cached
      // data URL while keeping the server-confirmed ID and tracking token.
      const trimmed = updated.map((c) =>
        c.id === complaint.id && c.photoUrl?.startsWith('data:')
          ? { ...c, photoUrl: undefined }
          : c
      );
      try {
        localStorage.setItem(this.complaintCacheKey, JSON.stringify(trimmed));
      } catch {
        // Ignore non-fatal cache write failure; server record is already saved.
      }
    }
  }

  /** Replace the live complaint cache with fresh server-fetched rows (live mode only). */
  replaceLiveComplaintsCache(complaints: Complaint[]): void {
    if (!isStrictLiveMode || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.LIVE_COMPLAINTS, JSON.stringify(complaints));
    } catch {
      // Ignore non-fatal cache quota errors.
    }
  }

  // Resident sanitized complaints (Strict security boundary: strips internal notes & hides other reporters' numbers)
  getResidentComplaints(residentId?: string): Complaint[] {
    const curResident = this.getCurrentResident();
    const targetId = residentId || curResident?.authUid;
    // A logged-out visitor has no resident identity. Never fall back to the
    // demo resident here, otherwise signing out would still expose their data.
    if (!targetId) return [];

    const complaints = this.getAllComplaints();
    return complaints
      .filter(c => c.reporterId === targetId)
      .map(c => this.sanitizeForResident(c));
  }

  getPublicComplaintByIdOrToken(idOrToken: string, residentId?: string): Complaint | null {
    const raw = idOrToken.trim();
    if (!raw) return null;

    const complaints = this.getAllComplaints();
    const isStaff = Boolean(this.getCurrentStaffSession());
    const ownerUid = residentId || this.getCurrentResident()?.authUid;
    const tokenQuery = raw.toUpperCase();
    const idQuery = (raw.startsWith('#') ? raw : `#${raw}`).toUpperCase();

    // 1. Tracking token is the only credential-free lookup route.
    const byToken = complaints.find(c => c.trackingToken.toUpperCase() === tokenQuery);
    if (byToken) {
      if (isStaff) return byToken;
      if (ownerUid && byToken.reporterId === ownerUid) {
        return this.sanitizeForResident(byToken);
      }
      return this.sanitizeForPublic(byToken);
    }

    // 2. Complaint IDs are short and guessable, so they are not a credential.
    // Only the owning resident or authorized staff may look up by ID.
    const byId = complaints.find(c => c.id.toUpperCase() === idQuery);
    if (byId && (isStaff || (ownerUid && byId.reporterId === ownerUid))) {
      return isStaff ? byId : this.sanitizeForResident(byId);
    }

    return null;
  }

  private sanitizeForResident(complaint: Complaint): Complaint {
    const { internalNotes, reporterPhone, ...safe } = complaint;
    return {
      ...safe,
      events: complaint.events.filter(e => e.isPublic)
    };
  }

  /**
   * Token-only public view. Mirrors the M2 `get_public_complaint` contract:
   * no reporter identity, phone, coordinates, photo paths/URLs, internal notes
   * or staff ids. The token holder already knows their own token, so it is
   * kept for display.
   */
  private sanitizeForPublic(complaint: Complaint): Complaint {
    const {
      internalNotes,
      reporterPhone,
      reporterName,
      reporterId,
      idempotencyKey,
      photoUrl,
      resolutionPhotoUrl,
      assignedStaffId,
      location,
      ...safe
    } = complaint;

    return {
      ...safe,
      reporterId: 'public',
      location: location
        ? {
            ward: location.ward,
            landmark: location.landmark,
            villageName: location.villageName
          }
        : undefined,
      events: complaint.events.filter(e => e.isPublic),
      publicUpdates: complaint.publicUpdates
    };
  }

  // --- RESIDENT ACCOUNTS & SESSIONS ---
  getResidentAccounts(): ResidentAccount[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.RESIDENTS);
      return data ? JSON.parse(data) : INITIAL_RESIDENT_ACCOUNTS;
    } catch {
      return INITIAL_RESIDENT_ACCOUNTS;
    }
  }

  getCurrentResident(): ResidentAccount | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_RESIDENT);
      if (!data) return null;
      const parsed = JSON.parse(data) as ResidentAccount;
      // Never leak a stale local demo session into explicit Supabase mode.
      if (
        isStrictLiveMode &&
        (parsed.isDemoAccount ||
          parsed.authUid === 'resident-demo-current' ||
          parsed.authUid?.startsWith('res-uid-'))
      ) {
        return null;
      }
      // Sessions written by older builds may still contain the demo password.
      const { passwordHash, ...safe } = parsed;
      return safe as ResidentAccount;
    } catch {
      return null;
    }
  }

  createResidentAccount(data: {
    name: string;
    phone: string;
    preferredLanguage: Language;
    ward: string;
    villageId: string;
    password?: string;
  }): { account?: ResidentAccount; error?: string } {
    const cleanPhone = data.phone.replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return { error: 'कृपया १० अंकी वैध मोबाईल क्रमांक प्रविष्ट करा.' };
    }

    const accounts = this.getResidentAccounts();
    const existing = accounts.find(a => a.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone);
    if (existing) {
      return { error: 'या मोबाईल क्रमांकावर आधीच खाते अस्तित्वात आहे. कृपया लॉगिन करा.' };
    }

    const seqNumber = 100 + accounts.length + 1;
    const residentId = `GR-U-${String(seqNumber).padStart(6, '0')}`;
    const authUid = `res-uid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const newAccount: ResidentAccount = {
      authUid,
      residentId,
      name: data.name.trim(),
      phone: cleanPhone,
      preferredLanguage: data.preferredLanguage || 'mr',
      ward: data.ward,
      villageId: data.villageId,
      createdAt: new Date().toISOString(),
      passwordHash: data.password || '1234',
      isVerified: false, // Never mark as verified without real SMS OTP gateway
      isDemoAccount: true,
      verificationStatus: 'unverified_demo'
    };

    accounts.push(newAccount);
    localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(accounts));
    this.loginResidentSession(newAccount);

    return { account: this.stripResidentSecret(newAccount) };
  }

  loginResident(phoneOrId: string, password?: string): { account?: ResidentAccount; error?: string } {
    const q = phoneOrId.trim();
    const cleanPhone = q.replace(/[^0-9]/g, '').slice(-10);
    const accounts = this.getResidentAccounts();

    const account = accounts.find(a => 
      (cleanPhone.length === 10 && a.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone) ||
      a.residentId.toUpperCase() === q.toUpperCase() ||
      a.authUid === q
    );

    if (!account) {
      return { error: 'खाते आढळले नाही. कृपया मोबाईल क्रमांक किंवा निवासी ID तपासा.' };
    }

    // Demo accounts still have a passcode. An empty field must never bypass it.
    if (account.passwordHash && (!password || account.passwordHash !== password)) {
      return { error: 'चुकीचा पासकोड / पासवर्ड. कृपया पुन्हा प्रयत्न करा.' };
    }

    this.loginResidentSession(account);
    return { account: this.stripResidentSecret(account) };
  }

  private stripResidentSecret(account: ResidentAccount): ResidentAccount {
    const { passwordHash, ...safe } = account;
    return safe as ResidentAccount;
  }

  recoverResidentAccount(phone: string, passwordOrPin: string): { account?: ResidentAccount; error?: string } {
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return { error: 'कृपया १० अंकी वैध मोबाईल क्रमांक प्रविष्ट करा.' };
    }

    const accounts = this.getResidentAccounts();
    const account = accounts.find(a => a.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone);

    if (!account) {
      return { error: 'या मोबाईल क्रमांकाशी जोडलेले कोणतेही खाते आढळले नाही.' };
    }

    if (!passwordOrPin.trim()) {
      return { error: 'कृपया सुरक्षा पासकोड प्रविष्ट करा.' };
    }

    if (account.passwordHash && passwordOrPin.trim() !== account.passwordHash) {
      return { error: 'खाते पडताळणी अयशस्वी. चुकीचा सुरक्षा पासकोड.' };
    }

    this.loginResidentSession(account);
    return { account: this.stripResidentSecret(account) };
  }

  loginResidentSession(account: ResidentAccount): void {
    // The password hash is account data, not session data. Keeping it out of
    // the session copy limits exposure if a session blob is ever inspected.
    localStorage.setItem(STORAGE_KEYS.CURRENT_RESIDENT, JSON.stringify(this.stripResidentSecret(account)));
  }

  logoutResident(): void {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_RESIDENT);
  }

  updateResidentProfile(authUid: string, updates: Partial<ResidentAccount>): ResidentAccount {
    const accounts = this.getResidentAccounts();
    const index = accounts.findIndex(a => a.authUid === authUid);
    if (index === -1) {
      throw new Error('Resident account not found');
    }

    const updated = { ...accounts[index], ...updates };
    accounts[index] = updated;
    localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(accounts));

    const current = this.getCurrentResident();
    if (current && current.authUid === authUid) {
      this.loginResidentSession(updated);
    }
    return this.stripResidentSecret(updated);
  }

  changeResidentPhone(authUid: string, newPhone: string, currentPassword?: string): { success: boolean; error?: string } {
    const cleanPhone = newPhone.replace(/[^0-9]/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return { success: false, error: 'कृपया १० अंकी वैध नवीन मोबाईल क्रमांक प्रविष्ट करा.' };
    }

    const accounts = this.getResidentAccounts();
    const current = accounts.find(a => a.authUid === authUid);
    if (!current) {
      return { success: false, error: 'खाते आढळले नाही.' };
    }

    // Changing the login phone is a sensitive action: require the passcode.
    if (current.passwordHash && (!currentPassword || current.passwordHash !== currentPassword)) {
      return { success: false, error: 'सध्याचा पासकोड आवश्यक आहे किंवा चुकीचा आहे.' };
    }

    const existingOther = accounts.find(a => a.authUid !== authUid && a.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone);
    if (existingOther) {
      return { success: false, error: 'हा नवीन मोबाईल क्रमांक आधीच दुसऱ्या खात्याशी जोडलेला आहे.' };
    }

    this.updateResidentProfile(authUid, { phone: cleanPhone });
    return { success: true };
  }

  linkDraftsToResident(residentAuthUid: string, residentName: string): { linkedCount: number } {
    let linkedCount = 0;
    const draft = this.getDraft();
    if (draft) {
      linkedCount++;
    }

    const queue = this.getOfflineQueue();
    if (queue.length > 0) {
      const updatedQueue = queue.map(item => ({
        ...item,
        reporterId: residentAuthUid,
        reporterName: residentName
      }));
      localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(updatedQueue));
      linkedCount += queue.length;
    }

    return { linkedCount };
  }

  getUnlinkedDraftsCount(): number {
    let count = 0;
    if (this.getDraft()) count++;
    count += this.getOfflineQueue().length;
    return count;
  }

  // --- STAFF PROVISIONING, MANAGEMENT & SESSIONS ---
  isAdminStaff(staff?: StaffUser | null): boolean {
    if (!staff) return false;
    return staff.role === 'panchayat_admin' || staff.role === 'admin' || staff.role === 'sarpanch' || staff.role === 'gram_sevak';
  }

  getStaffAccounts(villageId?: string): StaffUser[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STAFF_ACCOUNTS);
      const list: StaffUser[] = data ? JSON.parse(data) : DEMO_STAFF_ACCOUNTS;
      if (villageId) {
        return list.filter(s => s.villageId === villageId || !s.villageId);
      }
      return list;
    } catch {
      return DEMO_STAFF_ACCOUNTS;
    }
  }

  addStaffAccount(
    adminStaff: StaffUser,
    data: {
      name: string;
      role: 'panchayat_admin' | 'panchayat_staff' | 'water_manager';
      department: string;
      villageId: string;
    }
  ): { staff?: StaffUser; temporaryPasscode?: string; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन नवीन कर्मचारी खाते जोडू शकतात.' };
    }

    if (!data.name.trim()) {
      return { error: 'कृपया कर्मचाऱ्याचे पूर्ण नाव प्रविष्ट करा.' };
    }

    const accounts = this.getStaffAccounts();
    const count = accounts.length + 1;
    const staffId = `GP-S-${String(count * 10 + 3).padStart(5, '0')}`;
    const temporaryPasscode = Math.floor(100000 + Math.random() * 900000).toString();

    const roleTitles = {
      panchayat_admin: { mr: 'पंचायत ॲडमिन', en: 'Panchayat Admin' },
      panchayat_staff: { mr: 'पंचायत कर्मचारी', en: 'Panchayat Staff' },
      water_manager: { mr: 'पाणीपुरवठा व्यवस्थापक', en: 'Water Manager' }
    };

    const newStaff: StaffUser = {
      id: `staff-${Date.now()}`,
      staffId,
      authUid: `staff-auth-${Date.now()}`,
      name: data.name.trim(),
      role: data.role,
      roleTitleMr: roleTitles[data.role].mr,
      roleTitleEn: roleTitles[data.role].en,
      villageId: data.villageId,
      department: data.department.trim() || 'सामान्य प्रशासन',
      provisionedBy: `${adminStaff.name} (${adminStaff.staffId || adminStaff.id})`,
      provisionedAt: new Date().toISOString(),
      isActive: true,
      passcodeHash: temporaryPasscode,
      mustChangePasscode: true
    };

    accounts.push(newStaff);
    localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(accounts));

    this.logStaffAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      targetStaffId: newStaff.staffId,
      targetName: newStaff.name,
      action: 'created',
      details: `नवीन कर्मचारी खाते तयार केले (${newStaff.roleTitleMr}, ${newStaff.department})`
    });

    return { staff: newStaff, temporaryPasscode };
  }

  updateStaffAccount(
    adminStaff: StaffUser,
    staffId: string,
    updates: {
      name?: string;
      role?: StaffUser['role'];
      department?: string;
    }
  ): { staff?: StaffUser; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन कर्मचारी माहिती अद्यतनित करू शकतात.' };
    }

    const accounts = this.getStaffAccounts();
    const index = accounts.findIndex(s => s.id === staffId || s.staffId === staffId);
    if (index === -1) {
      return { error: 'कर्मचारी खाते आढळले नाही.' };
    }

    const current = accounts[index];
    const roleTitles: Record<string, { mr: string; en: string }> = {
      panchayat_admin: { mr: 'पंचायत ॲडमिन', en: 'Panchayat Admin' },
      panchayat_staff: { mr: 'पंचायत कर्मचारी', en: 'Panchayat Staff' },
      water_manager: { mr: 'पाणीपुरवठा व्यवस्थापक', en: 'Water Manager' },
      sarpanch: { mr: 'सरपंच', en: 'Village Sarpanch' },
      gram_sevak: { mr: 'ग्रामसेवक / पंचायत अधिकारी', en: 'Gram Sevak' },
      staff: { mr: 'पंचायत कर्मचारी', en: 'Staff' },
      admin: { mr: 'प्रशासक', en: 'Admin' }
    };

    const detailsArr: string[] = [];
    if (updates.name && updates.name.trim() !== current.name) {
      detailsArr.push(`नाव: ${current.name} → ${updates.name.trim()}`);
      current.name = updates.name.trim();
    }
    if (updates.role && updates.role !== current.role) {
      detailsArr.push(`भूमिका: ${current.role} → ${updates.role}`);
      current.role = updates.role;
      if (roleTitles[updates.role]) {
        current.roleTitleMr = roleTitles[updates.role].mr;
        current.roleTitleEn = roleTitles[updates.role].en;
      }
    }
    if (updates.department && updates.department.trim() !== current.department) {
      detailsArr.push(`विभाग: ${current.department} → ${updates.department.trim()}`);
      current.department = updates.department.trim();
    }

    accounts[index] = current;
    localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(accounts));

    this.logStaffAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      targetStaffId: current.staffId,
      targetName: current.name,
      action: 'updated',
      details: detailsArr.join(', ') || 'माहिती अद्यतनित केली'
    });

    return { staff: current };
  }

  setStaffStatus(
    adminStaff: StaffUser,
    staffId: string,
    isActive: boolean
  ): { staff?: StaffUser; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन कर्मचारी स्थिती बदलू शकतात.' };
    }

    const accounts = this.getStaffAccounts();
    const index = accounts.findIndex(s => s.id === staffId || s.staffId === staffId);
    if (index === -1) {
      return { error: 'कर्मचारी खाते आढळले नाही.' };
    }

    const current = accounts[index];
    if (!isActive && (current.id === adminStaff.id || current.staffId === adminStaff.staffId)) {
      return { error: 'तुम्ही तुमचे स्वतःचे ॲडमिन खाते निष्क्रिय करू शकत नाही.' };
    }

    current.isActive = isActive;
    accounts[index] = current;
    localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(accounts));

    this.logStaffAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      targetStaffId: current.staffId,
      targetName: current.name,
      action: isActive ? 'activated' : 'deactivated',
      details: isActive ? 'खाते सक्रिय केले (Activated)' : 'खाते निष्क्रिय केले (Deactivated)'
    });

    return { staff: current };
  }

  resetStaffPasscode(
    adminStaff: StaffUser,
    staffId: string
  ): { temporaryPasscode?: string; staff?: StaffUser; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन पासकोड रीसेट करू शकतात.' };
    }

    const accounts = this.getStaffAccounts();
    const index = accounts.findIndex(s => s.id === staffId || s.staffId === staffId);
    if (index === -1) {
      return { error: 'कर्मचारी खाते आढळले नाही.' };
    }

    const current = accounts[index];
    const temporaryPasscode = Math.floor(100000 + Math.random() * 900000).toString();

    current.passcodeHash = temporaryPasscode;
    current.mustChangePasscode = true;
    current.lastPasscodeResetAt = new Date().toISOString();
    current.lastPasscodeResetBy = `${adminStaff.name} (${adminStaff.staffId || adminStaff.id})`;

    accounts[index] = current;
    localStorage.setItem(STORAGE_KEYS.STAFF_ACCOUNTS, JSON.stringify(accounts));

    this.logStaffAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      targetStaffId: current.staffId,
      targetName: current.name,
      action: 'passcode_reset',
      details: 'अस्थायी पासकोड तयार केला व पुढील लॉगिन वेळी बदलणे अनिवार्य केले'
    });

    return { temporaryPasscode, staff: current };
  }

  getStaffAuditLogs(villageId?: string): StaffAuditLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.STAFF_AUDIT);
      const logs: StaffAuditLog[] = data ? JSON.parse(data) : [];
      return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch {
      return [];
    }
  }

  private logStaffAudit(entry: Omit<StaffAuditLog, 'id' | 'timestamp'>) {
    try {
      const logs = this.getStaffAuditLogs();
      logs.unshift({
        id: `aud-st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      });
      localStorage.setItem(STORAGE_KEYS.STAFF_AUDIT, JSON.stringify(logs.slice(0, 100)));
    } catch {
      // Safe fallback
    }
  }

  // ==========================================
  // VILLAGE / GRAM PANCHAYAT MANAGEMENT (ADMIN)
  // ==========================================

  getVillages(includeInactive = false): Village[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VILLAGES);
      const list: Village[] = data ? JSON.parse(data) : DEMO_VILLAGES;
      if (includeInactive) return list;
      return list.filter(v => v.isActive !== false);
    } catch {
      return includeInactive ? DEMO_VILLAGES : DEMO_VILLAGES.filter(v => v.isActive !== false);
    }
  }

  getVillageById(villageId: string): Village | null {
    const list = this.getVillages(true);
    return list.find(v => v.id === villageId) || null;
  }

  getSelectedVillage(): Village {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_VILLAGE);
      if (data) {
        const parsed = JSON.parse(data);
        const latest = this.getVillageById(parsed.id);
        return latest || parsed;
      }
    } catch {
      // Safe fallback
    }
    const villages = this.getVillages(false);
    return villages[0] || DEMO_VILLAGES[0];
  }

  setSelectedVillage(village: Village): void {
    localStorage.setItem(STORAGE_KEYS.CURRENT_VILLAGE, JSON.stringify(village));
  }

  getVillageUsage(villageId: string): { residentCount: number; complaintCount: number; wardCount: number; scheduleCount: number } {
    const residents = this.getResidentAccounts().filter(r => r.villageId === villageId).length;
    const complaints = this.getAllComplaints().filter(c => c.villageId === villageId).length;
    const wards = this.getWards(villageId, true).length;
    const schedules = this.getWaterSchedules(villageId).length;
    return { residentCount: residents, complaintCount: complaints, wardCount: wards, scheduleCount: schedules };
  }

  addVillage(
    adminStaff: StaffUser,
    data: {
      nameMr: string;
      nameHi: string;
      nameEn: string;
      districtMr: string;
      districtHi?: string;
      districtEn?: string;
      pincode: string;
      taluka?: string;
      state?: string;
      officeAddressMr?: string;
      officePhone?: string;
      sarpanchNameMr?: string;
      gramSevakNameMr?: string;
    }
  ): { village?: Village; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन नवीन गाव जोडू शकतात.' };
    }

    const cleanPin = data.pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      return { error: 'कृपया ६ अंकी वैध पिनकोड प्रविष्ट करा.' };
    }

    const villages = this.getVillages(true);

    // Duplicate check: check if village with same Marathi or English name in same district exists
    const duplicate = villages.find(
      v => (v.nameMr.trim().toLowerCase() === data.nameMr.trim().toLowerCase() ||
            v.nameEn.trim().toLowerCase() === data.nameEn.trim().toLowerCase()) &&
           v.districtMr.trim().toLowerCase() === data.districtMr.trim().toLowerCase()
    );

    if (duplicate) {
      return { error: `या जिल्ह्यात '${data.nameMr}' नावाने गाव आधीच अस्तित्वात आहे.` };
    }

    // Stable immutable ID
    const slug = data.nameEn.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 20);
    const newId = `vil-${slug || 'village'}-${Date.now().toString().slice(-4)}`;

    const newVillage: Village = {
      id: newId,
      nameMr: data.nameMr.trim(),
      nameHi: data.nameHi.trim() || data.nameMr.trim(),
      nameEn: data.nameEn.trim(),
      districtMr: data.districtMr.trim(),
      districtHi: data.districtHi?.trim() || data.districtMr.trim(),
      districtEn: data.districtEn?.trim() || data.districtMr.trim(),
      pincode: cleanPin,
      taluka: data.taluka?.trim() || 'ग्रामीण',
      state: data.state?.trim() || 'महाराष्ट्र',
      officeAddressMr: data.officeAddressMr?.trim(),
      officePhone: data.officePhone?.trim(),
      sarpanchNameMr: data.sarpanchNameMr?.trim(),
      gramSevakNameMr: data.gramSevakNameMr?.trim(),
      wards: [],
      departments: ['देखभाल पथक (Maintenance)', 'पाणीपुरवठा विभाग (Water)', 'विद्युत विभाग (Electrical)', 'आरोग्य व स्वच्छता (Sanitation)', 'प्रशासकीय कक्ष (Admin)'],
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    villages.push(newVillage);
    localStorage.setItem(STORAGE_KEYS.VILLAGES, JSON.stringify(villages));

    this.logVillageAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name || (adminStaff as any).nameMr || (adminStaff as any).nameEn || 'प्रशासक',
      villageId: newVillage.id,
      villageNameMr: newVillage.nameMr,
      action: 'created',
      details: `नवीन गाव नोंदवले: ${newVillage.nameMr} (${newVillage.nameEn}), जिल्हा: ${newVillage.districtMr}, पिन: ${newVillage.pincode}`
    });

    return { village: newVillage };
  }

  updateVillage(
    adminStaff: StaffUser,
    villageId: string,
    updates: {
      nameMr: string;
      nameHi: string;
      nameEn: string;
      districtMr: string;
      districtHi?: string;
      districtEn?: string;
      pincode: string;
      taluka?: string;
      officeAddressMr?: string;
      officePhone?: string;
      sarpanchNameMr?: string;
      gramSevakNameMr?: string;
    }
  ): { village?: Village; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन गाव माहिती बदलू शकतात.' };
    }

    const cleanPin = updates.pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      return { error: 'कृपया ६ अंकी वैध पिनकोड प्रविष्ट करा.' };
    }

    const villages = this.getVillages(true);
    const index = villages.findIndex(v => v.id === villageId);
    if (index === -1) {
      return { error: 'गाव आढळले नाही.' };
    }

    const current = villages[index];
    const oldName = current.nameMr;

    // Preserve immutable ID! Only update display names and contact metadata
    current.nameMr = updates.nameMr.trim();
    current.nameHi = updates.nameHi.trim() || updates.nameMr.trim();
    current.nameEn = updates.nameEn.trim();
    current.districtMr = updates.districtMr.trim();
    current.districtHi = updates.districtHi?.trim() || updates.districtMr.trim();
    current.districtEn = updates.districtEn?.trim() || updates.districtMr.trim();
    current.pincode = cleanPin;
    if (updates.taluka) current.taluka = updates.taluka.trim();
    if (updates.officeAddressMr) current.officeAddressMr = updates.officeAddressMr.trim();
    if (updates.officePhone) current.officePhone = updates.officePhone.trim();
    if (updates.sarpanchNameMr) current.sarpanchNameMr = updates.sarpanchNameMr.trim();
    if (updates.gramSevakNameMr) current.gramSevakNameMr = updates.gramSevakNameMr.trim();
    current.updatedAt = new Date().toISOString();

    villages[index] = current;
    localStorage.setItem(STORAGE_KEYS.VILLAGES, JSON.stringify(villages));

    // Update currently selected village if matched
    const selected = this.getSelectedVillage();
    if (selected.id === villageId) {
      this.setSelectedVillage(current);
    }

    this.logVillageAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name || (adminStaff as any).nameMr || (adminStaff as any).nameEn || 'प्रशासक',
      villageId: current.id,
      villageNameMr: current.nameMr,
      action: 'updated',
      details: `गाव माहिती बदलली: ${oldName} → ${current.nameMr} (सर्व तक्रारी, प्रभाग व नागरिकांचे मूळ संबंध अखंड आहेत)`
    });

    return { village: current };
  }

  setVillageStatus(
    adminStaff: StaffUser,
    villageId: string,
    isActive: boolean
  ): { village?: Village; error?: string; usageStats?: { residentCount: number; complaintCount: number; wardCount: number; scheduleCount: number } } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन गाव स्थिती बदलू शकतात.' };
    }

    const villages = this.getVillages(true);
    const index = villages.findIndex(v => v.id === villageId);
    if (index === -1) {
      return { error: 'गाव आढळले नाही.' };
    }

    const current = villages[index];
    const usageStats = this.getVillageUsage(villageId);

    current.isActive = isActive;
    current.updatedAt = new Date().toISOString();
    villages[index] = current;
    localStorage.setItem(STORAGE_KEYS.VILLAGES, JSON.stringify(villages));

    this.logVillageAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name || (adminStaff as any).nameMr || (adminStaff as any).nameEn || 'प्रशासक',
      villageId: current.id,
      villageNameMr: current.nameMr,
      action: isActive ? 'activated' : 'deactivated',
      details: isActive
        ? `गाव पुन्हा सक्रिय केले (${current.nameMr})`
        : `गाव निष्क्रिय केले (${current.nameMr}) - संदर्भ: ${usageStats.residentCount} नागरिक, ${usageStats.complaintCount} तक्रारी, ${usageStats.wardCount} प्रभाग (सर्व डेटा सुरक्षित)`
    });

    return { village: current, usageStats };
  }

  getVillageAuditLogs(villageId?: string): VillageAuditLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VILLAGE_AUDIT);
      const logs: VillageAuditLog[] = data ? JSON.parse(data) : [];
      if (villageId) {
        return logs.filter(l => l.villageId === villageId).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      }
      return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch {
      return [];
    }
  }

  private logVillageAudit(entry: Omit<VillageAuditLog, 'id' | 'timestamp'>) {
    try {
      const logs = this.getVillageAuditLogs();
      logs.unshift({
        id: `aud-vil-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      });
      localStorage.setItem(STORAGE_KEYS.VILLAGE_AUDIT, JSON.stringify(logs.slice(0, 100)));
    } catch {
      // Safe fallback
    }
  }

  // --- WARD / AREA MANAGEMENT ---
  getWards(villageId: string, includeInactive: boolean = false): WardArea[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WARDS);
      const list: WardArea[] = data ? JSON.parse(data) : INITIAL_WARDS;
      const villageWards = list.filter(w => w.villageId === villageId || !w.villageId);
      if (includeInactive) return villageWards;
      return villageWards.filter(w => w.isActive);
    } catch {
      return includeInactive ? INITIAL_WARDS : INITIAL_WARDS.filter(w => w.isActive);
    }
  }

  getActiveWardNames(villageId: string, lang: Language = 'mr'): string[] {
    const activeWards = this.getWards(villageId, false);
    return activeWards.map(w => {
      if (lang === 'hi') return w.fullNameHi || w.fullNameMr;
      if (lang === 'en') return w.fullNameEn || w.fullNameMr;
      return w.fullNameMr;
    });
  }

  getWardUsage(villageId: string, wardFullName: string): { residentCount: number; complaintCount: number } {
    const residents = this.getResidentAccounts().filter(r => r.villageId === villageId);
    const complaints = this.getAllComplaints().filter(c => c.villageId === villageId);

    const target = wardFullName.toLowerCase();
    const code = wardFullName.split(':')[0]?.trim().toLowerCase();

    const residentCount = residents.filter(r => {
      const rw = r.ward.toLowerCase();
      return rw.includes(target) || (code && rw.includes(code));
    }).length;

    const complaintCount = complaints.filter(c => {
      const cw = c.ward.toLowerCase();
      return cw.includes(target) || (code && cw.includes(code));
    }).length;

    return { residentCount, complaintCount };
  }

  addWard(
    adminStaff: StaffUser,
    data: {
      code: string;
      nameMr: string;
      nameHi?: string;
      nameEn?: string;
      villageId: string;
    }
  ): { ward?: WardArea; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन प्रभाग जोडू शकतात.' };
    }

    const cleanCode = data.code.trim();
    const cleanNameMr = data.nameMr.trim();
    if (!cleanCode || !cleanNameMr) {
      return { error: 'कृपया वॉर्ड क्रमांक/कोड व नाव दोन्ही प्रविष्ट करा.' };
    }

    const allWards = this.getWards(data.villageId, true);
    // Duplicate prevention
    const existing = allWards.find(w => 
      w.code.toLowerCase() === cleanCode.toLowerCase() ||
      w.nameMr.toLowerCase() === cleanNameMr.toLowerCase()
    );
    if (existing) {
      return { error: `या गावात '${cleanCode}' अथवा '${cleanNameMr}' नावाने आधीच प्रभाग अस्तित्वात आहे.` };
    }

    const fullNameMr = `${cleanCode}: ${cleanNameMr}`;
    const fullNameHi = `${cleanCode}: ${data.nameHi?.trim() || cleanNameMr}`;
    const fullNameEn = `${cleanCode}: ${data.nameEn?.trim() || cleanNameMr}`;

    const newWard: WardArea = {
      id: `ward-${data.villageId}-${Date.now()}`,
      villageId: data.villageId,
      code: cleanCode,
      nameMr: cleanNameMr,
      nameHi: data.nameHi?.trim(),
      nameEn: data.nameEn?.trim(),
      fullNameMr,
      fullNameHi,
      fullNameEn,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    allWards.push(newWard);
    localStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(allWards));

    this.logWardAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      wardId: newWard.id,
      wardFullName: newWard.fullNameMr,
      action: 'created',
      details: `नवीन प्रभाग जोडला: ${newWard.fullNameMr}`
    });

    return { ward: newWard };
  }

  updateWard(
    adminStaff: StaffUser,
    wardId: string,
    updates: {
      code?: string;
      nameMr?: string;
      nameHi?: string;
      nameEn?: string;
    }
  ): { ward?: WardArea; error?: string } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन प्रभाग अद्यतनित करू शकतात.' };
    }

    const data = localStorage.getItem(STORAGE_KEYS.WARDS);
    const allWards: WardArea[] = data ? JSON.parse(data) : INITIAL_WARDS;
    const index = allWards.findIndex(w => w.id === wardId);
    if (index === -1) {
      return { error: 'प्रभाग आढळला नाही.' };
    }

    const current = allWards[index];
    const newCode = updates.code?.trim() || current.code;
    const newNameMr = updates.nameMr?.trim() || current.nameMr;

    // Check duplicate code/name with others
    const duplicate = allWards.find(w => 
      w.id !== wardId && 
      (w.code.toLowerCase() === newCode.toLowerCase() && w.nameMr.toLowerCase() === newNameMr.toLowerCase())
    );
    if (duplicate) {
      return { error: `या गावात '${newCode}: ${newNameMr}' नावाने आधीच दुसरा प्रभाग अस्तित्वात आहे.` };
    }

    const oldFullName = current.fullNameMr;
    current.code = newCode;
    current.nameMr = newNameMr;
    if (updates.nameHi !== undefined) current.nameHi = updates.nameHi.trim() || undefined;
    if (updates.nameEn !== undefined) current.nameEn = updates.nameEn.trim() || undefined;

    current.fullNameMr = `${newCode}: ${newNameMr}`;
    current.fullNameHi = `${newCode}: ${current.nameHi || newNameMr}`;
    current.fullNameEn = `${newCode}: ${current.nameEn || newNameMr}`;
    current.updatedAt = new Date().toISOString();

    allWards[index] = current;
    localStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(allWards));

    this.logWardAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      wardId: current.id,
      wardFullName: current.fullNameMr,
      action: 'renamed',
      details: `प्रभाग नाव बदलले: ${oldFullName} → ${current.fullNameMr} (भूतकाळातील तक्रारींचे मूळ संदर्भ जतन राहिले आहेत)`
    });

    return { ward: current };
  }

  setWardStatus(
    adminStaff: StaffUser,
    wardId: string,
    isActive: boolean
  ): { ward?: WardArea; error?: string; usageStats?: { residentCount: number; complaintCount: number } } {
    if (!this.isAdminStaff(adminStaff)) {
      return { error: 'केवळ अधिकृत पंचायत ॲडमिन प्रभाग स्थिती बदलू शकतात.' };
    }

    const data = localStorage.getItem(STORAGE_KEYS.WARDS);
    const allWards: WardArea[] = data ? JSON.parse(data) : INITIAL_WARDS;
    const index = allWards.findIndex(w => w.id === wardId);
    if (index === -1) {
      return { error: 'प्रभाग आढळला नाही.' };
    }

    const current = allWards[index];
    const usageStats = this.getWardUsage(current.villageId, current.fullNameMr);

    current.isActive = isActive;
    current.updatedAt = new Date().toISOString();
    allWards[index] = current;
    localStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(allWards));

    this.logWardAudit({
      actorStaffId: adminStaff.staffId || adminStaff.id,
      actorName: adminStaff.name,
      wardId: current.id,
      wardFullName: current.fullNameMr,
      action: isActive ? 'activated' : 'deactivated',
      details: isActive 
        ? `प्रभाग पुन्हा सक्रिय केला (${current.fullNameMr})` 
        : `प्रभाग निष्क्रिय केला (${current.fullNameMr}) - संदर्भ: ${usageStats.residentCount} नागरिक, ${usageStats.complaintCount} तक्रारी`
    });

    return { ward: current, usageStats };
  }

  getWardAuditLogs(villageId?: string): WardAuditLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WARD_AUDIT);
      const logs: WardAuditLog[] = data ? JSON.parse(data) : [];
      return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch {
      return [];
    }
  }

  private logWardAudit(entry: Omit<WardAuditLog, 'id' | 'timestamp'>) {
    try {
      const logs = this.getWardAuditLogs();
      logs.unshift({
        id: `aud-wd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      });
      localStorage.setItem(STORAGE_KEYS.WARD_AUDIT, JSON.stringify(logs.slice(0, 100)));
    } catch {
      // Safe fallback
    }
  }

  // Create new complaint
  createComplaint(data: {
    villageId: string;
    category: Complaint['category'];
    priority: PriorityLevel;
    title: string;
    description: string;
    ward: string;
    landmark: string;
    location?: Complaint['location'];
    photoUrl?: string;
    reporterId?: string;
    reporterName?: string;
    reporterPhone?: string;
    idempotencyKey?: string;
  }): { complaint: Complaint; isDuplicate: boolean } {
    const complaints = this.getAllComplaints();

    // Idempotency is a separate field. It must never double as a tracking
    // token: offline retry keys are low-entropy and predictable.
    if (data.idempotencyKey) {
      const existing = complaints.find(
        c => c.idempotencyKey === data.idempotencyKey || c.trackingToken === data.idempotencyKey
      );
      if (existing) {
        return { complaint: existing, isDuplicate: true };
      }
    }

    const nextNumber = 250422 + Math.floor(Math.random() * 800);
    const newId = `#GR${nextNumber}`;
    // Bearer credential: high entropy, never derived from the id or retry key.
    const trackingToken = generateTrackingToken();

    const currentRes = this.getCurrentResident();
    const reporterId = data.reporterId || currentRes?.authUid || 'guest';
    const reporterName = data.reporterName || currentRes?.name || 'नागरिक (Citizen)';
    const reporterPhone = data.reporterPhone || currentRes?.phone;

    const newComplaint: Complaint = {
      id: newId,
      trackingToken,
      idempotencyKey: data.idempotencyKey,
      reporterId,
      reporterName,
      reporterPhone,
      villageId: data.villageId,
      category: data.category,
      priority: data.priority,
      title: data.title,
      description: data.description,
      ward: data.ward,
      landmark: data.landmark,
      location: data.location,
      photoUrl: data.photoUrl,
      status: 'submitted',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      publicUpdates: [],
      internalNotes: [],
      events: [
        {
          id: `evt-${Date.now()}`,
          complaintId: newId,
          timestamp: new Date().toISOString(),
          actorName: data.reporterName || 'नागरिक',
          actorRole: 'resident',
          eventType: 'submitted',
          description: 'तक्रार यशस्वीरित्या नोंदवली गेली.',
          isPublic: true
        }
      ]
    };

    complaints.unshift(newComplaint);
    localStorage.setItem(this.complaintCacheKey, JSON.stringify(complaints));

    // Clear draft if any
    this.clearDraft();

    return { complaint: newComplaint, isDuplicate: false };
  }

  // Dual-mode async complaint creation (Supabase when configured, local fallback in demo mode only)
  async createComplaintAsync(data: {
    villageId: string;
    category: Complaint['category'];
    priority: PriorityLevel;
    title: string;
    description: string;
    ward: string;
    landmark: string;
    location?: Complaint['location'];
    photoFile?: File;
    photoUrl?: string;
    photoDataUrl?: string;
    reporterId?: string;
    reporterName?: string;
    reporterPhone?: string;
    idempotencyKey?: string;
  }): Promise<{ complaint?: Complaint; isDuplicate: boolean; error?: string }> {
    if (isStrictLiveMode) {
      if (!isSupabaseConfigured) {
        return { isDuplicate: false, error: 'NOT_CONFIGURED' };
      }

      const idempotencyKey = data.idempotencyKey || generateIdempotencyKey('SUB');
      const res = await supabaseService.createComplaintOnline({
        villageId: data.villageId,
        category: data.category,
        priority: data.priority,
        title: data.title,
        description: data.description,
        ward: data.ward,
        landmark: data.landmark,
        location: data.location,
        photoFile: data.photoFile,
        photoDataUrl: data.photoDataUrl || data.photoUrl,
        reporterName: data.reporterName,
        reporterPhone: data.reporterPhone,
        idempotencyKey
      });

      if (res.complaint) {
        const confirmed: Complaint = {
          ...res.complaint,
          idempotencyKey: res.complaint.idempotencyKey || idempotencyKey
        };
        this.upsertComplaintInCache(confirmed);
        this.clearDraft();
        return { complaint: confirmed, isDuplicate: Boolean(res.isDuplicate) };
      }

      return {
        isDuplicate: Boolean(res.isDuplicate),
        error: res.error || 'SUBMISSION_FAILED'
      };
    }

    // Demo mode only
    const localRes = this.createComplaint(data);
    return { complaint: localRes.complaint, isDuplicate: localRes.isDuplicate };
  }

  // Staff Update actions (Enforces role check)
  updateComplaintByStaff(
    complaintId: string,
    updates: {
      status?: ComplaintStatus;
      assignedDepartment?: string;
      assignedStaffId?: string;
      assignedStaffName?: string;
      publicMessage?: string;
      internalNote?: string;
      resolutionNote?: string;
      resolutionPhotoUrl?: string;
    },
    staff: StaffUser
  ): Complaint {
    const complaints = this.getAllComplaints();
    const index = complaints.findIndex(c => c.id === complaintId);
    if (index === -1) {
      throw new Error('तक्रार आढळली नाही (Complaint not found)');
    }

    const current = complaints[index];
    const now = new Date().toISOString();
    const nowFormatted = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + 
      ', ' + new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    // Status update
    if (updates.status && updates.status !== current.status) {
      current.status = updates.status;
      current.events.push({
        id: `evt-${Date.now()}-status`,
        complaintId,
        timestamp: now,
        actorName: staff.name,
        actorRole: 'staff',
        eventType: updates.status === 'resolved' ? 'resolved' : 'status_changed',
        description: `स्थिती बदल: ${updates.status}`,
        isPublic: true
      });
    }

    // Assignment update
    if (updates.assignedDepartment && updates.assignedDepartment !== current.assignedDepartment) {
      current.assignedDepartment = updates.assignedDepartment;
      current.assignedStaffId = updates.assignedStaffId || staff.id;
      current.assignedStaffName = updates.assignedStaffName || staff.name;
      current.events.push({
        id: `evt-${Date.now()}-assign`,
        complaintId,
        timestamp: now,
        actorName: staff.name,
        actorRole: 'staff',
        eventType: 'assigned',
        description: `तक्रार सोपवली: ${updates.assignedDepartment}`,
        isPublic: true
      });
    }

    // Public update
    if (updates.publicMessage && updates.publicMessage.trim()) {
      current.publicUpdates.push({
        id: `pub-${Date.now()}`,
        date: nowFormatted,
        message: updates.publicMessage.trim(),
        author: staff.name
      });
      current.events.push({
        id: `evt-${Date.now()}-pub`,
        complaintId,
        timestamp: now,
        actorName: staff.name,
        actorRole: 'staff',
        eventType: 'public_note',
        description: `सार्वजनिक प्रतिसाद: ${updates.publicMessage.trim().slice(0, 40)}...`,
        isPublic: true
      });
    }

    // Internal note
    if (updates.internalNote && updates.internalNote.trim()) {
      if (!current.internalNotes) current.internalNotes = [];
      current.internalNotes.push({
        id: `int-${Date.now()}`,
        date: nowFormatted,
        note: updates.internalNote.trim(),
        author: staff.name
      });
      current.events.push({
        id: `evt-${Date.now()}-int`,
        complaintId,
        timestamp: now,
        actorName: staff.name,
        actorRole: 'staff',
        eventType: 'internal_note',
        description: `अंतर्गत नोंद जोडली (Internal note added)`,
        isPublic: false
      });
    }

    // Resolution note
    if (updates.resolutionNote && updates.resolutionNote.trim()) {
      current.resolutionNote = updates.resolutionNote.trim();
      current.status = 'resolved';
      if (updates.resolutionPhotoUrl) {
        current.resolutionPhotoUrl = updates.resolutionPhotoUrl;
      }
      current.events.push({
        id: `evt-${Date.now()}-res`,
        complaintId,
        timestamp: now,
        actorName: staff.name,
        actorRole: 'staff',
        eventType: 'resolved',
        description: `तक्रार पूर्ण निकाली काढली: ${updates.resolutionNote.slice(0, 50)}...`,
        isPublic: true
      });
    }

    current.updatedAt = now;
    complaints[index] = current;
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));

    return current;
  }

  // Draft handling
  saveDraft(draft: ComplaintDraft) {
    localStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(draft));
  }

  getDraft(): ComplaintDraft | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DRAFTS);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  clearDraft() {
    localStorage.removeItem(STORAGE_KEYS.DRAFTS);
  }

  // Offline queue
  queueOfflineComplaint(draft: ComplaintDraft): { queued: boolean; photoDropped: boolean } {
    const queue = this.getOfflineQueue();
    draft.isQueuedOffline = true;
    draft.idempotencyKey = draft.idempotencyKey || generateIdempotencyKey('OFFLINE');

    // Retrying the same submission must not create a second queue entry.
    const existingIndex = queue.findIndex(item => item.idempotencyKey === draft.idempotencyKey);
    if (existingIndex >= 0) {
      queue[existingIndex] = draft;
    } else {
      queue.push(draft);
    }

    const persist = (items: ComplaintDraft[]) =>
      localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(items));

    try {
      persist(queue);
      return { queued: true, photoDropped: false };
    } catch {
      // A 5 MB photo becomes ~6.7 MB as base64 and can exceed the small
      // localStorage quota. Keep the complaint text rather than losing it all.
      if (!draft.photoDataUrl) return { queued: false, photoDropped: false };

      const withoutPhoto = queue.map(item =>
        item.idempotencyKey === draft.idempotencyKey
          ? { ...item, photoDataUrl: undefined }
          : item
      );
      try {
        persist(withoutPhoto);
        return { queued: true, photoDropped: true };
      } catch {
        return { queued: false, photoDropped: true };
      }
    }
  }

  getOfflineQueue(): ComplaintDraft[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  syncOfflineQueue(): number {
    // Never fall back to local demo queue resolution when Supabase mode is active.
    if (isStrictLiveMode) return 0;

    const queue = this.getOfflineQueue();
    if (queue.length === 0) return 0;

    let syncedCount = 0;
    const remaining: ComplaintDraft[] = [];

    for (const item of queue) {
      // Never delete an incomplete queued item. Keep it so the user can
      // recover it instead of losing the only copy of their complaint.
      if (!item.title || !item.ward || !item.category) {
        remaining.push(item);
        continue;
      }

      const res = this.createComplaint({
        villageId: item.villageId || 'shirur-rural',
        category: item.category,
        priority: item.priority || 'normal',
        title: item.title,
        description: item.description,
        ward: item.ward,
        landmark: item.landmark,
        location: item.location,
        photoUrl: item.photoDataUrl,
        reporterId: item.reporterId,
        reporterName: item.reporterName,
        reporterPhone: item.reporterPhone,
        idempotencyKey: item.idempotencyKey
      });
      if (res.complaint) syncedCount++;
    }

    if (remaining.length > 0) {
      localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(STORAGE_KEYS.OFFLINE_QUEUE);
    }
    return syncedCount;
  }

  // Asynchronous offline sync with idempotency keys, local cache update, and retry guarantee
  async syncOfflineQueueAsync(): Promise<{
    syncedCount: number;
    remainingCount: number;
    error?: string;
    syncedComplaints: Complaint[];
  }> {
    const queue = this.getOfflineQueue();
    if (queue.length === 0) {
      return { syncedCount: 0, remainingCount: 0, syncedComplaints: [] };
    }

    // Strict live mode guard: never silently fall back to local demo storage.
    if (isStrictLiveMode && !isSupabaseConfigured) {
      return {
        syncedCount: 0,
        remainingCount: queue.length,
        error: 'NOT_CONFIGURED',
        syncedComplaints: []
      };
    }

    let syncedCount = 0;
    let lastError: string | undefined;
    const syncedComplaints: Complaint[] = [];
    const remaining: ComplaintDraft[] = [];

    for (const item of queue) {
      if (!item.title || !item.ward || !item.category) {
        remaining.push(item);
        continue;
      }

      // Preserve existing key across retries, or generate a valid 128-bit key once.
      const idempotencyKey = item.idempotencyKey || generateIdempotencyKey('OFFLINE');
      const itemWithKey: ComplaintDraft =
        item.idempotencyKey === idempotencyKey ? item : { ...item, idempotencyKey };

      if (isStrictLiveMode) {
        try {
          const res = await supabaseService.createComplaintOnline({
            villageId: item.villageId || 'shirur-rural',
            category: item.category,
            priority: item.priority || 'normal',
            title: item.title,
            description: item.description,
            ward: item.ward,
            landmark: item.landmark,
            location: item.location,
            photoFile: item.photoDataUrl ? dataUrlToFile(item.photoDataUrl) : undefined,
            photoDataUrl: item.photoDataUrl,
            reporterName: item.reporterName,
            reporterPhone: item.reporterPhone,
            idempotencyKey
          });

          // Mark synced and update cache ONLY when the server actually confirms a record.
          if (res.complaint) {
            const confirmedComplaint: Complaint = {
              ...res.complaint,
              idempotencyKey: res.complaint.idempotencyKey || idempotencyKey
            };
            this.upsertComplaintInCache(confirmedComplaint);
            syncedComplaints.push(confirmedComplaint);
            syncedCount++;
          } else {
            lastError = res.error || lastError || 'SYNC_FAILED';
            remaining.push(itemWithKey);
          }
        } catch (err: any) {
          lastError = err?.message || lastError || 'SYNC_FAILED';
          remaining.push(itemWithKey);
        }
      } else {
        // Demo mode only
        const localRes = this.createComplaint({
          villageId: item.villageId || 'shirur-rural',
          category: item.category,
          priority: item.priority || 'normal',
          title: item.title,
          description: item.description,
          ward: item.ward,
          landmark: item.landmark,
          location: item.location,
          photoUrl: item.photoDataUrl,
          reporterId: item.reporterId,
          reporterName: item.reporterName,
          reporterPhone: item.reporterPhone,
          idempotencyKey
        });
        syncedComplaints.push(localRes.complaint);
        syncedCount++;
      }
    }

    if (remaining.length > 0) {
      localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(STORAGE_KEYS.OFFLINE_QUEUE);
    }

    return {
      syncedCount,
      remainingCount: remaining.length,
      error: lastError,
      syncedComplaints
    };
  }

  // Staff Session
  getCurrentStaffSession(): StaffUser | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_STAFF);
      if (!data) return null;
      const parsed = JSON.parse(data) as StaffUser;
      // Never leak a stale local demo staff session into explicit Supabase mode.
      if (
        isStrictLiveMode &&
        (!parsed.authUid || parsed.authUid.startsWith('staff-auth-'))
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  loginStaff(staffUser: StaffUser) {
    localStorage.setItem(STORAGE_KEYS.CURRENT_STAFF, JSON.stringify(staffUser));
  }

  logoutStaff() {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_STAFF);
  }

  // Announcements
  getAnnouncements(_villageId: string): Announcement[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS);
      const list: Announcement[] = data
        ? JSON.parse(data)
        : (isStrictLiveMode ? [] : INITIAL_ANNOUNCEMENTS);
      return list.filter(a => !a.isArchived);
    } catch {
      return isStrictLiveMode ? [] : INITIAL_ANNOUNCEMENTS;
    }
  }

  saveAnnouncement(announcement: Announcement, staff: StaffUser) {
    const data = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS);
    const list: Announcement[] = data ? JSON.parse(data) : INITIAL_ANNOUNCEMENTS;
    const existingIndex = list.findIndex(a => a.id === announcement.id);

    if (existingIndex >= 0) {
      list[existingIndex] = { ...announcement, authorName: staff.name };
    } else {
      list.unshift({ ...announcement, authorName: staff.name });
    }
    localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(list));
  }

  // Emergency Contacts
  getEmergencyContacts(_villageId: string): EmergencyContact[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EMERGENCY);
      return data ? JSON.parse(data) : (isStrictLiveMode ? [] : INITIAL_EMERGENCY_CONTACTS);
    } catch {
      return isStrictLiveMode ? [] : INITIAL_EMERGENCY_CONTACTS;
    }
  }

  saveEmergencyContact(contact: EmergencyContact) {
    const list = this.getEmergencyContacts(contact.villageId);
    const idx = list.findIndex(c => c.id === contact.id);
    if (idx >= 0) {
      list[idx] = contact;
    } else {
      list.push(contact);
    }
    localStorage.setItem(STORAGE_KEYS.EMERGENCY, JSON.stringify(list));
  }

  // Water Schedules
  getWaterSchedules(villageId: string): WaterSchedule[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.WATER_SCHEDULES);
      const list: WaterSchedule[] = data
        ? JSON.parse(data)
        : (isStrictLiveMode ? [] : INITIAL_WATER_SCHEDULES);
      return list.filter(w => w.villageId === villageId || !w.villageId);
    } catch {
      return isStrictLiveMode ? [] : INITIAL_WATER_SCHEDULES;
    }
  }

  saveWaterSchedule(schedule: WaterSchedule, staff: StaffUser): WaterSchedule {
    const data = localStorage.getItem(STORAGE_KEYS.WATER_SCHEDULES);
    const list: WaterSchedule[] = data ? JSON.parse(data) : INITIAL_WATER_SCHEDULES;
    const existingIndex = list.findIndex(s => s.id === schedule.id);

    const now = new Date().toISOString();
    const updatedSchedule: WaterSchedule = { 
      ...schedule, 
      updatedAt: now,
      publishedBy: `${staff.name} (${staff.roleTitleMr})`
    };

    if (existingIndex >= 0) {
      list[existingIndex] = updatedSchedule;
    } else {
      list.unshift(updatedSchedule);
    }

    localStorage.setItem(STORAGE_KEYS.WATER_SCHEDULES, JSON.stringify(list));

    // Automatically sync to resident village updates if published
    if (updatedSchedule.isPublished) {
      this.syncWaterScheduleToVillageUpdate(updatedSchedule, staff);
    }

    return updatedSchedule;
  }

  updateWaterScheduleStatus(
    scheduleId: string, 
    newStatus: WaterScheduleStatus, 
    reason: string | undefined, 
    estimatedRestorationTime: string | undefined, 
    staff: StaffUser
  ): WaterSchedule {
    const data = localStorage.getItem(STORAGE_KEYS.WATER_SCHEDULES);
    const list: WaterSchedule[] = data ? JSON.parse(data) : INITIAL_WATER_SCHEDULES;
    const schedule = list.find(s => s.id === scheduleId);
    if (!schedule) throw new Error('पाणीपुरवठा वेळापत्रक सापडले नाही');

    const prevStatus = schedule.status;
    schedule.status = newStatus;
    schedule.updatedAt = new Date().toISOString();
    if (reason) schedule.reasonForChange = reason;
    if (estimatedRestorationTime) schedule.estimatedRestorationTime = estimatedRestorationTime;

    const actionType: WaterScheduleChangeAudit['action'] = newStatus === 'delayed' ? 'delayed' 
      : newStatus === 'cancelled' ? 'cancelled' 
      : newStatus === 'live' ? 'status_update'
      : 'rescheduled';

    const auditEntry: WaterScheduleChangeAudit = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      changedBy: `${staff.name} (${staff.roleTitleMr})`,
      action: actionType,
      summary: `स्थिती बदल: ${prevStatus} ➔ ${newStatus}${reason ? ` (${reason})` : ''}`,
      previousStatus: prevStatus,
      newStatus: newStatus,
      reason
    };

    schedule.changeHistory.unshift(auditEntry);
    localStorage.setItem(STORAGE_KEYS.WATER_SCHEDULES, JSON.stringify(list));

    // Sync to village update
    this.syncWaterScheduleToVillageUpdate(schedule, staff);

    return schedule;
  }

  deleteWaterSchedule(scheduleId: string): void {
    const data = localStorage.getItem(STORAGE_KEYS.WATER_SCHEDULES);
    const list: WaterSchedule[] = data ? JSON.parse(data) : INITIAL_WATER_SCHEDULES;
    const filtered = list.filter(s => s.id !== scheduleId);
    localStorage.setItem(STORAGE_KEYS.WATER_SCHEDULES, JSON.stringify(filtered));
  }

  // Village Updates
  getVillageUpdates(villageId: string): VillageUpdate[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VILLAGE_UPDATES);
      const list: VillageUpdate[] = data
        ? JSON.parse(data)
        : (isStrictLiveMode ? [] : INITIAL_VILLAGE_UPDATES);
      return list
        .filter(u => u.isPublished && (u.villageId === villageId || !u.villageId))
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
    } catch {
      return isStrictLiveMode ? [] : INITIAL_VILLAGE_UPDATES;
    }
  }

  getAllVillageUpdatesForAdmin(villageId: string): VillageUpdate[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.VILLAGE_UPDATES);
      const list: VillageUpdate[] = data
        ? JSON.parse(data)
        : (isStrictLiveMode ? [] : INITIAL_VILLAGE_UPDATES);
      return list.filter(u => u.villageId === villageId || !u.villageId);
    } catch {
      return isStrictLiveMode ? [] : INITIAL_VILLAGE_UPDATES;
    }
  }

  publishVillageUpdate(update: VillageUpdate, staff: StaffUser): VillageUpdate {
    const data = localStorage.getItem(STORAGE_KEYS.VILLAGE_UPDATES);
    const list: VillageUpdate[] = data ? JSON.parse(data) : INITIAL_VILLAGE_UPDATES;
    const idx = list.findIndex(u => u.id === update.id);

    const now = new Date().toISOString();
    const finalUpdate: VillageUpdate = {
      ...update,
      authorName: staff.name,
      authorRole: staff.roleTitleMr,
      publishedAt: now
    };

    if (idx >= 0) {
      list[idx] = finalUpdate;
    } else {
      list.unshift(finalUpdate);
    }

    localStorage.setItem(STORAGE_KEYS.VILLAGE_UPDATES, JSON.stringify(list));
    return finalUpdate;
  }

  private syncWaterScheduleToVillageUpdate(schedule: WaterSchedule, staff: StaffUser) {
    const updates = this.getAllVillageUpdatesForAdmin(schedule.villageId);
    const existingIdx = updates.findIndex(u => u.relatedWaterScheduleId === schedule.id);

    const isDelayed = schedule.status === 'delayed';
    const isCancelled = schedule.status === 'cancelled';

    const updateType: VillageUpdate['type'] = isDelayed ? 'water_delayed' 
      : isCancelled ? 'water_cancelled' 
      : 'water_supply';

    const statusTone: VillageUpdate['statusTone'] = isCancelled ? 'danger' 
      : isDelayed ? 'warning' 
      : 'info';

    const statusTextMr = isCancelled ? 'रद्द (Cancelled)'
      : isDelayed ? 'विलंब (Delayed)'
      : schedule.status === 'live' ? 'सुरू आहे (Live Supply)'
      : 'नियोजित (Scheduled)';

    const syncUpdate: VillageUpdate = {
      id: existingIdx >= 0 ? updates[existingIdx].id : `upd-ws-${schedule.id}`,
      villageId: schedule.villageId,
      type: updateType,
      titleMr: schedule.title,
      titleHi: schedule.title,
      titleEn: schedule.title,
      contentMr: schedule.message + (schedule.reasonForChange ? ` • कारण: ${schedule.reasonForChange}` : '') + (schedule.estimatedRestorationTime ? ` • पूर्ववत वेळ: ${schedule.estimatedRestorationTime}` : ''),
      contentHi: schedule.message + (schedule.reasonForChange ? ` • कारण: ${schedule.reasonForChange}` : '') + (schedule.estimatedRestorationTime ? ` • बहाली समय: ${schedule.estimatedRestorationTime}` : ''),
      contentEn: schedule.message + (schedule.reasonForChange ? ` • Reason: ${schedule.reasonForChange}` : '') + (schedule.estimatedRestorationTime ? ` • Est. Resumption: ${schedule.estimatedRestorationTime}` : ''),
      ward: schedule.ward,
      date: schedule.date,
      timeRange: `${schedule.startTime} - ${schedule.endTime}`,
      statusTextMr,
      statusTextHi: statusTextMr,
      statusTextEn: schedule.status.toUpperCase(),
      statusTone,
      isUrgent: isDelayed || isCancelled,
      relatedWaterScheduleId: schedule.id,
      authorName: staff.name,
      authorRole: staff.roleTitleMr,
      publishedAt: new Date().toISOString(),
      isPublished: schedule.isPublished
    };

    if (existingIdx >= 0) {
      updates[existingIdx] = syncUpdate;
    } else {
      updates.unshift(syncUpdate);
    }

    localStorage.setItem(STORAGE_KEYS.VILLAGE_UPDATES, JSON.stringify(updates));
  }
}

export const storage = new StorageService();
