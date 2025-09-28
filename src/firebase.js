// Import necessary Firebase modules
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithCredential, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from "firebase/auth";

import { 
  getFirestore, doc, setDoc, getDoc, collection, deleteDoc, getDocs, addDoc, updateDoc, onSnapshot, orderBy, query // Import onSnapshot for real-time updates
} from "firebase/firestore"; 

import { 
  getStorage, ref, uploadBytes, getDownloadURL 
} from "firebase/storage"; 

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBtAa6znwld6hJdlBdDEPhqkECzuuyzzo8",
  authDomain: "missing-person-cap.firebaseapp.com",
  projectId: "missing-person-cap",
  storageBucket: "missing-person-cap.firebasestorage.app",
  messagingSenderId: "152637585017",
  appId: "1:152637585017:web:ec43d14d9b3224963386a8",
  measurementId: "G-KW3Q9T21GY"
};

// Initialize Firebase app
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app); // Firebase Authentication
const db = getFirestore(app); // Firestore Database
const storage = getStorage(app); // Firebase Storage

// Export Firebase services and functions for usage in other parts of your app 
export { 
  auth, 
  GoogleAuthProvider, 
  signInWithCredential, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  db, 
  doc,  
  setDoc,  
  getDoc,
  collection, 
  deleteDoc, 
  updateDoc, 
  getDocs, 
  addDoc, 
  onSnapshot, 
  orderBy,
  query,
  storage,
  ref,
  uploadBytes,
  getDownloadURL 
};