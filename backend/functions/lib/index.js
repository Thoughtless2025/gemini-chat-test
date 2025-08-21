"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chat = exports.oauthcallback = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const google_auth_library_1 = require("google-auth-library");
const generative_ai_1 = require("@google/generative-ai");
const params_1 = require("firebase-functions/params");
admin.initializeApp();
const db = admin.firestore();
const OAUTH_CLIENT_ID = (0, params_1.defineSecret)("OAUTH_CLIENT_ID");
const OAUTH_CLIENT_SECRET = (0, params_1.defineSecret)("OAUTH_CLIENT_SECRET");
const REDIRECT_URI = "https://us-central1-gemini-chat-test-b0f0e.cloudfunctions.net/oauthcallback";
exports.oauthcallback = functions.runWith({ secrets: [OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET] }).https.onRequest(async (req, res) => {
    const oauth2Client = new google_auth_library_1.OAuth2Client(OAUTH_CLIENT_ID.value(), OAUTH_CLIENT_SECRET.value(), REDIRECT_URI);
    const code = req.query.code;
    const state = req.query.state;
    const uid = state;
    try {
        const { tokens } = await oauth2Client.getToken(code);
        const refreshToken = tokens.refresh_token;
        if (refreshToken) {
            await db.collection("users").doc(uid).set({ refreshToken });
        }
        res.redirect("/");
    }
    catch (error) {
        console.error(error);
        res.status(500).send("Error exchanging auth code");
    }
});
exports.chat = functions.runWith({ secrets: [OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET] }).https.onCall(async (data, context) => {
    var _a;
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const uid = context.auth.uid;
    const message = data.text;
    try {
        const userDoc = await db.collection("users").doc(uid).get();
        const refreshToken = (_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.refreshToken;
        if (!refreshToken) {
            throw new functions.https.HttpsError("failed-precondition", "User does not have a refresh token. Please grant permission.");
        }
        const oauth2Client = new google_auth_library_1.OAuth2Client(OAUTH_CLIENT_ID.value(), OAUTH_CLIENT_SECRET.value(), REDIRECT_URI);
        oauth2Client.setCredentials({ refresh_token: refreshToken });
        const { token } = await oauth2Client.getAccessToken();
        if (!token) {
            throw new functions.https.HttpsError("unauthenticated", "Could not retrieve access token.");
        }
        const genAI = new generative_ai_1.GoogleGenerativeAI(token);
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const result = await model.generateContent(message);
        const response = await result.response;
        const text = response.text();
        return { text };
    }
    catch (error) {
        console.error(error);
        throw new functions.https.HttpsError("internal", "Error calling Gemini API");
    }
});
//# sourceMappingURL=index.js.map