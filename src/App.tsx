import { useState, useEffect } from 'react';
import { auth } from './firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import './App.css';

const OAUTH_CLIENT_ID = "493892641260-ls82b7ij53f2urukgsa82f4tbcuas97j.apps.googleusercontent.com";
const REDIRECT_URI = "https://us-central1-gemini-chat-test-b0f0e.cloudfunctions.net/oauthcallback";
const OAUTH_SCOPES = "https://www.googleapis.com/auth/generative-language.retriever";

const functions = getFunctions();
const chat = httpsCallable(functions, 'chat');

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<{ text: string, sender: string }[]>([]);
  const [input, setInput] = useState('');
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        checkPermission();
      }
    });
    return () => unsubscribe();
  }, []);

  const checkPermission = async () => {
    try {
      await chat({ text: "hello" });
      setPermissionGranted(true);
    } catch (error: any) {
      if (error.code === 'functions/failed-precondition') {
        setPermissionGranted(false);
      }
    }
  };

  const signIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Error during sign in:", error);
    }
  };

  const grantPermission = () => {
    if (user) {
      const consentUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${OAUTH_CLIENT_ID}&redirect_uri=${REDIRECT_URI}&response_type=code&scope=${OAUTH_SCOPES}&access_type=offline&state=${user.uid}`;
      window.location.href = consentUrl;
    }
  };

  const sendMessage = async () => {
    if (input.trim() === '') return;

    const userMessage = { text: input, sender: 'user' };
    setMessages([...messages, userMessage]);
    setInput('');

    try {
      const result: any = await chat({ text: input });
      const botMessage = { text: result.data.text, sender: 'bot' };
      setMessages([...messages, userMessage, botMessage]);
    } catch (error) {
      console.error("Error calling chat function:", error);
    }
  };

  return (
    <div className="App">
      <div className="header">
        {user ? (
          <>
            <span>Welcome, {user.displayName}</span>
            <button onClick={() => signOut(auth)}>Sign Out</button>
          </>
        ) : (
          <button onClick={signIn}>Sign In with Google</button>
        )}
      </div>

      {!user || !permissionGranted ? (
        <div className="auth-steps">
          {!user && <p>Step 1: Sign in with your Google account.</p>}
          {user && !permissionGranted && (
            <p>Step 2: Grant permission to use the Gemini API.</p>
          )}
          <button onClick={grantPermission} disabled={!user}>
            Grant Gemini Permission
          </button>
        </div>
      ) : (
        <div className="chat-container">
          <div className="messages">
            {messages.map((msg, index) => (
              <div key={index} className={`message ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
          </div>
          <div className="input-area">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            />
            <button onClick={sendMessage}>Send</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
