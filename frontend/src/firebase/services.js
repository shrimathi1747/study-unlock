import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  increment,
  runTransaction,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, storage, auth, isFirebaseConfigured } from './config';
import { createEmptyConfig, normalizeConfig } from '../lib/constants';
import { sha256Hex } from '../lib/crypto';

function assertConfigured() {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Firebase is not configured yet. Please add your Firebase keys to frontend/.env.'
    );
  }
}

// ==========================================
// Public Config (Video, Social Links, PDFs)
// ==========================================
export function subscribePublicConfig(callback) {
  if (!isFirebaseConfigured || !db) {
    callback(createEmptyConfig());
    return () => { };
  }

  const refDoc = doc(db, 'config', 'public');
  return onSnapshot(
    refDoc,
    (snap) => {
      callback(snap.exists() ? normalizeConfig(snap.data()) : createEmptyConfig());
    },
    () => {
      callback(createEmptyConfig());
    }
  );
}

export async function fetchPublicConfig() {
  if (!isFirebaseConfigured || !db) return createEmptyConfig();
  const snap = await getDoc(doc(db, 'config', 'public'));
  return snap.exists() ? normalizeConfig(snap.data()) : createEmptyConfig();
}

// ==========================================
// Visitor Counter (increments on EVERY visit)
// ==========================================
export async function incrementVisitorCount() {
  if (!isFirebaseConfigured || !db) return null;

  const visitorRef = doc(db, 'stats', 'visitors');

  try {
    const newCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(visitorRef);
      if (!snap.exists()) {
        tx.set(visitorRef, {
          count: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      }
      const next = (Number(snap.data()?.count) || 0) + 1;
      tx.update(visitorRef, {
        count: increment(1),
        updatedAt: serverTimestamp(),
      });
      return next;
    });
    return newCount;
  } catch (err) {
    console.warn('Visitor count increment failed:', err);
    try {
      const snap = await getDoc(visitorRef);
      return snap.exists() ? Number(snap.data().count) || 0 : null;
    } catch {
      return null;
    }
  }
}

export async function fetchVisitorCount() {
  if (!isFirebaseConfigured || !db) return null;
  const snap = await getDoc(doc(db, 'stats', 'visitors'));
  return snap.exists() ? Number(snap.data().count) || 0 : 0;
}

// ==========================================
// User Sign Up / Login (10-digit mobile, no OTP)
// Privacy: raw phone written ONLY to /registrations (admin-readable only).
// Lookup uses SHA-256 hash in /userLookup (no PII, list blocked for public).
// ==========================================
export async function checkPhoneRegistered(phone) {
  assertConfigured();
  const phoneHash = await sha256Hex(phone);
  const snap = await getDoc(doc(db, 'userLookup', phoneHash));
  return {
    exists: snap.exists(),
    phoneHash,
    page1Completed: snap.exists() ? Boolean(snap.data()?.page1Completed) : false,
  };
}

export async function registerPhone(phone) {
  assertConfigured();
  const phoneHash = await sha256Hex(phone);
  const lookupRef = doc(db, 'userLookup', phoneHash);
  const existing = await getDoc(lookupRef);

  if (existing.exists()) {
    return {
      alreadyRegistered: true,
      phoneHash,
      page1Completed: Boolean(existing.data()?.page1Completed),
    };
  }

  // Write lookup record (no raw phone number)
  await setDoc(lookupRef, {
    exists: true,
    createdAt: serverTimestamp(),
    page1Completed: false,
  });

  // Write raw phone number ONLY to admin-read-only registrations collection
  try {
    await setDoc(doc(db, 'registrations', phone), {
      phone,
      createdAt: serverTimestamp(),
      page1Completed: false,
    });
  } catch (err) {
    // If registration doc already exists (e.g. concurrent tap), ignore safely
    if (err?.code !== 'permission-denied') {
      throw err;
    }
  }

  return {
    alreadyRegistered: false,
    phoneHash,
    page1Completed: false,
  };
}

