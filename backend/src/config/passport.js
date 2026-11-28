import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import User from '../models/User.js';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

// In-memory store for development when MongoDB is not connected
const userCache = new Map();

// Helper to check if MongoDB is connected
function isMongoDBConnected() {
  return mongoose.connection.readyState === 1; // 1 = connected
}

// GitHub OAuth strategy
const githubStrategy = new GitHubStrategy(
  {
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: process.env.GITHUB_CALLBACK_URL,
    scope: ['user:email', 'repo'], // We'll need repo scope to access repositories
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      let user;
      const githubId = profile.id;

      if (isMongoDBConnected()) {
        // Use MongoDB
        user = await User.findOne({ githubId });
        if (user) {
          // Update tokens if they exist
          user.accessToken = accessToken;
          user.refreshToken = refreshToken ?? user.refreshToken;
          await user.save();
        } else {
          // Create new user
          user = await User.create({
            githubId,
            username: profile.username ?? '',
            email: profile.emails?.[0]?.value ?? '',
            avatar: profile.photos?.[0]?.value ?? '',
            accessToken,
            refreshToken,
          });
        }
      } else {
        // Use in-memory cache
        user = userCache.get(githubId);
        if (user) {
          // Update tokens
          user.accessToken = accessToken;
          user.refreshToken = refreshToken ?? user.refreshToken;
          userCache.set(githubId, user);
        } else {
          // Create new user object
          user = {
            _id: new mongoose.Types.ObjectId().toString(), // Mock ObjectId string
            githubId,
            username: profile.username ?? '',
            email: profile.emails?.[0]?.value ?? '',
            avatar: profile.photos?.[0]?.value ?? '',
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
      user = await User.findById(new mongoose.Types.ObjectId(id));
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
      return done(new Error('User not found'), null);
    }
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

export default passport;