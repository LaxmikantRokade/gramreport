# GramReport (ग्रामतक्रार) 🇮🇳 🌱
> **Village Grievance Redressal & Redressal Management System for Rural Maharashtra, India**  
> *"आपले गाव • स्वच्छ गाव • सुंदर गाव"* (Our Village • Clean Village • Beautiful Village)

GramReport is a responsive, mobile-first web application designed for village complaint management across Gram Panchayats in rural Maharashtra. It bridges the gap between rural citizens (Residents) and Gram Panchayat administration (Staff/Admins) with intuitive, high-contrast tactile design, authentic Devanagari typography, offline-first queuing, and strict privacy boundaries.

---

## 📱 Visual Reference & Design Language

GramReport implements the visual architecture established in the visual reference specification:
- **Palette**: Warm ivory canvas (`#F8F6F0`), deep forest green (`#0F3822` / `#165634`), vibrant leaf-green success accents (`#1E834B`), restrained marigold warning tones (`#D97706`), and urgent red flags (`#DC2626`).
- **Tactile 3D Depth**: Layered elevated cards with subtle green-tinted soft shadows, 48px+ touch targets, pressed button states, and dimensional icon tiles.
- **Multilingual Support**: First-class Devanagari font rendering (Noto Sans Devanagari + Plus Jakarta Sans) with complete translations for **मराठी (Marathi)**, **हिन्दी (Hindi)**, and **English**.

---

## 🚀 Key Features by User Role

### 1. Resident / Citizen Experience
- **Home Dashboard**:
  - Greeting banner with rural Maharashtra imagery and active Gram Panchayat badge.
  - Prominent `+ तक्रार नोंदवा / Report Issue` quick-action button.
  - Interactive lookup bar for complaint IDs and tracking tokens.
  - Recent complaints list showing reference IDs (e.g. `#GR250421`), photos, and status pills.
  - Village announcements and verified emergency contacts directory with 1-tap dialer.
- **New Complaint Intake**:
  - 6 tactile category tiles: **Roads (रस्ता)**, **Water Supply (पाणीपुरवठा)**, **Electricity (वीज)**, **Waste (कचरा)**, **Cleanliness (स्वच्छता)**, **Other (इतर)**.
  - 3 priority levels with clear village turnaround timeframes: **Normal (३-५ दिवस)**, **High (२४-४८ तास)**, **Urgent (तातडीचा धोका)**.
  - Title and detailed description with real-time character guidance.
  - Ward/area dropdown and landmark input.
  - Optional photo upload with progress indicator and test preset quick-loaders.
  - Optional GPS location detection with privacy explanation.
  - **Offline Draft Saving & Sync Queue**: Drafts are safely preserved locally; if submitted offline, complaints are queued with an idempotency key until network reconnects.
- **Confirmation & Tracking**:
  - Celebratory confirmation screen with 1-click clipboard copy for reference ID `#GR250421` and high-entropy tracking token.
  - 4-step progress stepper: `Submitted (नोंदवली)` ➔ `Reviewed (पुनरावलोकन)` ➔ `In Progress (कार्यवाहीत)` ➔ `Resolved (निकाली)`.
  - Public progress updates posted by Gram Panchayat staff with timestamps and author signatures.
  - **Citizen Privacy Guarantee**: Exact phone numbers, internal staff comments, and sensitive staff notes are strictly stripped from resident responses.

### 2. Water Schedule & Village Updates (Resident View)
- **Home Hero Updates Carousel**:
  - Featured prominent update near the top of the Resident Home page.
  - Highlights real-time water schedules, emergency valve repairs, and scheduled pipeline delays with restoration ETAs.
  - Compact thumb-friendly carousel controls (`<` and `>`) that keep the primary `+ तक्रार नोंदवा` report button immediately accessible.
  - Direct **“See all updates (सर्व अपडेट पहा)”** action leading to the full Village Updates page.
  - Accessible multi-channel status styling (icons, text badges, and color borders—not color alone).