export async function markPage1CompleteInCloud(phone, phoneHash) {
  if (!isFirebaseConfigured || !db || !phoneHash) return;

  try {
    await updateDoc(doc(db, 'userLookup', phoneHash), {
      page1Completed: true,
    });
  } catch {
    // Ignore transient network errors; localStorage still preserves progress
  }

  if (phone) {
    try {
      await updateDoc(doc(db, 'registrations', phone), {
        page1Completed: true,
      });
    } catch {
      // Ignore transient errors
    }
  }
}

// ==========================================
// Per-User Progress Sync (no PII stored)
// ==========================================
export async function fetchProgressFromCloud(phoneHash) {
  if (!isFirebaseConfigured || !db || !phoneHash) return null;
  try {
    const snap = await getDoc(doc(db, 'progress', phoneHash));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export async function saveProgressToCloud(phoneHash, progress) {
  if (!isFirebaseConfigured || !db || !phoneHash) return;
  try {
    const cleanExams = {};
    const rawExams = progress.exams || {};
    for (const key of Object.keys(rawExams).slice(0, 30)) {
      if (!/^[a-z0-9_-]{1,64}$/i.test(key)) continue;
      const safeKey = key.toLowerCase();
      cleanExams[safeKey] = {
        commentTappedAt: rawExams[key]?.commentTappedAt || null,
        commentUrl: String(rawExams[key]?.commentUrl || '').trim(),
        likeTappedAt: rawExams[key]?.likeTappedAt || null,
        likeUrl: String(rawExams[key]?.likeUrl || '').trim(),
      };
    }

    const payload = {
      instagramTappedAt: progress.instagramTappedAt || null,
      youtubeTappedAt: progress.youtubeTappedAt || null,
      telegramTappedAt: progress.telegramTappedAt || null,
      page1Completed: Boolean(progress.page1Completed),
      exams: cleanExams,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'progress', phoneHash), payload, { merge: true });
  } catch {
    // Keep silent so switching apps never breaks local UX
  }
}

// ==========================================
// Admin Authentication & Operations
// ==========================================
export async function checkIsAdmin(uid) {
  if (!isFirebaseConfigured || !db || !uid) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function adminSignIn(email, password) {
  assertConfigured();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const ok = await checkIsAdmin(credential.user.uid);
  if (!ok) {
    await signOut(auth);
    throw new Error(
      'This account is not listed as an admin in Firestore (/admins/{uid}).'
    );
  }
  return credential.user;
}

export async function adminSignOut() {
  if (!auth) return;
  await signOut(auth);
}

export async function savePublicConfig(config) {
  assertConfigured();
  const normalized = normalizeConfig(config);
  await setDoc(doc(db, 'config', 'public'), normalized, { merge: true });
  return normalized;
}

export async function fetchAdminRegistrations() {
  assertConfigured();
  const q = query(collection(db, 'registrations'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  }));
}

export async function deleteAdminRegistrations(phones) {
  assertConfigured();
  const list = Array.from(new Set((phones || []).map((p) => String(p || '').trim()).filter(Boolean)));
  if (list.length === 0) return;

  await Promise.all(
    list.map(async (phone) => {
      await deleteDoc(doc(db, 'registrations', phone));
      if (/^[6-9][0-9]{9}$/.test(phone)) {
        const hash = await sha256Hex(phone);
        await Promise.allSettled([
          deleteDoc(doc(db, 'userLookup', hash)),
          deleteDoc(doc(db, 'progress', hash)),
        ]);
      }
    })
  );
}

function uploadFileWithProgress(storagePath, file, onProgress) {
  assertConfigured();
  return new Promise((resolve, reject) => {
    const fileRef = ref(storage, storagePath);
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type,
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, name: file.name, path: storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function uploadExplainerVideo(file, onProgress) {
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `videos/intro-video-${Date.now()}.${ext || 'mp4'}`;
  return uploadFileWithProgress(path, file, onProgress);
}

export async function uploadMaterialPdf(examId, materialKey, file, onProgress) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `materials/${examId}/${materialKey}-${Date.now()}-${safeName}`;
  return uploadFileWithProgress(path, file, onProgress);
}

export async function deleteStorageUrl(downloadUrl) {
  if (!storage || !downloadUrl) return;
  try {
    const fileRef = ref(storage, downloadUrl);
    await deleteObject(fileRef);
  } catch {
    // Ignore if already deleted or external URL
  }
}

// ==========================================
// Support Queries (WhatsApp-style Chat)
// ==========================================
export function subscribeSupportThread(threadId, callback) {
  if (!isFirebaseConfigured || !db || !threadId) {
    callback(null);
    return () => { };
  }
  return onSnapshot(
    doc(db, 'supportThreads', threadId),
    (snap) => callback(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    () => callback(null)
  );
}

export function subscribeSupportMessages(threadId, callback) {
  if (!isFirebaseConfigured || !db || !threadId) {
    callback([]);
    return () => { };
  }
  const q = query(
    collection(db, 'supportThreads', threadId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => callback([])
  );
}

export async function sendUserSupportMessage({ threadId, phone, userName, text }) {
  assertConfigured();
  const cleanText = String(text || '').trim().slice(0, 1500);
  if (!cleanText) throw new Error('Please enter a message.');

  const cleanPhone = String(phone || '').replace(/\D/g, '');
  const safePhone = /^[6-9][0-9]{9}$/.test(cleanPhone) ? cleanPhone : '';
  const safeName = String(userName || '').trim().slice(0, 60);

  const threadRef = doc(db, 'supportThreads', threadId);
  try {
    const existing = await getDoc(threadRef);

    if (!existing.exists()) {
      await setDoc(threadRef, {
        threadId,
        phone: safePhone,
        userName: safeName,
        lastMessage: cleanText,
        lastSender: 'user',
        unreadByAdmin: true,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(threadRef, {
        phone: safePhone || existing.data()?.phone || '',
        userName: safeName || existing.data()?.userName || '',
        lastMessage: cleanText,
        lastSender: 'user',
        unreadByAdmin: true,
        status: 'open',
        updatedAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'supportThreads', threadId, 'messages'), {
      sender: 'user',
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (err?.code === 'permission-denied') {
      throw new Error(
        'Support chat permissions are not active yet. Please publish the latest firestore.rules in Firebase Console → Firestore Database → Rules.'
      );
    }
    throw err;
  }
}

export function subscribeAllSupportThreads(callback, onError) {
  if (!isFirebaseConfigured || !db) {
    callback([]);
    return () => { };
  }
  const q = query(collection(db, 'supportThreads'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      if (onError) onError(err);
      else callback([]);
    }
  );
}

export async function sendAdminSupportReply(threadId, text) {
  assertConfigured();
  const cleanText = String(text || '').trim().slice(0, 1500);
  if (!cleanText) throw new Error('Please enter a reply.');

  await addDoc(collection(db, 'supportThreads', threadId, 'messages'), {
    sender: 'admin',
    text: cleanText,
    createdAt: serverTimestamp(),
  });

  await updateDoc(doc(db, 'supportThreads', threadId), {
    lastMessage: cleanText,
    lastSender: 'admin',
    unreadByAdmin: false,
    updatedAt: serverTimestamp(),
  });
}

export async function markSupportThreadRead(threadId) {
  if (!isFirebaseConfigured || !db || !threadId) return;
  try {
    await updateDoc(doc(db, 'supportThreads', threadId), {
      unreadByAdmin: false,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient errors
  }
}

export async function updateSupportThreadStatus(threadId, status) {
  assertConfigured();
  await updateDoc(doc(db, 'supportThreads', threadId), {
    status: status === 'resolved' ? 'resolved' : 'open',
    unreadByAdmin: false,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSupportThread(threadId) {
  assertConfigured();
  const msgSnap = await getDocs(collection(db, 'supportThreads', threadId, 'messages'));
  await Promise.all(msgSnap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, 'supportThreads', threadId));
}
