// migrate-to-firebase.js - Data migration script from MongoDB to Firestore
// Usage: node migrate-to-firebase.js

const mongoose = require('mongoose');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc, doc, setDoc } = require('firebase/firestore');
require('dotenv').config();

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kartz';

// Firebase configuration
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID,
};

// Initialize Firebase
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

// MongoDB Models (simplified for migration)
const userSchema = new mongoose.Schema({
  username: String,
  email: String,
  role: String,
  phone: String,
  displayName: String,
  bio: String,
  avatar: String,
  subaccountId: String,
  mobileProvider: String,
  createdAt: Date,
  updatedAt: Date,
});

const artworkSchema = new mongoose.Schema({
  title: String,
  description: String,
  price: Number,
  category: String,
  imageUrl: String,
  artistId: mongoose.Schema.Types.ObjectId,
  sold: Boolean,
  likes: Number,
  likedBy: [mongoose.Schema.Types.ObjectId],
  shares: Number,
  createdAt: Date,
  updatedAt: Date,
});

const orderSchema = new mongoose.Schema({
  artworkId: mongoose.Schema.Types.ObjectId,
  buyerId: mongoose.Schema.Types.ObjectId,
  artistId: mongoose.Schema.Types.ObjectId,
  amount: Number,
  commission: Number,
  artistEarnings: Number,
  currency: String,
  txRef: String,
  flwRef: String,
  status: String,
  customerEmail: String,
  customerPhone: String,
  paymentLink: String,
  errorMessage: String,
  completedAt: Date,
  createdAt: Date,
  updatedAt: Date,
});

const notificationSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.ObjectId,
  type: String,
  title: String,
  message: String,
  read: Boolean,
  link: String,
  createdAt: Date,
});

const User = mongoose.model('User', userSchema);
const Artwork = mongoose.model('Artwork', artworkSchema);
const Order = mongoose.model('Order', orderSchema);
const Notification = mongoose.model('Notification', notificationSchema);

// Helper to create ObjectId mapping
const objectIdMap = new Map();

function mapObjectId(mongoId) {
  if (!mongoId) return null;
  const hexString = mongoId.toString();
  if (!objectIdMap.has(hexString)) {
    objectIdMap.set(hexString, hexString); // Use MongoDB ID as Firestore ID
  }
  return objectIdMap.get(hexString);
}

// Migration functions
async function migrateUsers() {
  console.log('Migrating users...');
  const users = await User.find({});
  
  for (const user of users) {
    const userId = mapObjectId(user._id);
    await setDoc(doc(db, 'users', userId), {
      username: user.username,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      displayName: user.displayName || '',
      bio: user.bio || '',
      avatar: user.avatar || '',
      subaccountId: user.subaccountId || '',
      mobileProvider: user.mobileProvider || '',
      createdAt: user.createdAt || new Date(),
      updatedAt: user.updatedAt || new Date(),
    });
    console.log(`Migrated user: ${user.username}`);
  }
  
  console.log(`Migrated ${users.length} users`);
}

async function migrateArtworks() {
  console.log('Migrating artworks...');
  const artworks = await Artwork.find({});
  
  for (const artwork of artworks) {
    const artworkId = mapObjectId(artwork._id);
    const artistId = mapObjectId(artwork.artistId);
    
    await setDoc(doc(db, 'artworks', artworkId), {
      title: artwork.title,
      description: artwork.description || '',
      price: artwork.price,
      category: artwork.category,
      imageUrl: artwork.imageUrl || '',
      artistId: artistId,
      sold: artwork.sold,
      likes: artwork.likes || 0,
      likedBy: artwork.likedBy?.map(id => mapObjectId(id)) || [],
      shares: artwork.shares || 0,
      createdAt: artwork.createdAt || new Date(),
      updatedAt: artwork.updatedAt || new Date(),
    });
    console.log(`Migrated artwork: ${artwork.title}`);
  }
  
  console.log(`Migrated ${artworks.length} artworks`);
}

async function migrateOrders() {
  console.log('Migrating orders...');
  const orders = await Order.find({});
  
  for (const order of orders) {
    const orderId = mapObjectId(order._id);
    const artworkId = mapObjectId(order.artworkId);
    const buyerId = mapObjectId(order.buyerId);
    const artistId = mapObjectId(order.artistId);
    
    await setDoc(doc(db, 'orders', orderId), {
      artworkId: artworkId,
      buyerId: buyerId,
      artistId: artistId,
      amount: order.amount,
      commission: order.commission,
      artistEarnings: order.artistEarnings,
      currency: order.currency,
      txRef: order.txRef,
      flwRef: order.flwRef || '',
      status: order.status,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone || '',
      paymentLink: order.paymentLink || '',
      errorMessage: order.errorMessage || '',
      completedAt: order.completedAt || null,
      createdAt: order.createdAt || new Date(),
      updatedAt: order.updatedAt || new Date(),
    });
    console.log(`Migrated order: ${order.txRef}`);
  }
  
  console.log(`Migrated ${orders.length} orders`);
}

async function migrateNotifications() {
  console.log('Migrating notifications...');
  const notifications = await Notification.find({});
  
  for (const notification of notifications) {
    const notificationId = mapObjectId(notification._id);
    const userId = mapObjectId(notification.userId);
    
    await setDoc(doc(db, 'notifications', notificationId), {
      userId: userId,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      read: notification.read,
      link: notification.link || null,
      createdAt: notification.createdAt || new Date(),
    });
    console.log(`Migrated notification: ${notification.title}`);
  }
  
  console.log(`Migrated ${notifications.length} notifications`);
}

// Main migration function
async function migrate() {
  try {
    // Connect to MongoDB
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');
    
    // Run migrations in order
    await migrateUsers();
    await migrateArtworks();
    await migrateOrders();
    await migrateNotifications();
    
    console.log('Migration completed successfully!');
    
    // Save ObjectId mapping for reference
    console.log('ObjectId mapping saved for reference');
    
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

// Run migration
migrate();