- **Full Village Updates Directory**:
  - Filterable by update type (All, Water Supply, Delays & Rescheduling, Maintenance, General Notices) and Ward.
  - Newest-first ordering with full timestamp, affected ward, reason, and author signatures.

### 3. Gram Panchayat Staff & Water Manager Portal
- **Secure Role Boundary**: Staff and Water Manager authentication is strictly separated from resident browsing with server/demo credentials.
- **Authorized Accounts (Seeded Demo)**:
  - **गजानन जाधव (Gajanan Jadhav)**: Village Water Supply Manager / Operator (`पाणीपुरवठा विभाग`)
  - **रमेश शिंदे (Ramesh Shinde)**: Gram Sevak / Panchayat Secretary (`प्रशासकीय कक्ष`)
  - **सुनीता पाटील (Sunita Patil)**: Village Sarpanch (`ग्रामपंचायत समिती`)
  - **अनिल मोरे (Anil More)**: Maintenance Engineer (`देखभाल पथक`)
- **Water Management Desk (`पाणीपुरवठा व्यवस्थापन कक्ष`)**:
  - Real-time and upcoming water schedules list.
  - Status management: **Scheduled**, **Live**, **Delayed**, **Cancelled**.
  - One-tap status actions with reason logging and estimated restoration times (IST / Asia/Kolkata).
  - **Create / Edit Water Schedule Form**:
    - Ward selector ("संपूर्ण गाव / Entire Village" or specific wards).
    - Time range validation (end time must be later than start time).
    - Overlap warning system for conflicting schedules in the same ward.
    - **Live Resident Hero Preview** showing how the update will appear to citizens before publishing.
    - Draft saving and publish confirmation modal.
  - **Append-Only Change Audit Trail**: Full history recording who made each change, timestamp, previous status, new status, and explanation.
- **Complaint Management & Actioning**:
  - 4 metric KPI tiles: **Pending (प्रलंबित: 18)**, **Assigned (सोपविलेल्या: 27)**, **Resolved (निकाली: 64)**, **Overdue (मुदत ओलांडलेल्या: 6)**.
  - Detailed complaint view with photo and simulated location map.
  - Department reassignment dropdown (Maintenance, Water, Electrical, Sanitation, Admin).
  - Status transition controls with separate Public Responses and confidential Staff Notes.
  - Resolution verification requiring mandatory resolution note.
  - Append-only event history recording actor, role, timestamp, and action description.
- **Announcements & Directory Management**:
  - Create and publish official Gram Panchayat notices with image banners.
  - Maintain emergency telephone directory numbers.

---

## 🔒 Security & Privacy Architecture

1. **Role Separation**: Residents have zero visibility into other residents' phone numbers or staff internal notes.
2. **Idempotency**: Offline queue submissions use unique client-generated idempotency keys (`idempotencyKey`) to prevent duplicate records upon reconnecting.
3. **No Secret Keys in Frontend**: No Supabase `service_role` keys or internal database secrets are present in client code.
4. **Append-Only History**: Status changes and notes are logged as immutable event entries.
5. **Private Storage & Validation**: Image uploads validate size limits (5MB) and mime formats.

---

## 🛠️ Tech Stack

- **Framework**: React 19 + TypeScript
- **Styling**: Tailwind CSS v4 with custom tactile components and responsive design
- **Icons**: Lucide React
- **Animations / Confetti**: Canvas-Confetti
- **Tooling**: Vite 8.3

---

## 🏃 Run Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
The app will be available at `http://localhost:3000`.

### 3. Production Build & Preview
```bash
npm run build
npm run preview
```

---

## 🌐 Supabase Integration Guide

An `.env.example` file is included in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

- When Supabase credentials are configured, the app connects to the live database and storage bucket.
- When run without environment variables, the app operates automatically in **Transparent Local Demo Mode**, persisting complaints, drafts, and staff notes securely in browser storage (`localStorage`) with full role boundaries intact.
