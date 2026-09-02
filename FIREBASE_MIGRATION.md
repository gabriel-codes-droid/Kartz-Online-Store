# Firebase Migration Guide for Kartz

## Overview
This guide covers the complete migration of Kartz from Render + Vercel + MongoDB to Firebase.

## Architecture Changes

### Previous Architecture
- **Backend**: Express.js on Render
- **Frontend**: React + Vite on Vercel  
- **Database**: MongoDB Atlas
- **File Storage**: Local filesystem
- **Auth**: Custom JWT

### New Architecture
- **Backend**: Firebase Cloud Functions
- **Frontend**: Firebase Hosting
- **Database**: Cloud Firestore
- **File Storage**: Cloud Storage for Firebase
- **Auth**: Firebase Authentication

## Migration Steps

### 1. Firebase Project Setup
1. Provide your Firebase Project ID to update `.firebaserc`
2. Install Firebase CLI: `npm install -g firebase-tools`
3. Login: `firebase login`
4. Initialize project: `firebase use <your-project-id>`

### 2. Enable Firebase Services
In Firebase Console, enable:
- Cloud Firestore
- Cloud Storage
- Firebase Authentication (Email/Password)
- Cloud Functions

### 3. Deploy Firebase Configuration
```bash
firebase deploy --only firestore:rules,storage:rules
firebase deploy --only firestore:indexes
```

### 4. Backend Migration
The Express.js backend has been converted to Cloud Functions in `functions/index.js`:
- Auth routes → Firebase Auth + Firestore
- Artwork routes → Firestore operations
- Order routes → Firestore + Flutterwave integration
- File upload → Cloud Storage signed URLs

### 5. Frontend Migration
The frontend needs to be updated to:
- Use Firebase SDK instead of axios
- Implement Firebase Authentication
- Use Firestore for data operations
- Use Cloud Storage for file uploads

### 6. Environment Variables
Set these in Firebase Cloud Functions:
- `FLW_BASE_URL`: Flutterwave API URL
- `FLW_SECRET_KEY`: Flutterwave secret key
- `FLW_SECRET_HASH`: Flutterwave webhook hash
- `APP_URL`: Your Firebase Hosting URL

### 7. Data Migration
Script needed to migrate MongoDB data to Firestore:
- Users → Firestore users collection
- Artworks → Firestore artworks collection
- Orders → Firestore orders collection
- Convert MongoDB ObjectIds to Firestore document IDs

### 8. Testing
1. Test authentication flow
2. Test artwork creation/upload
3. Test order creation and payment
4. Test webhook processing
5. Test notifications

## Key Differences

### Authentication
- **Old**: Custom JWT with bcrypt password hashing
- **New**: Firebase Authentication with email/password

### Database
- **Old**: MongoDB with Mongoose ODM
- **New**: Firestore with Firebase Admin SDK

### File Storage
- **Old**: Local filesystem uploads
- **New**: Cloud Storage with signed URLs

### API Structure
- **Old**: REST API endpoints
- **New**: Cloud Functions HTTP triggers

## Deployment Commands

```bash
# Deploy everything
firebase deploy

# Deploy specific services
firebase deploy --only hosting
firebase deploy --only functions
firebase deploy --only firestore:rules
firebase deploy --only storage:rules
```

## Rollback Plan
If migration fails, you can:
1. Keep Render backend running as fallback
2. Redirect frontend API calls to Render
3. Gradually migrate users to Firebase

## Cost Considerations
- Firebase Free Tier includes:
  - 50K Cloud Function invocations/month
  - 50K Firestore reads/day
  - 5GB Cloud Storage
  - 1GB/month network egress
- Monitor usage after migration

## Security Notes
- Firestore rules enforce data access
- Storage rules control file access
- Cloud Functions use Firebase Admin SDK
- Flutterwave webhook signature verification maintained
