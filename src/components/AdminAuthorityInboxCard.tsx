import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Send, ShieldCheck, X } from 'lucide-react';
import type { AdminMessageEntity, AppLanguage } from '../types/carHisab';
import { formatDateTimeReadable } from '../i18n/appStrings';

interface AdminAuthorityInboxCardProps {
  language: AppLanguage;
  isCloudSynced: boolean;
  messages: AdminMessageEntity[];
  unreadCount: number;
  onMarkRead: () => void;
  onReply: (subject: string, body: string) => Promise<boolean>;
  onOpenSettings: () => void;
}

export function AdminAuthorityInboxCard({
  language,
  isCloudSynced,
  messages,
  unreadCount,
  onMarkRead,
  onReply,
  onOpenSettings,
}: AdminAuthorityInboxCardProps) {
  const isBn = language === 'BANGLA';
  const [showThreadModal, setShowThreadModal] = useState(false);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);

  const latestAdminMessage = useMemo(() => {
    const adminMsgs = messages.filter((m) => m.senderRole === 'ADMIN');
    if (adminMsgs.length > 0) return adminMsgs[adminMsgs.length - 1];
    return messages.length > 0 ? messages[messages.length - 1] : null;
  }, [messages]);

  useEffect(() => {
    if (showThreadModal && unreadCount > 0) {
      onMarkRead();
    }
  }, [onMarkRead, showThreadModal, unreadCount]);

  const handleOpenThread = () => {
    if (!replySubject && latestAdminMessage?.subject) {
      setReplySubject(`Re: ${latestAdminMessage.subject}`);
    }
    setShowThreadModal(true);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim() || sending) return;
    setSending(true);
    try {
      const ok = await onReply(
        replySubject.trim() || (isBn ? 'Admin Authority-কে উত্তর' : 'Reply to Admin Authority'),
        replyBody.trim(),
      );
      if (ok) {
        setReplyBody('');
      }
    } finally {
      setSending(false);
    }
  };

  if (!isCloudSynced && messages.length === 0) {
    return (
      <button
        type="button"
        onClick={onOpenSettings}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/50"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-black dark:bg-neutral-900 dark:text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold">
              {isBn ? 'Admin Authority বার্তা ইনবক্স' : 'Admin Authority Messages'}
            </div>
            <div className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
              {isBn
                ? 'অফিশিয়াল নোটিশ পেতে ও উত্তর দিতে সেটিংস থেকে Google সিঙ্ক চালু করুন'
                : 'Connect Google in Settings to receive official notices & reply'}
            </div>
          </div>
        </div>
        <span className="shrink-0 text-xs font-bold underline underline-offset-2">
          {isBn ? 'সংযুক্ত করুন' : 'Connect'}
        </span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpenThread}
        className={`flex min-h-[56px] w-full items-start justify-between gap-3 rounded-2xl border p-4 text-left transition ${
          unreadCount > 0
            ? 'border-black bg-neutral-50 hover:bg-neutral-100 dark:border-white dark:bg-neutral-900 dark:hover:bg-neutral-800'
            : 'border-neutral-200 bg-white hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold">
                {isBn ? 'Admin Authority বার্তা' : 'Admin Authority'}
              </span>
              {unreadCount > 0 && (
                <span className="text-xs font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  · {unreadCount} {isBn ? 'নতুন বার্তা' : 'unread'}
                </span>
              )}
              {latestAdminMessage && (
                <span className="text-[11px] text-neutral-500 tabular-nums">
                  · {formatDateTimeReadable(latestAdminMessage.createdAtMillis)}
                </span>
              )}
            </div>

            {latestAdminMessage ? (
              <p className="mt-1 line-clamp-2 text-xs text-neutral-700 dark:text-neutral-300">
                {latestAdminMessage.subject ? (
                  <>
                    <strong className="font-bold">{latestAdminMessage.subject}: </strong>
                  </>
                ) : null}
                {latestAdminMessage.body}
              </p>
            ) : (
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {isBn
                  ? 'Admin Authority থেকে কোনো বার্তা এলে এখানে দেখাবে। সরাসরি বার্তা পাঠাতে ট্যাপ করুন।'
                  : 'Official notices from Admin Authority appear here. Tap to view or message Admin.'}
              </p>
            )}
          </div>
        </div>

        <span className="flex shrink-0 items-center gap-1 self-center text-xs font-extrabold">
          <MessageSquare className="h-3.5 w-3.5" />
          <span>{messages.length > 0 ? (isBn ? 'খুলুন ও উত্তর দিন' : 'Open & Reply') : isBn ? 'বার্তা দিন' : 'Message'}</span>
        </span>
      </button>

      {showThreadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl border border-neutral-300 bg-white text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-white dark:bg-white dark:text-black">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold">
                    {isBn ? 'Admin Authority বার্তা ও উত্তর' : 'Admin Authority Messages'}
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    {isBn
                      ? 'এডমিন অথরিটির নোটিশ দেখুন এবং সরাসরি রিপ্লাই পাঠান'
                      : 'Official notices from Admin Authority & direct reply thread'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowThreadModal(false)}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-900"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Chronological Conversation */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="py-10 text-center text-xs text-neutral-500">
                  {isBn
                    ? 'এখনো Admin Authority থেকে কোনো বার্তা আসেনি। নিচে আপনার প্রশ্ন বা বার্তা লিখে পাঠাতে পারেন।'
                    : 'No notices from Admin Authority yet. You can send a message below.'}
                </div>
              ) : (
                messages.map((msg) => {
                  const isAdmin = msg.senderRole === 'ADMIN';
                  return (
                    <div
                      key={msg.docId}
                      className={`rounded-xl border p-3.5 ${
                        isAdmin
                          ? 'border-black bg-neutral-50 dark:border-white/40 dark:bg-neutral-900'
                          : 'ml-6 border-neutral-200 bg-white dark:border-neutral-800 dark:bg-black'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold">
                          {isAdmin ? 'Admin Authority' : isBn ? 'আপনি' : 'You'}
                        </span>
                        <span className="text-neutral-500 tabular-nums">
                          {formatDateTimeReadable(msg.createdAtMillis)}
                        </span>
                      </div>
                      {msg.subject && (
                        <div className="mt-1 text-xs font-bold">{msg.subject}</div>
                      )}
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                        {msg.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Reply Composer */}
            <form
              onSubmit={handleSendReply}
              className="space-y-2.5 border-t border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/60"
            >
              <input
                value={replySubject}
                onChange={(e) => setReplySubject(e.target.value)}
                placeholder={isBn ? 'বিষয় (ঐচ্ছিক)' : 'Subject (optional)'}
                maxLength={140}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:focus:border-white"
              />
              <textarea
                rows={2}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder={
                  isBn
                    ? 'Admin Authority-কে আপনার উত্তর বা বার্তা লিখুন...'
                    : 'Write your reply to Admin Authority...'
                }
                maxLength={1000}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:focus:border-white"
              />
              <button
                type="submit"
                disabled={sending || !replyBody.trim()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                <Send className="h-4 w-4" />
                <span>
                  {sending
                    ? isBn
                      ? 'পাঠানো হচ্ছে...'
                      : 'Sending...'
                    : isBn
                      ? 'উত্তর পাঠান'
                      : 'Send Reply'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
