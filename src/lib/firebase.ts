import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, signOut, User as FirebaseUser } from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  increment, 
  serverTimestamp, 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  getDocs,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test connection on boot
const testConnection = async () => {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration or internet connection.");
    }
  }
};
testConnection();

export const signUpUser = async (email: string, pass: string, username: string) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, pass);
    const user = result.user;
    
    await updateProfile(user, { displayName: username });
    
    // Sync user to firestore
    const userRef = doc(db, 'users', user.uid);
    try {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        displayName: username,
        isAdmin: false,
        lastActive: serverTimestamp(),
        totalAnalyses: 0
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }
    
    return user;
  } catch (error) {
    console.error("Sign up failed:", error);
    throw error;
  }
};

export const loginUser = async (email: string, pass: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass);
    const user = result.user;
    
    const userRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userRef, {
        lastActive: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
    
    return user;
  } catch (error) {
    console.error("Login failed:", error);
    throw error;
  }
};

export const updateUserProfile = async (uid: string, data: { displayName?: string, photoURL?: string }) => {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw new Error("Unauthorized");

  try {
    // Update Firebase Auth profile
    await updateProfile(user, data);

    // Update Firestore user document
    const userRef = doc(db, 'users', uid);
    try {
      await updateDoc(userRef, {
        ...data,
        lastActive: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  } catch (error) {
    console.error("Profile update failed:", error);
    throw error;
  }
};

export const logout = () => signOut(auth);

export const logAnalysis = async (userId: string, userEmail: string, inputType: 'text' | 'image' | 'both', tone: string, resultExcerpt: string) => {
  const logPath = 'analysis_logs';
  try {
    await addDoc(collection(db, logPath), {
      userId,
      userEmail,
      timestamp: serverTimestamp(),
      inputType,
      tone,
      bestReplyExcerpt: resultExcerpt.substring(0, 100)
    });
    
    await updateDoc(doc(db, 'users', userId), {
      totalAnalyses: increment(1),
      lastActive: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }
};

export const getAnalysisLogs = async () => {
  const path = 'analysis_logs';
  try {
    const q = query(collection(db, path), orderBy('timestamp', 'desc'), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const checkIfAdmin = async (uid: string) => {
  if (auth.currentUser?.email === 'yagyagoswami1313@gmail.com') return true;
  const path = `admins/${uid}`;
  try {
    const adminRef = doc(db, 'admins', uid);
    const adminSnap = await getDoc(adminRef);
    return adminSnap.exists();
  } catch (error) {
    // We don't necessarily want to throw here during app boot if we're just checking access
    console.warn("Admin check permission error - this is expected if user is not in admin list and rules are strict.");
    return false;
  }
};
