

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
export { initializeApp };

import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-firestore.js";
export { getFirestore, doc, getDoc, setDoc, onSnapshot };

import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
export { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged };

export const firebaseConfig = {
  apiKey: "AIzaSyCc-kyFE50l-5DT_ZciBSkFtFJIccP4BKA",
  authDomain: "promo-planner-fc38a.firebaseapp.com",
  projectId: "promo-planner-fc38a",
  storageBucket: "promo-planner-fc38a.firebasestorage.app",
  messagingSenderId: "272063499726",
  appId: "1:272063499726:web:c7dd8aa6dcc0992ae0af9f"
};

export const firebaseApp = initializeApp(firebaseConfig);

export const db = getFirestore(firebaseApp);

export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({hd:'uzum.com'});

export const CLOUD_REF = doc(db, "promoPlanner", "sharedState");
