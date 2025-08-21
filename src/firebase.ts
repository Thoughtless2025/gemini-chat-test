// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBoujKw7ih4yw9Rpm1vgBxl1sBwUVtsk0I",
  authDomain: "gemini-chat-test-b0f0e.firebaseapp.com",
  projectId: "gemini-chat-test-b0f0e",
  storageBucket: "gemini-chat-test-b0f0e.appspot.com",
  messagingSenderId: "493892641260",
  appId: "1:493892641260:web:5d8d622fd40726f30e60c9",
  measurementId: "G-B4R92C7ZNS"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
