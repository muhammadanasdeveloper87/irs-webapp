'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LuUsers, LuImage } from 'react-icons/lu';
import { HiCheck, HiXMark, HiChevronRight } from 'react-icons/hi2';
import cn from '@/components/cn';
import { useJobs } from '@/context/JobsContext';
import { approvalsApi } from '@/services/approvals.service';
import type { ApprovalDecision, ApprovalQueueItem, ApprovalsMetrics } from '@/services/approvals.service';
import { jobsApi } from '@/services/jobs.service';
import { getApiErrorMessage } from '@/services/auth.service';

const emptyMetrics: ApprovalsMetrics = {
  waiting: { count: 0, label: 'Waiting' },
  oldest: { value: '—', label: 'Oldest waiting' },
  declined: { count: 0, label: 'Declined', badge: '0 this month' },
};

function useApprovalPhotoUrls(job: ApprovalQueueItem | undefined) {
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!job || job.photos.length === 0) {
      setPhotoUrls({});
      return;
    }

    let cancelled = false;
    const createdUrls: string[] = [];
    setPhotoUrls({});

    Promise.all(job.photos.map(async (photo) => {
      try {
        const blob = await jobsApi.photoBlob(job.reference, photo.id);
        const url = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return [photo.id, ''] as const;
        }
        createdUrls.push(url);
        return [photo.id, url] as const;
      } catch {
        return [photo.id, ''] as const;
      }
    })).then((entries) => {
      if (!cancelled) {
        setPhotoUrls(Object.fromEntries(entries.filter(([, url]) => Boolean(url))));
      }
    });

    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [job?.reference, job?.photos]);

  return photoUrls;
}

