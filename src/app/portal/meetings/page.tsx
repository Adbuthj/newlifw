'use client';
import { useEffect, useRef, useState } from 'react';

interface Meeting {
  id: string;
  title: string;
  description?: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  provider: string;
  audience: string;
  isLocked: boolean;
  host: { name: string };
}

interface JoinData {
  provider: string;
  roomId: string;
  token?: string;
  joinUrl?: string;
  jitsiDomain?: string;
  livekitUrl?: string;
  isModerator: boolean;
  meeting: { title: string; waitingRoom?: boolean; chatEnabled?: boolean; isLocked: boolean };
}

function Countdown({ target }: { target: string }) {
  const [diff, setDiff] = useState(0);
  useEffect(() => {
    const update = () => setDiff(new Date(target).getTime() - Date.now());
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [target]);

  if (diff <= 0) return <span className="badge-green">Starting now</span>;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return <span className="text-sm font-mono text-brand-700">{h > 0 ? `${h}h ` : ''}{m}m {String(s).padStart(2, '0')}s</span>;
}

function JitsiRoom({ joinData, onClose }: { joinData: JoinData; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const apiRef = useRef<unknown>(null);

  useEffect(() => {
    const domain = (joinData.jitsiDomain || 'https://meet.jit.si').replace(/^https?:\/\//, '');
    function init() {
      if (!ref.current || !window.JitsiMeetExternalAPI) return;
      const api = new (window as any).JitsiMeetExternalAPI(domain, {
        roomName: joinData.roomId,
        parentNode: ref.current,
        jwt: joinData.token,
        userInfo: {},
        configOverwrite: {
          disableDeepLinking: true,
          prejoinPageEnabled: joinData.meeting.waitingRoom !== false,
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          TOOLBAR_BUTTONS: joinData.isModerator
            ? ['microphone', 'camera', 'closedcaptions', 'desktop', 'chat', 'recording', 'settings', 'raisehand', 'videoquality', 'mute-everyone']
            : ['microphone', 'camera', 'chat', 'raisehand', 'videoquality'],
        },
      });
      api.on('readyToClose', onClose);
      apiRef.current = api;
    }

    if ((window as any).JitsiMeetExternalAPI) { init(); return; }
    const script = document.createElement('script');
    script.src = `${joinData.jitsiDomain || 'https://meet.jit.si'}/external_api.js`;
    script.async = true;
    script.onload = init;
    document.head.appendChild(script);

    return () => {
      (apiRef.current as any)?.dispose?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="bg-brand-900 text-white px-4 h-10 flex items-center justify-between shrink-0">
        <span className="text-sm font-semibold">{joinData.meeting.title}</span>
        <button onClick={onClose} className="text-white/70 hover:text-white px-3 py-1 text-sm rounded">Leave Meeting</button>
      </div>
      <div ref={ref} className="flex-1" />
    </div>
  );
}

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);
  const [joinData, setJoinData] = useState<JoinData | null>(null);
  const [csrfToken, setCsrfToken] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken));
    fetch('/api/member/meetings').then(r => r.json()).then(d => setMeetings(d.meetings || [])).finally(() => setLoading(false));
  }, []);

  async function joinMeeting(id: string) {
    setError('');
    setJoining(id);
    try {
      const res = await fetch(`/api/member/meetings/${id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Could not join meeting'); return; }

      if (data.provider === 'ZOOM_MEET_FALLBACK' && data.joinUrl) {
        window.open(data.joinUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      setJoinData(data);
    } catch { setError('Network error. Please try again.'); }
    finally { setJoining(null); }
  }

  if (joinData) {
    return <JitsiRoom joinData={joinData} onClose={() => setJoinData(null)} />;
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-brand-900">🎥 Meetings</h1>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
      {loading && <p className="text-gray-400 text-sm">Loading meetings…</p>}
      {!loading && meetings.length === 0 && <div className="card text-center py-12 text-gray-400">No upcoming meetings scheduled.</div>}

      <div className="space-y-4">
        {meetings.map(m => (
          <div key={m.id} className="card flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h2 className="font-serif font-bold text-brand-900">{m.title}</h2>
                {m.status === 'LIVE' && <span className="badge-green">🔴 LIVE</span>}
                {m.isLocked && <span className="badge-red">🔒 Locked</span>}
              </div>
              {m.description && <p className="text-sm text-gray-500 mb-1">{m.description}</p>}
              <p className="text-xs text-gray-400">
                Host: {m.host.name} · {m.durationMinutes} min · {new Date(m.scheduledAt).toLocaleString()}
              </p>
              {m.status === 'SCHEDULED' && new Date(m.scheduledAt) > new Date() && (
                <div className="mt-1">
                  <span className="text-xs text-gray-400 mr-1">Starts in:</span>
                  <Countdown target={m.scheduledAt} />
                </div>
              )}
            </div>
            <div className="shrink-0">
              {m.isLocked ? (
                <button disabled className="btn-secondary opacity-50 cursor-not-allowed">🔒 Locked</button>
              ) : (
                <button
                  onClick={() => joinMeeting(m.id)}
                  disabled={joining === m.id}
                  className="btn-primary"
                >
                  {joining === m.id ? 'Joining…' : m.status === 'LIVE' ? 'Join Live 🔴' : 'Join Meeting'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
