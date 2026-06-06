/**
 * Instagram modülü ortak tip tanımları.
 * Meta Graph API response shape'leri + event bus payload'ları burada tutulur.
 */

// ─── Meta Graph API yanıt tipleri ────────────────────────────────────────────

export interface MetaProfileResponse {
  id: string;
  username: string;
  name?: string;
  biography?: string;
  followers_count?: number;
  profile_picture_url?: string;
}

export interface MetaMediaItem {
  id: string;
  media_type?: string;
  caption?: string;
  permalink?: string;
  thumbnail_url?: string;
  like_count?: number;
  comments_count?: number;
  timestamp?: string;
}

export interface MetaMediaResponse {
  data: MetaMediaItem[];
}

export interface MetaSendMessageResponse {
  recipient_id?: string;
  message_id?: string;
}

// ─── IgPost projeksiyon tipi (fetchMedia dönüş tipi) ─────────────────────────

export interface IgPostResult {
  id: string;
  accountId: string;
  igMediaId: string;
  mediaType?: string | null;
  caption?: string | null;
  permalink?: string | null;
  thumbnailUrl?: string | null;
  likeCount?: number | null;
  commentsCount?: number | null;
  postedAt?: Date | null;
  fetchedAt: Date;
}

// ─── Profil dönüş tipi ───────────────────────────────────────────────────────

export interface IgProfileResult {
  username: string;
  name?: string | null;
  bio?: string | null;
  followersCount?: number | null;
  profilePicUrl?: string | null;
}

// ─── sendMessage mesaj yükü ──────────────────────────────────────────────────

export interface SendMessagePayload {
  text?: string;
  attachments?: unknown[];
  buttons?: unknown[];
}

// ─── EventEmitter2 event payload'ları (ig.message.received / ig.comment.received) ─

export interface IgMessageReceivedEvent {
  accountId: string;
  contactIgsid: string;
  username: string;
  name: string;
  text: string;
  type: string;
  conversationId: string;
  contactId: string;
}

export interface IgCommentReceivedEvent {
  accountId: string;
  postId: string;
  commentId: string;
  fromUsername: string;
  text: string;
}

// ─── Meta Webhook gelen event yapısı ─────────────────────────────────────────

export interface MetaWebhookBody {
  object?: string;
  entry?: MetaWebhookEntry[];
}

export interface MetaWebhookEntry {
  id: string;
  messaging?: MetaWebhookMessaging[];
  changes?: MetaWebhookChange[];
}

export interface MetaWebhookMessaging {
  sender: { id: string };
  recipient: { id: string };
  timestamp?: number;
  message?: {
    mid: string;
    text?: string;
    attachments?: unknown[];
  };
}

export interface MetaWebhookChange {
  field: string;
  value: {
    from?: { id: string; username?: string };
    id?: string;
    media?: { id?: string };
    text?: string;
    timestamp?: number;
  };
}
