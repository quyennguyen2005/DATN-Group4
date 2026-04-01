import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyBUqdRP6hFx2s2gwmV0x-WSyXmIa_hYi7M",
  authDomain: "hrm-pro-1b4f6.firebaseapp.com",
  projectId: "hrm-pro-1b4f6",
  storageBucket: "hrm-pro-1b4f6.firebasestorage.app",
  messagingSenderId: "996763042976",
  appId: "1:996763042976:web:3d88996501ea28e8bf35c5",
  measurementId: "G-HMYQW2VCP5"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export enum OperationType { CREATE = 'create', UPDATE = 'update', DELETE = 'delete', LIST = 'list', GET = 'get', WRITE = 'write' }
export function handleFirestoreError(error: any, operationType: OperationType, path: string | null) {
  console.error('Firestore Error:', error);
  throw error;
}