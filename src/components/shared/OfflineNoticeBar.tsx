import React from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { storage } from '../../services/storage';
import { isStrictLiveMode } from '../../services/supabaseClient';

export interface SyncOutcome {
  syncedCount: number;
  remainingCount: number;
  error?: string;
}

interface OfflineNoticeBarProps {
  isOnline: boolean;
  queuedCount: number;
  onSyncComplete: (outcome: SyncOutcome) => void;
}

export const OfflineNoticeBar: React.FC<OfflineNoticeBarProps> = ({
  isOnline,
  queuedCount,
  onSyncComplete
}) => {
  const [isSyncing, setIsSyncing] = React.useState(false);

  if (isOnline && queuedCount === 0) return null;

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      const res = await storage.syncOfflineQueueAsync();
      setIsSyncing(false);
      onSyncComplete({
        syncedCount: res.syncedCount,
        remainingCount: res.remainingCount,
        error: res.error
      });
    } catch (err: any) {
      setIsSyncing(false);
      if (isStrictLiveMode) {
        onSyncComplete({
          syncedCount: 0,
          remainingCount: queuedCount,
          error: err?.message || 'SYNC_FAILED'
        });
        return;
      }
      const count = storage.syncOfflineQueue();
      onSyncComplete({
        syncedCount: count,
        remainingCount: storage.getOfflineQueue().length
      });
    }
  };

  return (
    <div className={`px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-sm transition-all ${
      !isOnline
        ? 'bg-amber-500 text-black'
        : 'bg-emerald-700 text-white'
    }`}>
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <>
            <WifiOff className="w-4 h-4 shrink-0 animate-pulse" />
            <span>ऑफलाइन मोड: इंटरनेट उपलब्ध नाही. तक्रारी डिव्हाइसवर सेव्ह होतील.</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-200" />
            <span>इंटरनेट उपलब्ध आहे. डिव्हाइसवर {queuedCount} तक्रारी सिंक होणे बाकी आहेत.</span>
          </>
        )}
      </div>

      {isOnline && queuedCount > 0 && (
        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className="ml-2 px-2.5 py-1 rounded bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 active:scale-95 flex items-center gap-1 shadow-xs cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'सिंक होत आहे...' : 'आता सिंक करा'}</span>
        </button>
      )}
    </div>
  );
};
