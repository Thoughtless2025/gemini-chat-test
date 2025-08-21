import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { OAuth2Client } from "google-auth-library";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { defineSecret } from "firebase-functions/params";

admin.initializeApp();
const db = admin.firestore();

const OAUTH_CLIENT_ID = defineSecret("OAUTH_CLIENT_ID");
const OAUTH_CLIENT_SECRET = defineSecret("OAUTH_CLIENT_SECRET");

const REDIRECT_URI = "https://us-central1-gemini-chat-test-b0f0e.cloudfunctions.net/oauthcallback";

export const oauthcallback = functions.runWith({ secrets: [OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET] }).https.onRequest(async (req, res) => {
  const oauth2Client = new OAuth2Client(
    OAUTH_CLIENT_ID.value(),
    OAUTH_CLIENT_SECRET.value(),
    REDIRECT_URI
  );

  const code = req.query.code as string;
  const state = req.query.state as string;
  const uid = state;

  try {
    const { tokens } = await oauth2Client.getToken(code);
    const refreshToken = tokens.refresh_token;

    if (refreshToken) {
      await db.collection("users").doc(uid).set({ refreshToken });
    }

    res.redirect("/");
  } catch (error) {
    console.error(error);
    res.status(500).send("Error exchanging auth code");
  }
});

export const chat = functions.runWith({ secrets: [OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET] }).https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }

  const uid = context.auth.uid;
  const message = data.text;

  try {
    const userDoc = await db.collection("users").doc(uid).get();
    const refreshToken = userDoc.data()?.refreshToken;

    if (!refreshToken) {
      throw new functions.https.HttpsError(
        "failed-precondition",
        "User does not have a refresh token. Please grant permission."
      );
    }

    const oauth2Client = new OAuth2Client(
      OAUTH_CLIENT_ID.value(),
      OAUTH_CLIENT_SECRET.value(),
      REDIRECT_URI
    );

    oauth2Client.setCredentials({ refresh_token: refreshToken });
    const { token } = await oauth2Client.getAccessToken();

    if (!token) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Could not retrieve access token."
      );
    }

    const genAI = new GoogleGenerativeAI(token);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    const result = await model.generateContent(message);
    const response = await result.response;
    const text = response.text();
    return { text };
  } catch (error) {
    console.error(error);
    throw new functions.https.HttpsError("internal", "Error calling Gemini API");
  }
});