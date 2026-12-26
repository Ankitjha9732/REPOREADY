import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { env } from './env.js';
import { encryptToken, decryptToken } from '../utils/tokenCrypto.js';

// In-memory store for development when MongoDB is not connected
const userCache = new Map();

function tagAuthError(error, reason) {
  if (error && typeof error === 'object') {
    try {
      error.authReason = reason;
    } catch {
      // Ignore non-extensible errors; the controller still maps them safely.
    }
  }
  return error;
}

// Helper to check if MongoDB is connected
function isMongoDBConnected() {
  return mongoose.connection.readyState === 1; // 1 = connected
}

// GitHub OAuth strategy
const githubStrategy = new GitHubStrategy(
  {
    clientID: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
    callbackURL: env.GITHUB_CALLBACK_URL,
    proxy: env.TRUST_PROXY !== false,
    // Least-privilege default. Private repositories are opt-in via the
    // ?scope=private re-authorization flow (classic OAuth has no read-only
    // repository scope; `public_repo` still permits writes to public repos).
    scope: ['user:email', 'public_repo'],
    state: true,
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      let user;
      const githubId = Number(profile.id);
      const username = profile.username || `github-${profile.id}`;
      const email = profile.emails?.[0]?.value ?? '';
      const avatar = profile.photos?.[0]?.value ?? '';

      let encryptedAccessToken;
      let encryptedRefreshToken;
      try {
        encryptedAccessToken = encryptToken(accessToken);
        encryptedRefreshToken = refreshToken ? encryptToken(refreshToken) : undefined;
      } catch (error) {
        return done(tagAuthError(error, 'token_encryption'), undefined);
      }

      if (isMongoDBConnected()) {
        try {
          // Use MongoDB (tokens are encrypted at rest)
          user = await User.findOne({ githubId });
          if (user) {
            user.username = username;
            if (email) user.email = email;
            if (avatar) user.avatar = avatar;
            user.accessToken = encryptedAccessToken;
            if (encryptedRefreshToken) user.refreshToken = encryptedRefreshToken;
            await user.save();
          } else {
            // Create new user
            user = await User.create({
              githubId,
              username,
              email,
              avatar,
              accessToken: encryptedAccessToken,
              refreshToken: encryptedRefreshToken,
            });
          }
        } catch (error) {
          return done(tagAuthError(error, 'user_save'), undefined);
        }
      } else if (env.NODE_ENV === 'production') {
        return done(
          tagAuthError(new Error('Database connection is unavailable'), 'user_save'),
          undefined
        );
      } else {
        // Use in-memory cache (development only; never persisted)
        user = userCache.get(githubId);
        if (user) {
          user.username = username;
          if (email) user.email = email;
          if (avatar) user.avatar = avatar;
          user.accessToken = accessToken;
          user.refreshToken = refreshToken ?? user.refreshToken;
          userCache.set(githubId, user);
        } else {
          // Create new user object
          user = {
            _id: new mongoose.Types.ObjectId().toString(), // Mock ObjectId string
            githubId,
            username,
            email,
            avatar,
            accessToken,
            refreshToken,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          userCache.set(githubId, user);
        }
      }

      return done(null, user);
    } catch (error) {
      return done(error, undefined);
    }
  }
);

// Forward extra authorization params (e.g. `prompt=select_account`) into the
// GitHub authorization URL so the user can be forced to pick an account.
githubStrategy.authorizationParams = function (options) {
  const params = {};
  if (options && typeof options.prompt === 'string') {
    params.prompt = options.prompt;
  }
  return params;
};

passport.use(githubStrategy);

// Serialize user into session (store only the id)
passport.serializeUser((user, done) => {
  done(null, String(user._id ?? user.id));
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    let user;
    if (isMongoDBConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return done(null, false);
      }
      const doc = await User.findById(new mongoose.Types.ObjectId(id));
      if (!doc) {
        return done(null, false);
      }
      // Hand the request a detached plain object with decrypted tokens so
      // controllers can call GitHub without ever exposing ciphertext.
      user = doc.toObject();
      try {
        user.accessToken = decryptToken(user.accessToken);
        user.refreshToken = decryptToken(user.refreshToken);
      } catch {
        // Wrong/missing key or corrupt ciphertext: treat the session as logged
        // out instead of failing the request.
        console.warn(
          '[passport] Stored GitHub token could not be decrypted; treating session as logged out'
        );
        return done(null, false);
      }
    } else {
      // Find in cache by matching the _id (which is a string in our mock)
      for (const [, cachedUser] of userCache.entries()) {
        if (cachedUser._id === id) {
          user = cachedUser;
          break;
        }
      }
    }
    if (!user) {
      return done(null, false);
    }
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

export default passport;
