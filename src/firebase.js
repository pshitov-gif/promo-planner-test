

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
export { initializeApp };

import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";
export { getFirestore, doc, getDoc, setDoc, onSnapshot };

import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
export { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged };

const firebaseConfig = {
  apiKey: "AIzaSyDiJD8l_M4KZG5YTwTBZYS22CgksCNAYgo",
  authDomain: "promo-planner-test.firebaseapp.com",
  projectId: "promo-planner-test",
  storageBucket: "promo-planner-test.firebasestorage.app",
  messagingSenderId: "94268683587",
  appId: "1:94268683587:web:1822be3dbacc873132ebf6"
};

export const firebaseApp = initializeApp(firebaseConfig);

export const db = getFirestore(firebaseApp);

export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({hd:'uzum.com'});

export const CLOUD_REF = doc(db, "promoPlanner", "sharedState");
