import mongoose, { Schema } from 'mongoose';

const githubConnectionSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
    },
    connectedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    githubUserId: {
      type: Number,
      required: true,
    },
    githubLogin: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    avatarUrl: {
      type: String,
      default: null,
      maxlength: 500,
    },
    scopes: {
      type: [String],
      default: [],
    },
    encryptedAccessToken: {
      type: String,
      required: true,
      select: false,
    },
    status: {
      type: String,
      enum: ['CONNECTED', 'DISCONNECTED', 'ERROR'],
      default: 'CONNECTED',
    },
    connectedAt: {
      type: Date,
      default: () => new Date(),
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

githubConnectionSchema.index({ organizationId: 1, status: 1 });

export const GitHubConnectionModel =
  mongoose.models.GitHubConnection ?? mongoose.model('GitHubConnection', githubConnectionSchema);

const githubOAuthStateSchema = new Schema(
  {
    stateHash: {
      type: String,
      required: true,
      unique: true,
    },
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    redirectPath: {
      type: String,
      default: '/sources',
      maxlength: 200,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

githubOAuthStateSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GitHubOAuthStateModel =
  mongoose.models.GitHubOAuthState ?? mongoose.model('GitHubOAuthState', githubOAuthStateSchema);
