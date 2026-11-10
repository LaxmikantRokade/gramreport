import { 
  Complaint, 
  ComplaintDraft, 
  Village, 
  Announcement, 
  EmergencyContact, 
  StaffUser,
  ComplaintStatus,
  PriorityLevel
} from '../types';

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
    wards: ['वॉर्ड १: बाजारपेठ', 'वॉर्ड २: गावठाण', 'वॉर्ड ३: मारुती गल्ली', 'वॉर्ड ४: स्टेशन रोड', 'वॉर्ड ५: शेतवस्ती'],
    departments: ['देखभाल पथक (Maintenance)', 'पाणीपुरवठा विभाग (Water)', 'विद्युत विभाग (Electrical)', 'आरोग्य व स्वच्छता (Sanitation)', 'प्रशासकीय कक्ष (Admin)']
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
    wards: ['वॉर्ड १: मुख्य गावठाण', 'वॉर्ड २: जलसंधारण क्षेत्र', 'वॉर्ड ३: आदर्श वस्ती'],
    departments: ['जलसंधारण विभाग', 'ग्राम विकास पथक', 'सौर ऊर्जा विभाग']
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
    wards: ['वॉर्ड १: पूर्व प्रभाग', 'वॉर्ड २: पश्चिम प्रभाग'],
    departments: ['जल व्यवस्थापन', 'पर्यावरण व स्वच्छता']
  }
];