export default function ApprovalsPage() {
  const { showNotification } = useJobs();
  const [approvalsList, setApprovalsList] = useState<ApprovalQueueItem[]>([]);
  const [metrics, setMetrics] = useState<ApprovalsMetrics>(emptyMetrics);
  const [selectedId, setSelectedId] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedDecision, setSelectedDecision] = useState<ApprovalDecision>('APPROVED');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState('');

  const selectedJob = approvalsList.find((item) => item.id === selectedId) || approvalsList[0];
  const photoUrls = useApprovalPhotoUrls(selectedJob);

  const refreshApprovals = useCallback(async () => {
    const response = await approvalsApi.list();
    setApprovalsList(response.data);
    setMetrics(response.metrics);
    return response;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRequestError('');
    approvalsApi.list()
      .then((response) => {
        if (cancelled) return;
        setApprovalsList(response.data);
        setMetrics(response.metrics);
        setSelectedId(response.data[0]?.id || '');
      })
      .catch((error) => {
        if (!cancelled) setRequestError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setSelectedDecision('APPROVED');
  }, [selectedId]);

  const handleNoteChange = (id: string, text: string) => {
    setNotes((previous) => ({ ...previous, [id]: text }));
  };

  const handleSaveAndLeave = async () => {
    if (!selectedJob || saving) return;

    const currentIndex = approvalsList.findIndex((item) => item.id === selectedJob.id);
    setSaving(true);
    setRequestError('');
    try {
      const result = await approvalsApi.decide(
        selectedJob.reference,
        selectedDecision,
        notes[selectedJob.id] || undefined,
      );
      const refreshed = await refreshApprovals();
      const nextIndex = Math.min(Math.max(currentIndex, 0), refreshed.data.length - 1);
      setSelectedId(refreshed.data[nextIndex]?.id || '');
      setNotes((previous) => {
        const next = { ...previous };
        delete next[selectedJob.id];
        return next;
      });
      showNotification({
        status: 'success',
        title: 'Approval saved',
        message: `${result.reference}: ${result.message}. The decision and note were recorded.`,
      });
    } catch (error) {
      const message = getApiErrorMessage(error);
      setRequestError(message);
      showNotification({ status: 'error', title: 'Approval could not be saved', message });
      // Refresh in case another administrator actioned this item while it was open.
      try {
        const refreshed = await refreshApprovals();
        if (!refreshed.data.some((item) => item.id === selectedJob.id)) {
          setSelectedId(refreshed.data[0]?.id || '');
        }
      } catch {
        // Keep the original request error visible if the refresh also fails.
      }
    } finally {
      setSaving(false);
    }
  };

  const renderDecision = (
    value: ApprovalDecision,
    title: string,
    tone: 'amber' | 'green' | 'rose',
  ) => {
    const styles = {
      amber: {
        selected: 'bg-[#fef3c7] border-amber-300 ring-2 ring-amber-400/30 shadow-xs',
        normal: 'bg-[#fef3c7]/70 hover:bg-[#fef3c7] border-amber-200/60',
        icon: 'bg-[#f59e0b]',
        text: 'text-[#92400e]',
        chevron: 'text-[#b45309]/70',
      },
      green: {
        selected: 'bg-[#dcfce7] border-emerald-300 ring-2 ring-emerald-400/30 shadow-xs',
        normal: 'bg-[#dcfce7]/70 hover:bg-[#dcfce7] border-emerald-200/60',
        icon: 'bg-[#10b981]',
        text: 'text-[#065f46]',
        chevron: 'text-[#047857]/70',
      },
      rose: {
        selected: 'bg-[#fee2e2] border-rose-300 ring-2 ring-rose-400/30 shadow-xs',
        normal: 'bg-[#fee2e2]/70 hover:bg-[#fee2e2] border-rose-200/60',
        icon: 'bg-[#ef4444]',
        text: 'text-[#991b1b]',
        chevron: 'text-[#b91c1c]/70',
      },
    }[tone];
    const active = selectedDecision === value;

    return (
      <button
        key={value}
        type="button"
        disabled={saving}
        onClick={() => setSelectedDecision(value)}
        className={cn(
          'w-full flex items-center justify-between p-3.5 sm:p-4 rounded-2xl transition-all cursor-pointer text-left border disabled:cursor-not-allowed disabled:opacity-60',
          active ? styles.selected : styles.normal,
        )}
      >
        <div className="flex items-center gap-3">
          <div className={cn('size-6 rounded-full text-white flex items-center justify-center shrink-0', styles.icon)}>
            {value === 'DECLINED' ? <HiXMark className="size-4 stroke-[2.5]" /> : <HiCheck className="size-4 stroke-[2.5]" />}
          </div>
          <span className={cn('text-sm font-semibold', styles.text)}>{title}</span>
        </div>
        <HiChevronRight className={cn('size-4 shrink-0', styles.chevron)} />
      </button>
    );
  };

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Approvals</h1>
        <p className="mt-1 text-sm text-slate-500 font-medium">
          Jobs flagged Needs Approval. Discuss with the client by phone, then record the decision.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-orange-50 text-[#d97706] flex items-center justify-center"><LuUsers className="size-5" /></div>
            <span className="text-sm font-semibold text-slate-500">{metrics.waiting.label}</span>
          </div>
          <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">{metrics.waiting.count}</span>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-sky-50 text-[#0ea5e9] flex items-center justify-center"><LuUsers className="size-5" /></div>
            <span className="text-sm font-semibold text-slate-500">{metrics.oldest.label}</span>
          </div>
          <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">{metrics.oldest.value}</span>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all hover:shadow-md sm:col-span-2 lg:col-span-1 col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <div className="size-9 rounded-xl bg-rose-50 text-[#f43f5e] flex items-center justify-center"><LuUsers className="size-5" /></div>
            <span className="text-sm font-semibold text-slate-500">{metrics.declined.label}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[40px] font-bold tracking-tight text-slate-900 leading-none">{metrics.declined.count}</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-500">{metrics.declined.badge}</span>
          </div>
        </div>
      </div>

      {requestError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {requestError}
          <button type="button" onClick={() => { setLoading(true); approvalsApi.list().then((response) => { setApprovalsList(response.data); setMetrics(response.metrics); setSelectedId(response.data[0]?.id || ''); setRequestError(''); }).catch((error) => setRequestError(getApiErrorMessage(error))).finally(() => setLoading(false)); }} className="ml-3 font-semibold underline">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading approvals...</div>
          ) : approvalsList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-500"><HiCheck className="size-6" /></div>
              <h3 className="font-bold text-slate-900">All caught up</h3>
              <p className="mt-1 text-sm text-slate-500">There are no jobs waiting for client approval.</p>
            </div>
          ) : approvalsList.map((item) => {
            const isSelected = item.id === selectedJob?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  'w-full rounded-2xl p-5 bg-white transition-all cursor-pointer select-none text-left',
                  isSelected ? 'border-2 border-[#38bdf8] shadow-sm' : 'border border-slate-200/80 hover:border-slate-300 shadow-sm',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="text-[#0ea5e9] shrink-0 mt-0.5">
                      <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-snug">{item.reference} · {item.type}</h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5 truncate">{item.location}</p>
                    </div>
                  </div>
                  <span className={cn(
                    'shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold',
                    item.timeBadgeVariant === 'rose' ? 'bg-rose-50 text-rose-500' : 'bg-amber-50 text-amber-600',
                  )}>{item.timeBadge}</span>
                </div>
                <div className="mt-3.5 rounded-xl bg-slate-50/80 p-3 border border-slate-100/80">
                  <p className="text-xs sm:text-[13px] text-slate-600 font-normal leading-relaxed">{item.flaggedText}</p>
                </div>
              </button>
            );
          })}
        </div>

        {selectedJob && !loading && (
          <div className="lg:col-span-6 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-slate-900 leading-snug">{selectedJob.reference} · {selectedJob.type}</h2>
                <p className="text-xs text-slate-400 font-medium mt-1">{selectedJob.location}</p>
                <p className="text-xs text-slate-500 mt-1">Client: {selectedJob.client}</p>
              </div>
              <span className="shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#fef3c7] text-[#b45309] border border-amber-200/50">{selectedJob.tag}</span>
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed font-normal whitespace-pre-wrap">{selectedJob.details}</p>
            {selectedJob.workNote && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 whitespace-pre-wrap">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Work notes</span>
                {selectedJob.workNote}
              </div>
            )}

            <div className="my-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Job photos</span>
                <span className="text-xs text-slate-400">{selectedJob.photos.length} photo{selectedJob.photos.length === 1 ? '' : 's'}</span>
              </div>
              {selectedJob.photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-3.5">
                  {selectedJob.photos.map((photo) => (
                    <div key={photo.id} className="aspect-4/3 overflow-hidden rounded-2xl border border-sky-100 bg-[#dff1fd]">
                      {photoUrls[photo.id] ? (
                        <img src={photoUrls[photo.id]} alt={photo.filename} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center"><LuImage className="size-6 sm:size-7 text-[#38bdf8]" /></div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-400">
                  <LuImage className="mx-auto mb-2 size-6" />No job photos uploaded.
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Optional note</label>
              <textarea
                rows={3}
                value={notes[selectedJob.id] ?? ''}
                disabled={saving}
                onChange={(event) => handleNoteChange(selectedJob.id, event.target.value)}
                placeholder={selectedJob.notePlaceholder}
                className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm text-slate-700 placeholder:text-slate-400 transition-all resize-none min-h-[72px] disabled:opacity-60"
              />
            </div>

            <div className="mt-6">
              <span className="block text-sm font-bold text-slate-900 mb-3">Set status</span>
              <div className="space-y-2.5">
                {renderDecision('APPROVED', 'Client approved · In Progress', 'amber')}
                {renderDecision('COMPLETED', 'Completed', 'green')}
                {renderDecision('DECLINED', 'Declined · back to original scope', 'rose')}
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAndLeave()}
              className="w-full mt-6 py-3.5 px-6 rounded-full bg-[#0ea5e9] hover:bg-[#0284c7] text-white font-semibold text-sm shadow-sm shadow-sky-500/20 active:translate-y-0.5 transition-all text-center flex items-center justify-center cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving decision...' : 'Save & leave queue'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
