import { Clock, Users } from 'lucide-react';
import type { Language, QueueSnapshot } from '../../shared/types';
import { TRANSLATIONS } from '../lib/i18n';
import { formatTime12h } from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface QueuePageProps {
  queue: QueueSnapshot;
  connected: boolean;
  lang: Language;
}

export function QueuePage({ queue, connected, lang }: QueuePageProps) {
  const t = TRANSLATIONS[lang];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E3DED3]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#625E57] mb-2">
            {/* Live SSE stream connection dot — genuine streaming telemetry */}
            <span
              className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-600' : 'bg-amber-500'}`}
              aria-hidden="true"
            />
            <span>{connected ? t.liveStreamActive : t.reconnectingQueue}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{queue.date}</span>
          </div>
          <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.queue}</h1>
          <p className="mt-2 text-sm text-[#625E57]">
            {t.queueNote}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('/book')}
          className="bg-[#0E0E0D] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:bg-[#9E7C44] transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          {t.bookAppointment}
        </button>
      </div>

      {/* Now Serving & Next */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-10 border-b border-[#E3DED3]">
        <div className="bg-[#0E0E0D] text-[#FAF9F6] p-8 sm:p-10 rounded-xl">
          <div className="text-xs font-semibold text-[#C9A96E] mb-3">{t.currentlyInChair}</div>
          {queue.current ? (
            <div>
              <div className="font-mono text-6xl font-semibold text-[#FAF9F6] tabular-nums">
                #{String(queue.current.queueNumber).padStart(2, '0')}
              </div>
              <div className="mt-3 font-display text-3xl text-[#FAF9F6]">{queue.current.customerName}</div>
              <div className="mt-2 text-sm text-[#C9C3B8]">
                {queue.current.barberName} · {queue.current.hairstyleName}
              </div>
              <div className="mt-1 text-xs text-[#9C968A] tabular-nums">
                {t.statusLabels[queue.current.status] || queue.current.status} · {formatTime12h(queue.current.appointmentTime)}
              </div>
            </div>
          ) : (
            <div className="py-6 text-[#B8B2A6]">
              <div className="font-display text-3xl text-[#FAF9F6]">{t.chairReady}</div>
              <p className="mt-2 text-sm">{t.chairReadyDesc}</p>
            </div>
          )}
        </div>

        <div className="bg-[#EFECE4] p-8 sm:p-10 flex flex-col justify-between rounded-xl">
          <div>
            <div className="text-xs font-semibold text-[#9E7C44] mb-3">{t.nextUp}</div>
            {queue.next ? (
              <div>
                <div className="font-mono text-6xl font-semibold text-[#1A1917] tabular-nums">
                  #{String(queue.next.queueNumber).padStart(2, '0')}
                </div>
                <div className="mt-3 font-display text-3xl text-[#1A1917]">{queue.next.customerName}</div>
                <div className="mt-2 text-sm text-[#625E57]">
                  {queue.next.barberName} · {queue.next.serviceNames}
                </div>
              </div>
            ) : (
              <div className="py-6">
                <div className="font-display text-3xl text-[#1A1917]">{t.noWaitingClients}</div>
                <p className="mt-2 text-sm text-[#625E57]">{t.lineClear}</p>
              </div>
            )}
          </div>
          <div className="mt-6 pt-4 border-t border-[#D9D3C7] flex items-center gap-6 text-xs text-[#625E57]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#9E7C44]" />
              {queue.waiting.length} {t.waitingCountLabel}
            </span>
            {queue.next && (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#9E7C44]" />
                {t.estWait}: {queue.next.estimatedWaitMinutes} {t.minutes}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Waiting Ledger */}
      <div className="pt-10">
        <h2 className="font-display text-3xl font-semibold text-[#1A1917] mb-6">{t.waitingQueueHeading}</h2>
        {queue.waiting.length === 0 ? (
          <div className="border border-[#E3DED3] p-10 text-center text-sm text-[#625E57] rounded-xl">
            {t.noWaitingToday}
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-[#E3DED3]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3DED3] text-xs font-medium text-[#625E57]">
                <tr>
                  <th className="py-3 pr-4">Queue #</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Barber</th>
                  <th className="py-3 px-4">Style / Services</th>
                  <th className="py-3 px-4">Appt Time</th>
                  <th className="py-3 px-4">Est. Wait</th>
                  <th className="py-3 pl-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3DED3]">
                {queue.waiting.map((entry) => (
                  <tr key={entry.appointmentId} className="hover:bg-[#EFECE4]/50">
                    <td className="py-3.5 pr-4 font-mono font-semibold text-[#1A1917] tabular-nums">
                      #{String(entry.queueNumber).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1A1917]">{entry.customerName}</td>
                    <td className="py-3.5 px-4 text-[#625E57]">{entry.barberName}</td>
                    <td className="py-3.5 px-4 text-[#625E57]">{entry.hairstyleName}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#625E57] tabular-nums">
                      {formatTime12h(entry.appointmentTime)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#1A1917] tabular-nums">
                      {entry.estimatedWaitMinutes} {t.minutes} ({entry.customersAhead} {t.aheadLabel})
                    </td>
                    <td className="py-3.5 pl-4 text-right text-xs font-medium text-[#9E7C44]">
                      {t.statusLabels[entry.status] || entry.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