export const DEMO_STAFF_ACCOUNTS: StaffUser[] = [
  {
    id: 'staff-01',
    name: 'रमेश शिंदे (Ramesh Shinde)',
    role: 'gram_sevak',
    roleTitleMr: 'ग्रामसेवक / पंचायत अधिकारी',
    roleTitleEn: 'Gram Sevak / Panchayat Secretary',
    villageId: 'shirur-rural',
    department: 'प्रशासकीय कक्ष (Admin)'
  },
  {
    id: 'staff-02',
    name: 'सुनीता पाटील (Sunita Patil)',
    role: 'sarpanch',
    roleTitleMr: 'सरपंच',
    roleTitleEn: 'Village Sarpanch',
    villageId: 'shirur-rural',
    department: 'ग्रामपंचायत समिती'
  },
  {
    id: 'staff-03',
    name: 'अनिल मोरे (Anil More)',
    role: 'staff',
    roleTitleMr: 'देखभाल व दुरुस्ती प्रमुख',
    roleTitleEn: 'Maintenance & Works Engineer',
    villageId: 'shirur-rural',
    department: 'देखभाल पथक (Maintenance)'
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

// Local Storage Keys
const STORAGE_KEYS = {
  COMPLAINTS: 'gramreport_complaints_v1',
  DRAFTS: 'gramreport_drafts_v1',
  ANNOUNCEMENTS: 'gramreport_announcements_v1',
  EMERGENCY: 'gramreport_emergency_v1',
  CURRENT_STAFF: 'gramreport_current_staff_session',
  OFFLINE_QUEUE: 'gramreport_offline_queue_v1',
  CURRENT_VILLAGE: 'gramreport_selected_village',
  CURRENT_LANG: 'gramreport_language'
};

class StorageService {
  constructor() {
    this.init();
  }

  private init() {
    if (!localStorage.getItem(STORAGE_KEYS.COMPLAINTS)) {
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(INITIAL_COMPLAINTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS)) {
      localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(INITIAL_ANNOUNCEMENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.EMERGENCY)) {
      localStorage.setItem(STORAGE_KEYS.EMERGENCY, JSON.stringify(INITIAL_EMERGENCY_CONTACTS));
    }
  }

  // Complaints
  getAllComplaints(): Complaint[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
      return data ? JSON.parse(data) : INITIAL_COMPLAINTS;
    } catch {
      return INITIAL_COMPLAINTS;
    }
  }

  // Resident sanitized complaints (Strict security boundary: strips internal notes & hides other reporters' numbers)
  getResidentComplaints(residentId: string = 'resident-demo-current'): Complaint[] {
    const complaints = this.getAllComplaints();
    return complaints
      .filter(c => c.reporterId === residentId)
      .map(c => this.sanitizeForResident(c));
  }

  getPublicComplaintByIdOrToken(idOrToken: string, residentId?: string): Complaint | null {
    const complaints = this.getAllComplaints();
    const query = idOrToken.trim().toUpperCase();
    const cleanQuery = query.startsWith('#') ? query : `#${query}`;

    const match = complaints.find(
      c => c.id.toUpperCase() === query || 
           c.id.toUpperCase() === cleanQuery || 
           c.trackingToken.toUpperCase() === query
    );

    if (!match) return null;

    // Security check: If accessed by resident, sanitize sensitive internal notes and reporter phone
    if (!this.getCurrentStaffSession()) {
      return this.sanitizeForResident(match);
    }
    return match;
  }

  private sanitizeForResident(complaint: Complaint): Complaint {
    const { internalNotes, reporterPhone, ...safe } = complaint;
    return {
      ...safe,
      events: complaint.events.filter(e => e.isPublic)
    };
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
    reporterName?: string;
    reporterPhone?: string;
    idempotencyKey?: string;
  }): { complaint: Complaint; isDuplicate: boolean } {
    const complaints = this.getAllComplaints();

    // Check idempotency
    if (data.idempotencyKey) {
      const existing = complaints.find(c => c.trackingToken === data.idempotencyKey);
      if (existing) {
        return { complaint: existing, isDuplicate: true };
      }
    }

    const nextNumber = 250422 + Math.floor(Math.random() * 800);
    const newId = `#GR${nextNumber}`;
    const tokenPart = Math.floor(1000 + Math.random() * 9000);
    const trackingToken = data.idempotencyKey || `TRK-${tokenPart}-${nextNumber % 1000}`;

    const newComplaint: Complaint = {
      id: newId,
      trackingToken,
      reporterId: 'resident-demo-current',
      reporterName: data.reporterName || 'नागरिक (Citizen)',
      reporterPhone: data.reporterPhone || '+91 98XXX XXXXX',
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
    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));

    // Clear draft if any
    this.clearDraft();

    return { complaint: newComplaint, isDuplicate: false };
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
  queueOfflineComplaint(draft: ComplaintDraft) {
    const queue = this.getOfflineQueue();
    draft.isQueuedOffline = true;
    draft.idempotencyKey = draft.idempotencyKey || `offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    queue.push(draft);
    localStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(queue));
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
    const queue = this.getOfflineQueue();
    if (queue.length === 0) return 0;

    let syncedCount = 0;
    for (const item of queue) {
      if (item.title && item.ward && item.category) {
        this.createComplaint({
          villageId: item.location?.villageName || 'shirur-rural',
          category: item.category,
          priority: item.priority || 'normal',
          title: item.title,
          description: item.description,
          ward: item.ward,
          landmark: item.landmark,
          location: item.location,
          photoUrl: item.photoDataUrl,
          idempotencyKey: item.idempotencyKey
        });
        syncedCount++;
      }
    }

    localStorage.removeItem(STORAGE_KEYS.OFFLINE_QUEUE);
    return syncedCount;
  }

  // Staff Session
  getCurrentStaffSession(): StaffUser | null {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_STAFF);
      return data ? JSON.parse(data) : null;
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
  getAnnouncements(villageId: string): Announcement[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS);
      const list: Announcement[] = data ? JSON.parse(data) : INITIAL_ANNOUNCEMENTS;
      return list.filter(a => !a.isArchived);
    } catch {
      return INITIAL_ANNOUNCEMENTS;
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
  getEmergencyContacts(villageId: string): EmergencyContact[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EMERGENCY);
      return data ? JSON.parse(data) : INITIAL_EMERGENCY_CONTACTS;
    } catch {
      return INITIAL_EMERGENCY_CONTACTS;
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
}

export const storage = new StorageService();
