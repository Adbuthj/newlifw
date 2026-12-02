import { SignJWT } from 'jose';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { env } from './env';

export interface MeetingTokenResult {
  provider: 'JITSI' | 'LIVEKIT' | 'ZOOM_MEET_FALLBACK';
  roomId: string;
  token?: string;
  joinUrl?: string;
  jitsiDomain?: string;
  livekitUrl?: string;
  isModerator: boolean;
}

export async function createJitsiJwt(params: {
  roomId: string;
  userId: string;
  userName: string;
  userEmail: string;
  isModerator: boolean;
}): Promise<string | undefined> {
  if (!env.jitsiAppId || !env.jitsiAppSecret) {
    return undefined;
  }

  const secret = new TextEncoder().encode(env.jitsiAppSecret);
  const domainHost = env.jitsiDomain.replace(/^https?:\/\//, '');

  return new SignJWT({
    aud: 'jitsi',
    iss: env.jitsiAppId,
    sub: domainHost,
    room: params.roomId,
    context: {
      user: {
        id: params.userId,
        name: params.userName,
        email: params.userEmail,
        moderator: params.isModerator ? 'true' : 'false',
      },
      features: {
        livestreaming: false,
        recording: params.isModerator,
      },
    },
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(secret);
}

export async function createLiveKitToken(params: {
  roomId: string;
  userId: string;
  userName: string;
  isModerator: boolean;
  chatEnabled: boolean;
}): Promise<string> {
  if (!env.livekitApiKey || !env.livekitApiSecret) {
    throw new Error('LiveKit credentials are not configured');
  }

  const at = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity: params.userId,
    name: params.userName,
    ttl: '2h',
  });

  at.addGrant({
    room: params.roomId,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: params.chatEnabled,
    roomAdmin: params.isModerator,
    roomRecord: params.isModerator,
  });

  return at.toJwt();
}

export function getLiveKitRoomService(): RoomServiceClient | null {
  if (!env.livekitUrl || !env.livekitApiKey || !env.livekitApiSecret) {
    return null;
  }
  const httpUrl = env.livekitUrl.replace(/^wss:\/\//, 'https://').replace(/^ws:\/\//, 'http://');
  return new RoomServiceClient(httpUrl, env.livekitApiKey, env.livekitApiSecret);
}

export async function muteLiveKitParticipant(roomId: string, identity: string, muted: boolean) {
  const svc = getLiveKitRoomService();
  if (!svc) return false;
  const participants = await svc.listParticipants(roomId);
  const target = participants.find((p) => p.identity === identity);
  if (!target) return false;

  for (const track of target.tracks) {
    await svc.mutePublishedTrack(roomId, identity, track.sid, muted);
  }
  return true;
}

export async function removeLiveKitParticipant(roomId: string, identity: string) {
  const svc = getLiveKitRoomService();
  if (!svc) return false;
  await svc.removeParticipant(roomId, identity);
  return true;
}
