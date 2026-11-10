import { Language } from '../types';

export const translations = {
  mr: {
    appName: 'GramReport',
    villageTagline: 'आपले गाव • स्वच्छ गाव • सुंदर गाव',
    appSubheading: 'पारदर्शक तक्रार निवारण. तत्पर सेवा. समृद्ध गाव.',
    selectLanguage: 'भाषा निवडा',
    offlineStatus: 'इंटरनेट बंद आहे (ऑफलाइन मोड)',
    onlineStatus: 'इंटरनेट सुरू आहे (ऑनलाइन)',
    syncNotice: 'स्थानिक मसुदा लवकरच सिंक होईल',
    
    // Roles
    residentRole: 'नागरिक',
    staffRole: 'ग्रामपंचायत कर्मचारी',
    switchRoleNotice: 'भूमिका नियंत्रण: कर्मचारी प्रवेश सुरक्षित प्रमाणीकरणाने मर्यादित आहे.',
    demoModeNotice: 'डेमो मोड: डेटा स्थानिक पातळीवर सुरक्षित आहे.',
    
    // Resident Home
    greetingResident: 'नमस्कार!',
    residentWelcomeDesc: 'आपल्या गावातील समस्या सहज नोंदवा आणि प्रगतीवर लक्ष ठेवा.',
    reportIssueBtn: 'तक्रार नोंदवा',
    myComplaintsTitle: 'माझ्या तक्रारी',
    viewAll: 'सर्व पहा',
    noComplaintsYet: 'कोणतीही तक्रार नोंदवलेली नाही.',
    announcementsTitle: 'सूचना व परिपत्रके',
    emergencyTitle: 'आपत्कालीन संपर्क',
    trackComplaintBanner: 'तक्रार क्रमांक टाकून स्थिती तपासा',
    enterComplaintIdPlaceholder: 'उदा. #GR250421 किंवा टोकन...',
    trackBtn: 'स्थिती पहा',
    
    // New Complaint Form
    newComplaintTitle: 'नवीन तक्रार',
    stepCategory: 'समस्या प्रकार निवडा',
    stepPriority: 'प्राधान्य',
    stepDetails: 'तपशील भरा',
    stepMedia: 'फोटो जोडा',
    stepLocation: 'ठिकाण',
    
    categories: {
      road: 'रस्ता',
      water: 'पाणीपुरवठा',
      electricity: 'वीज',
      waste: 'कचरा',
      cleanliness: 'स्वच्छता',
      other: 'इतर'
    },
    
    priorities: {
      normal: 'सामान्य',
      high: 'महत्वाचे',
      urgent: 'तातडीचे'
    },
    priorityHints: {
      normal: 'नियमित कामे व देखभाल (३-५ दिवस)',
      high: 'दैनंदिन अडथळे किंवा धोका (२४-४८ तास)',
      urgent: 'तातडीचा धोका, अपघात किंवा मुख्य जलवाहिनी फुटणे'
    },
    
    titleLabel: 'शीर्षक',
    titlePlaceholder: 'उदा. मुख्य रस्त्यावरील खड्डे किंवा नळाला पाणी नाही',
    descLabel: 'तपशील',
    descPlaceholder: 'समस्येचे सविस्तर वर्णन करा. किती दिवसांपासून समस्या आहे ते नमूद करा...',
    wardLabel: 'वॉर्ड / प्रभाग निवडा',
    selectWard: 'वॉर्ड निवडा',
    landmarkLabel: 'जवळची खूण / लँडमार्क',
    landmarkPlaceholder: 'उदा. प्राथमिक शाळेजवळ, मारुती मंदिराजवळ',
    
    photoTitle: 'फोटो जोडा (पर्यायी)',
    photoHint: 'समस्येचा स्पष्ट फोटो जोडल्यास दुरुस्ती जलद होते.',
    addPhotoBtn: 'फोटो जोडा',
    changePhotoBtn: 'फोटो बदला',
    removePhotoBtn: 'काढून टाका',
    
    locationTitle: 'ठिकाण (GPS)',
    locationRequestedExplain: 'ग्रामपंचायत कर्मचाऱ्यांना समस्येचे अचूक ठिकाण शोधण्यासाठी स्थान वापरले जाते. हे पूर्णपणे ऐच्छिक आहे.',
    detectLocationBtn: 'माझे अचूक स्थान घ्या',
    locationDetected: 'स्थान निश्चित केले आहे',
    
    offlineDraftNotice: 'ऑफलाईन मसुदा',
    offlineDraftSub: 'इंटरनेट नसल्यास तक्रार फोनमध्ये सेव्ह राहील आणि नेटवर्क आल्यावर पाठवली जाईल.',
    saveDraftBtn: 'मसुदा सेव्ह करा',
    draftSavedMsg: 'मसुदा या फोनमध्ये सेव्ह करण्यात आला आहे.',
    submitComplaintBtn: 'तक्रार पाठवा',
    submittingBtn: 'तक्रार पाठवत आहे...',
    
    // Privacy
    privacyNoticeTitle: 'नागरिक गोपनीयता हमी',
    privacyNoticeBody: 'तुमचा मोबाईल नंबर व वैयक्तिक माहिती इतर नागरिकांना किंवा सार्वजनिकरीत्या दिसणार नाही. अंतर्गत शेरे फक्त कर्मचाऱ्यांनाच दिसतात.',
    
    // Confirmation
    confirmationTitle: 'तक्रार यशस्वीरित्या नोंदवली!',
    confirmationOfflineTitle: 'तक्रार मसुद्यात जतन केली!',
    complaintIdLabel: 'तक्रार क्रमांक',
    trackingTokenLabel: 'सुरक्षित ट्रॅकिंग कोड',
    copyIdSuccess: 'तक्रार क्रमांक कॉपी झाला!',
    offlineNoticeSuccess: 'ही तक्रार तुमच्या डिव्हाइसवर जतन केली आहे — पंचायत कार्यालयाकडे नेटवर्क आल्यावर सादर केली जाईल.',
    trackComplaintBtn: 'तक्रार स्थिती पहा',
    backToHomeBtn: 'मुख्य पृष्ठावर जा',
    
    // Complaint Tracking
    trackingTitle: 'तक्रार स्थिती',
    progressTimeline: 'प्रगती',
    timelineSteps: {
      submitted: 'नोंदवली',
      submittedDesc: 'तक्रार यशस्वीपणे नोंदवली.',
      reviewed: 'पुनरावलोकन',
      reviewedDesc: 'तक्रार तपासली गेली आहे.',
      in_progress: 'कार्यवाहीत',
      in_progressDesc: 'समस्या सोडवण्यासाठी काम सुरू आहे.',
      resolved: 'निकाली',
      resolvedDesc: 'समस्या यशस्वीपणे सोडवली गेली आहे.'
    },
    publicUpdateTitle: 'सार्वजनिक अद्यतन',
    publicUpdateHint: 'नागरिकांसाठी कर्मचाऱ्यांनी दिलेली माहिती',
    noUpdatesYet: 'अद्याप सार्वजनिक अद्यतन जोडलेले नाही.',
    assignedToLabel: 'सोपविलेले पथक',
    resolvedProofTitle: 'काम पूर्ण झाल्याचा फोटो व शेरा',
    resolutionNoteLabel: 'निवारण शेरा',
    
    // Staff Screens
    staffPortalTitle: 'GramReport - कर्मचारी कक्ष',
    staffGreeting: 'नमस्कार, कर्मचारी!',
    staffWelcomeDesc: 'गावातील तक्रारींचे व्यवस्थापन व निवारण करा.',
    kpiPending: 'प्रलंबित',
    kpiAssigned: 'सोपविलेल्या',
    kpiResolved: 'निकाली',
    kpiOverdue: 'मुदत ओलांडलेल्या',
    
    searchPlaceholder: 'तक्रार क्र., शीर्षक किंवा वॉर्ड शोधा...',
    filterAll: 'सर्व स्थिती',
    queueTitle: 'तक्रार यादी',
    emptyQueue: 'कोणतीही तक्रार आढळली नाही.',
    
    // Staff Detail
    staffDetailTitle: 'तक्रार तपशील',
    locationSection: 'स्थान व नकाशा',
    assignSection: 'सोपविणे',
    assignDepartmentSelect: 'विभाग किंवा पथक निवडा',
    statusSection: 'स्थिती अद्यतनित करा',
    publicResponseLabel: 'सार्वजनिक प्रतिसाद (नागरिकांना दिसेल)',
    publicResponsePlaceholder: 'नागरिकांना दिसणारा प्रगती अहवाल लिहा...',
    internalNotesLabel: 'अंतर्गत नोंद (फक्त कर्मचाऱ्यांसाठी)',
    internalNotesPlaceholder: 'साहित्य मागणी, पर्यवेक्षण किंवा गोपनीय शेरा लिहा...',
    internalNoticeBadge: 'गोपनीय: हे नागरिकांना कधीही दिसणार नाही',
    updateActionBtn: 'माहिती अद्यतनित करा',
    resolveActionBtn: 'निकाली काढा (Resolve)',
    resolveModalTitle: 'तक्रार निवारण निश्चित करा',
    resolveReasonLabel: 'निवारण शेरा (बंधनकारक)',
    resolveReasonPlaceholder: 'काम कशा प्रकारे पूर्ण झाले ते लिहा...',
    addResolutionPhoto: 'काम पूर्ण झाल्याचा पुरावा फोटो (पर्यायी)',
    confirmResolveBtn: 'समस्या पूर्ण निकाली काढा',
    historyAuditTitle: 'इतिहास व ऑडिट ट्रेल',
    
    // Staff Management
    manageAnnouncementsTitle: 'सूचना व्यवस्थापन',
    newAnnouncementBtn: 'नवीन सूचना तयार करा',
    emergencyContactsTitle: 'आपत्कालीन संपर्क व्यवस्थापन',
    addContactBtn: 'नवीन संपर्क जोडा',
    
    // Validation
    valCategoryRequired: 'कृपया समस्येचा प्रकार निवडा.',
    valTitleRequired: 'कृपया किमान ५ अक्षरांचे शीर्षक द्या.',
    valDescRequired: 'कृपया समस्येचे किमान १० अक्षरांचे वर्णन लिहा.',
    valWardRequired: 'कृपया वॉर्ड निवडा.',
    valResolutionRequired: 'तक्रार निकाली काढण्यासाठी निवारण शेरा बंधनकारक आहे.',
    
    // Common
    cancel: 'रद्द करा',
    save: 'जतन करा',
    close: 'बंद करा',
    copy: 'कॉपी करा',
    callNow: 'कॉल करा',
    verifiedPanchayat: 'ग्रामपंचायत अधिकृत',
    sampleNotice: 'नमुना डेटा (डेमो)'
  },
  hi: {
    appName: 'GramReport',
    villageTagline: 'हमारा गाँव • स्वच्छ गाँव • सुंदर गाँव',
    appSubheading: 'पारदर्शी शिकायत निवारण। त्वरित सेवा। सशक्त गाँव।',
    selectLanguage: 'भाषा चुनें',
    offlineStatus: 'इंटरनेट बंद है (ऑफलाइन मोड)',
    onlineStatus: 'इंटरनेट चालू है (ऑनलाइन)',
    syncNotice: 'स्थानीय ड्राफ्ट जल्द सिंक होगा',
    
    residentRole: 'नागरिक',
    staffRole: 'ग्राम पंचायत कर्मचारी',
    switchRoleNotice: 'भूमिका नियंत्रण: कर्मचारी पहुँच सुरक्षित प्रमाणीकरण से सीमित है।',
    demoModeNotice: 'डेमो मोड: डेटा स्थानीय रूप से सुरक्षित है।',
    
    greetingResident: 'नमस्कार!',
    residentWelcomeDesc: 'अपने गाँव की समस्याएँ आसानी से दर्ज करें और प्रगति पर नज़र रखें।',
    reportIssueBtn: 'शिकायत दर्ज करें',
    myComplaintsTitle: 'मेरी शिकायतें',
    viewAll: 'सभी देखें',
    noComplaintsYet: 'कोई शिकायत दर्ज नहीं की गई है।',
    announcementsTitle: 'सूचना एवं परिपत्र',
    emergencyTitle: 'आपातकालीन संपर्क',
    trackComplaintBanner: 'शिकायत क्रमांक डालकर स्थिति जांचें',
    enterComplaintIdPlaceholder: 'उदा. #GR250421 या टोकन...',
    trackBtn: 'स्थिति देखें',
    
    newComplaintTitle: 'नई शिकायत',
    stepCategory: 'समस्या का प्रकार चुनें',
    stepPriority: 'प्राथमिकता',
    stepDetails: 'विवरण भरें',
    stepMedia: 'फोटो जोड़ें',
    stepLocation: 'स्थान',
    
    categories: {
      road: 'सड़क',
      water: 'जल आपूर्ति',
      electricity: 'बिजली',
      waste: 'कचरा',
      cleanliness: 'स्वच्छता',
      other: 'अन्य'
    },
    
    priorities: {
      normal: 'सामान्य',
      high: 'महत्वपूर्ण',
      urgent: 'अति आवश्यक'
    },
    priorityHints: {
      normal: 'नियमित कार्य व रखरखाव (३-५ दिन)',
      high: 'दैनिक बाधा या जोखिम (२४-४८ घंटे)',
      urgent: 'तत्काल खतरा, दुर्घटना या मुख्य पाइपलाइन फटना'
    },
    
    titleLabel: 'शीर्षक',
    titlePlaceholder: 'उदा. मुख्य सड़क पर गड्ढे या नल में पानी नहीं',
    descLabel: 'विवरण',
    descPlaceholder: 'समस्या का विस्तृत विवरण दें...',
    wardLabel: 'वार्ड / क्षेत्र चुनें',
    selectWard: 'वार्ड चुनें',
    landmarkLabel: 'निकटतम पहचान / लैंडमार्क',
    landmarkPlaceholder: 'उदा. प्राथमिक विद्यालय के पास, मंदिर के सामने',
    
    photoTitle: 'फोटो जोड़ें (वैकल्पिक)',
    photoHint: 'स्पष्ट फोटो जोड़ने से समाधान में आसानी होती है।',
    addPhotoBtn: 'फोटो जोड़ें',
    changePhotoBtn: 'फोटो बदलें',
    removePhotoBtn: 'हटाएं',
    
    locationTitle: 'स्थान (GPS)',
    locationRequestedExplain: 'कर्मचारियों को सटीक स्थान तक पहुँचने के लिए लोकेशन ली जाती है। यह ऐच्छिक है।',
    detectLocationBtn: 'सटीक स्थान प्राप्त करें',
    locationDetected: 'स्थान प्राप्त हुआ',
    
    offlineDraftNotice: 'ऑफलाइन ड्राफ्ट',
    offlineDraftSub: 'इंटरनेट न होने पर शिकायत डिवाइस में सुरक्षित रहेगी और नेटवर्क आने पर भेजी जाएगी।',
    saveDraftBtn: 'ड्राफ्ट सहेजें',
    draftSavedMsg: 'ड्राफ्ट इस डिवाइस में सुरक्षित किया गया है।',
    submitComplaintBtn: 'शिकायत भेजें',
    submittingBtn: 'शिकायत भेजी जा रही है...',
    
    privacyNoticeTitle: 'नागरिक गोपनीयता सुरक्षा',
    privacyNoticeBody: 'आपका फ़ोन नंबर और व्यक्तिगत जानकारी अन्य नागरिकों को नहीं दिखेगी। आंतरिक टिप्पणियाँ केवल कर्मचारियों के लिए हैं।',
    
    confirmationTitle: 'शिकायत सफलतापूर्वक दर्ज हुई!',
    confirmationOfflineTitle: 'शिकायत ड्राफ्ट में सुरक्षित की गई!',
    complaintIdLabel: 'शिकायत क्रमांक',
    trackingTokenLabel: 'सुरक्षित ट्रैकिंग कोड',
    copyIdSuccess: 'शिकायत क्रमांक कॉपी हो गया!',
    offlineNoticeSuccess: 'यह शिकायत आपके डिवाइस पर सुरक्षित है — नेटवर्क आने पर पंचायत को प्राप्त होगी।',
    trackComplaintBtn: 'शिकायत की स्थिति देखें',
    backToHomeBtn: 'मुख्य पृष्ठ पर जाएँ',
    
    trackingTitle: 'शिकायत स्थिति',
    progressTimeline: 'प्रगति',
    timelineSteps: {
      submitted: 'दर्ज हुई',
      submittedDesc: 'शिकायत सफलतापूर्वक दर्ज की गई।',
      reviewed: 'समीक्षित',
      reviewedDesc: 'शिकायत की समीक्षा की गई है।',
      in_progress: 'प्रगति पर',
      in_progressDesc: 'समस्या निवारण कार्य जारी है।',
      resolved: 'निस्तारित',
      resolvedDesc: 'समस्या का सफलतापूर्वक समाधान किया गया।'
    },
    publicUpdateTitle: 'सार्वजनिक अपडेट',
    publicUpdateHint: 'नागरिकों के लिए कर्मचारियों द्वारा दी गई जानकारी',
    noUpdatesYet: 'अभी कोई सार्वजनिक अपडेट नहीं है।',
    assignedToLabel: 'सौंपा गया दल',
    resolvedProofTitle: 'कार्य पूर्ण होने का प्रमाण व टिप्पणी',
    resolutionNoteLabel: 'निस्तारण टिप्पणी',
    
    staffPortalTitle: 'GramReport - कर्मचारी कक्ष',
    staffGreeting: 'नमस्कार, कर्मचारी!',
    staffWelcomeDesc: 'गाँव की शिकायतों का प्रबंधन एवं निस्तारण करें।',
    kpiPending: 'लंबित',
    kpiAssigned: 'सौंपी गई',
    kpiResolved: 'निस्तारित',
    kpiOverdue: 'समय सीमा पार',
    
    searchPlaceholder: 'शिकायत क्र., शीर्षक या वार्ड खोजें...',
    filterAll: 'सभी स्थितियाँ',
    queueTitle: 'शिकायत सूची',
    emptyQueue: 'कोई शिकायत नहीं मिली।',
    
    staffDetailTitle: 'शिकायत विवरण',
    locationSection: 'स्थान व मानचित्र',
    assignSection: 'सौंपें',
    assignDepartmentSelect: 'विभाग या दल चुनें',
    statusSection: 'स्थिति अपडेट करें',
    publicResponseLabel: 'सार्वजनिक उत्तर (नागरिकों को दिखेगा)',
    publicResponsePlaceholder: 'नागरिकों के लिए प्रगति रिपोर्ट लिखें...',
    internalNotesLabel: 'आंतरिक टिप्पणी (केवल कर्मचारियों के लिए)',
    internalNotesPlaceholder: 'सामग्री मांग, पर्यवेक्षण या गोपनीय नोट लिखें...',
    internalNoticeBadge: 'गोपनीय: यह नागरिकों को कभी नहीं दिखेगा',
    updateActionBtn: 'जानकारी अपडेट करें',
    resolveActionBtn: 'निस्तारित करें (Resolve)',
    resolveModalTitle: 'शिकायत निस्तारण पुष्टि',
    resolveReasonLabel: 'निस्तारण विवरण (अनिवार्य)',
    resolveReasonPlaceholder: 'कार्य किस प्रकार पूरा हुआ लिखें...',
    addResolutionPhoto: 'कार्य पूर्णता प्रमाण फोटो (वैकल्पिक)',
    confirmResolveBtn: 'समस्या पूर्ण निस्तारित करें',
    historyAuditTitle: 'इतिहास व ऑडिट ट्रेल',
    
    manageAnnouncementsTitle: 'सूचना प्रबंधन',
    newAnnouncementBtn: 'नई सूचना जोड़ें',
    emergencyContactsTitle: 'आपातकालीन संपर्क प्रबंधन',
    addContactBtn: 'नया संपर्क जोड़ें',
    
    valCategoryRequired: 'कृपया समस्या का प्रकार चुनें।',
    valTitleRequired: 'कृपया कम से कम ५ अक्षरों का शीर्षक दें।',
    valDescRequired: 'कृपया समस्या का कम से कम १० अक्षरों का विवरण लिखें।',
    valWardRequired: 'कृपया वार्ड चुनें।',
    valResolutionRequired: 'शिकायत निस्तारण के लिए विवरण अनिवार्य है।',
    
    cancel: 'रद्द करें',
    save: 'सहेजें',
    close: 'बंद करें',
    copy: 'कॉपी करें',
    callNow: 'कॉल करें',
    verifiedPanchayat: 'ग्राम पंचायत अधिकृत',
    sampleNotice: 'नमूना डेटा (डेमो)'
  },
  en: {
    appName: 'GramReport',
    villageTagline: 'Our Village • Clean Village • Beautiful Village',
    appSubheading: 'Transparent village grievance redressal for rural Maharashtra.',
    selectLanguage: 'Select Language',
    offlineStatus: 'Offline Mode (No Internet)',
    onlineStatus: 'Online (Connected)',
    syncNotice: 'Local queue will synchronize when connected',
    
    residentRole: 'Resident',
    staffRole: 'Panchayat Staff',
    switchRoleNotice: 'Role boundary: Staff access is restricted by server authorization.',
    demoModeNotice: 'Demo Mode: Data stored locally with role safeguards.',
    
    greetingResident: 'Hello!',
    residentWelcomeDesc: 'Easily report village issues and track their progress transparently.',
    reportIssueBtn: 'Report an issue',
    myComplaintsTitle: 'My Complaints',
    viewAll: 'View all',
    noComplaintsYet: 'No complaints submitted yet.',
    announcementsTitle: 'Announcements',
    emergencyTitle: 'Emergency Contacts',
    trackComplaintBanner: 'Have a complaint ID? Track status directly',
    enterComplaintIdPlaceholder: 'e.g. #GR250421 or tracking token...',
    trackBtn: 'Track Status',
    
    newComplaintTitle: 'New Complaint',
    stepCategory: 'Select Category',
    stepPriority: 'Priority',
    stepDetails: 'Provide Details',
    stepMedia: 'Add Photo',
    stepLocation: 'Location',
    
    categories: {
      road: 'Roads',
      water: 'Water Supply',
      electricity: 'Electricity',
      waste: 'Waste Management',
      cleanliness: 'Cleanliness',
      other: 'Other'
    },
    
    priorities: {
      normal: 'Normal',
      high: 'High',
      urgent: 'Urgent'
    },
    priorityHints: {
      normal: 'Standard village maintenance (3-5 days turnaround)',
      high: 'Disrupts daily life or poses safety concern (24-48 hours)',
      urgent: 'Immediate hazard, pipeline burst, or active electrical hazard'
    },
    
    titleLabel: 'Issue Title',
    titlePlaceholder: 'e.g. Large potholes on main road near bus stand',
    descLabel: 'Detailed Description',
    descPlaceholder: 'Describe the issue clearly. Mention duration, impact, and exact location...',
    wardLabel: 'Ward / Area',
    selectWard: 'Select Ward',
    landmarkLabel: 'Nearby Landmark',
    landmarkPlaceholder: 'e.g. Near Primary School, opposite Maruti Temple',
    
    photoTitle: 'Add Photo (Optional)',
    photoHint: 'A clear photo helps the Panchayat maintenance crew inspect and fix faster.',
    addPhotoBtn: 'Add Photo',
    changePhotoBtn: 'Change Photo',
    removePhotoBtn: 'Remove',
    
    locationTitle: 'GPS Location (Optional)',
    locationRequestedExplain: 'Location helps Panchayat ground workers find the exact spot. This is completely optional.',
    detectLocationBtn: 'Detect My Location',
    locationDetected: 'Location pinpointed',
    
    offlineDraftNotice: 'Offline Draft Mode',
    offlineDraftSub: 'If offline, your complaint will be saved locally and submitted once you reconnect.',
    saveDraftBtn: 'Save Local Draft',
    draftSavedMsg: 'Draft saved locally on this device.',
    submitComplaintBtn: 'Submit Complaint',
    submittingBtn: 'Submitting complaint...',
    
    privacyNoticeTitle: 'Citizen Privacy Guarantee',
    privacyNoticeBody: 'Your phone number and exact personal info are never exposed publicly or to other residents. Staff internal notes are strictly hidden from resident view.',
    
    confirmationTitle: 'Complaint Submitted Successfully!',
    confirmationOfflineTitle: 'Complaint Saved to Local Queue!',
    complaintIdLabel: 'Complaint Reference ID',
    trackingTokenLabel: 'Private Tracking Token',
    copyIdSuccess: 'Complaint ID copied to clipboard!',
    offlineNoticeSuccess: 'Saved on this device — not yet received by the Panchayat. It will sync automatically when back online.',
    trackComplaintBtn: 'Track Complaint',
    backToHomeBtn: 'Back to Home',
    
    trackingTitle: 'Track Complaint',
    progressTimeline: 'Progress Timeline',
    timelineSteps: {
      submitted: 'Submitted',
      submittedDesc: 'Complaint submitted successfully.',
      reviewed: 'Reviewed',
      reviewedDesc: 'Complaint has been reviewed by Panchayat desk.',
      in_progress: 'In Progress',
      in_progressDesc: 'Work is currently in progress on this issue.',
      resolved: 'Resolved',
      resolvedDesc: 'Issue has been successfully resolved and verified.'
    },
    publicUpdateTitle: 'Public Progress Updates',
    publicUpdateHint: 'Updates published by Gram Panchayat staff for citizens',
    noUpdatesYet: 'No public updates published yet.',
    assignedToLabel: 'Assigned Department / Team',
    resolvedProofTitle: 'Resolution Evidence & Work Summary',
    resolutionNoteLabel: 'Resolution Summary',
    
    staffPortalTitle: 'GramReport - Staff Portal',
    staffGreeting: 'Hello, Staff!',
    staffWelcomeDesc: 'Manage and resolve village complaints efficiently.',
    kpiPending: 'Pending Review',
    kpiAssigned: 'Assigned',
    kpiResolved: 'Resolved',
    kpiOverdue: 'Overdue',
    
    searchPlaceholder: 'Search by ID, title, ward...',
    filterAll: 'All Statuses',
    queueTitle: 'Complaint Queue',
    emptyQueue: 'No complaints match the filter criteria.',
    
    staffDetailTitle: 'Complaint Details & Action',
    locationSection: 'Location & Map Reference',
    assignSection: 'Assignment',
    assignDepartmentSelect: 'Select Department / Work Crew',
    statusSection: 'Update Status',
    publicResponseLabel: 'Public Response (Visible to residents)',
    publicResponsePlaceholder: 'Write an update for the citizen on work status...',
    internalNotesLabel: 'Internal Notes (Staff & Admin Only)',
    internalNotesPlaceholder: 'Internal records, equipment dispatch, material requisition...',
    internalNoticeBadge: 'Staff Only: Strictly confidential from residents',
    updateActionBtn: 'Save Updates',
    resolveActionBtn: 'Resolve Complaint',
    resolveModalTitle: 'Complete & Resolve Complaint',
    resolveReasonLabel: 'Resolution Summary Note (Required)',
    resolveReasonPlaceholder: 'Describe how the issue was fixed and verified...',
    addResolutionPhoto: 'Completion Evidence Photo (Optional)',
    confirmResolveBtn: 'Mark as Resolved',
    historyAuditTitle: 'Event History & Audit Trail',
    
    manageAnnouncementsTitle: 'Announcement Management',
    newAnnouncementBtn: 'Create New Announcement',
    emergencyContactsTitle: 'Emergency Directory',
    addContactBtn: 'Add Emergency Contact',
    
    valCategoryRequired: 'Please select a complaint category.',
    valTitleRequired: 'Please enter a title (min 5 characters).',
    valDescRequired: 'Please provide a detailed description (min 10 characters).',
    valWardRequired: 'Please select a ward or area.',
    valResolutionRequired: 'Resolution note is required before marking complaint resolved.',
    
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    copy: 'Copy',
    callNow: 'Call Now',
    verifiedPanchayat: 'Gram Panchayat Verified',
    sampleNotice: 'Sample Demo Record'
  }
};
