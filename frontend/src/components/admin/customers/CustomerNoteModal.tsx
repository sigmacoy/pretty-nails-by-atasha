'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { FileText, Mail, Phone, Trash2, Edit2, X, Plus, Check } from 'lucide-react';
import { CustomerListDto, CustomerNoteDto, CustomerNoteRequest } from '@/types';
import { adminApi } from '@/lib/api';
import { formatDateShort, getInitials, formatRelativeTime } from '@/lib/utils';
import { toast } from 'sonner';

export interface CustomerNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerListDto | null;
  initialNickname?: string;
  onSaveSuccess?: (customer: CustomerListDto, nickname?: string) => void;
}

interface EditingNote {
  id: string;
  content: string;
}

export function CustomerNoteModal({
  isOpen,
  onClose,
  customer,
  initialNickname = '',
  onSaveSuccess,
}: CustomerNoteModalProps) {
  const [note, setNote] = useState('');
  const [nickname, setNickname] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notes, setNotes] = useState<CustomerNoteDto[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [editingNote, setEditingNote] = useState<EditingNote | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const fetchNotesRef = useRef<() => Promise<void>>();

  // Fetch notes when customer changes
  const fetchNotes = useCallback(async () => {
    if (!customer) return;
    setIsLoadingNotes(true);
    try {
      const response = await adminApi.getCustomerNotes(customer.id);
      setNotes(response.data || []);
    } catch (error) {
      console.error('Failed to fetch customer notes:', error);
    } finally {
      setIsLoadingNotes(false);
    }
  }, [customer]);

  fetchNotesRef.current = fetchNotes;

  // Reset state when modal closes or customer changes
  useEffect(() => {
    if (!isOpen) {
      setNotes([]);
      setNote('');
      setNickname('');
      setEditingNote(null);
      setDeletingNoteId(null);
      setIsLoadingNotes(false);
    }
  }, [isOpen]);

  // Fetch notes when modal opens
  useEffect(() => {
    if (isOpen) {
      setNote('');
      setNickname(initialNickname);
      setEditingNote(null);
      fetchNotes();
    }
  }, [isOpen, initialNickname, fetchNotes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer || !note.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await adminApi.addCustomerNote(customer.id, { content: note.trim() });
      toast.success('Client consultation note recorded in studio records.');
      onSaveSuccess?.(customer, nickname.trim() || undefined);
      setNote('');
      setNickname('');
      fetchNotesRef.current?.();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || 'Unable to record client consultation note.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateNote = async (noteId: string, content: string) => {
    if (!customer || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await adminApi.updateCustomerNote(noteId, { content: content.trim() });
      toast.success('Note updated successfully.');
      setEditingNote(null);
      fetchNotesRef.current?.();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || 'Unable to update note.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!customer || isSubmitting) return;
    if (!confirm('Are you sure you want to delete this note?')) return;

    setDeletingNoteId(noteId);
    try {
      await adminApi.deleteCustomerNote(noteId);
      toast.success('Note deleted successfully.');
      fetchNotesRef.current?.();
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || 'Unable to delete note.');
    } finally {
      setDeletingNoteId(null);
    }
  };

  const startEditing = (noteItem: CustomerNoteDto) => {
    setEditingNote({ id: noteItem.id, content: noteItem.content });
  };

  const cancelEditing = () => {
    setEditingNote(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={customer ? `Owner notes — ${customer.name}` : 'Owner notes'}
      description="Private notes visible to salon administrators only."
      size="lg"
    >
      <div className="space-y-4">
        {customer && (
          <div className="rounded-lg border border-stone-200/70 dark:border-stone-800/70 bg-stone-50/60 dark:bg-stone-900/40 p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium text-xs select-none shrink-0">
                {getInitials(customer.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                  {customer.name}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                    <Mail className="h-3 w-3 text-stone-400 shrink-0" strokeWidth={1.5} />
                    {customer.email}
                  </span>
                  {customer.phone && (
                    <>
                      <span className="text-stone-300 dark:text-stone-700">•</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="h-3 w-3 text-stone-400 shrink-0" strokeWidth={1.5} />
                        {customer.phone}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-stone-200/60 dark:border-stone-800/60 text-xs">
              <div>
                <span className="block text-[11px] text-stone-500 dark:text-stone-400">Visit count</span>
                <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                  {customer.bookingCount ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500 dark:text-stone-400">Stamp balance</span>
                <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                  {customer.loyaltyStamps ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-stone-500 dark:text-stone-400">Member since</span>
                <span className="font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                  {customer.createdAt ? formatDateShort(customer.createdAt) : '—'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Existing Notes List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
              Existing Notes
            </h3>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {notes.length} note{notes.length !== 1 ? 's' : ''}
            </span>
          </div>

          {isLoadingNotes ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse bg-stone-100 dark:bg-stone-800 rounded-lg border border-stone-200/60 dark:border-stone-800/60" />
              ))}
            </div>
          ) : notes.length === 0 ? (
            <div className="text-center py-6 text-stone-500 dark:text-stone-400 text-xs">
              No consultation notes recorded yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {notes.map((noteItem) => (
                <div
                  key={noteItem.id}
                  className="relative rounded-lg border border-stone-200/70 dark:border-stone-800/70 bg-white dark:bg-stone-950 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      {editingNote?.id === noteItem.id ? (
                        <Textarea
                          value={editingNote.content}
                          onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                          rows={3}
                          className="text-xs resize-none border-rose-200/80 dark:border-rose-950/60 bg-rose-50/50 dark:bg-rose-950/20 focus:ring-rose-800/30 focus:border-rose-800/40"
                          autoFocus
                        />
                      ) : (
                        <p className="text-xs text-stone-800 dark:text-stone-200 whitespace-pre-wrap">{noteItem.content}</p>
                      )}
                      <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-stone-400 dark:text-stone-500">
                        <span>{noteItem.nickname ? `Nickname: ${noteItem.nickname}` : ''}</span>
                        {noteItem.nickname && <span>•</span>}
                        <span>{formatRelativeTime(noteItem.createdAt)}</span>
                        {noteItem.updatedAt && noteItem.updatedAt !== noteItem.createdAt && (
                          <>
                            <span>•</span>
                            <span>Edited {formatRelativeTime(noteItem.updatedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {editingNote?.id === noteItem.id ? (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleUpdateNote(noteItem.id, editingNote.content)}
                            disabled={isSubmitting || !editingNote.content.trim()}
                            className="h-7 w-7 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
                            title="Save changes"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={cancelEditing}
                            disabled={isSubmitting}
                            className="h-7 w-7 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                            title="Cancel editing"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2} />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => startEditing(noteItem)}
                            disabled={isSubmitting}
                            className="h-7 w-7 text-stone-400 hover:text-primary hover:bg-primary/10 dark:hover:bg-primary/20"
                            title="Edit note"
                          >
                            <Edit2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteNote(noteItem.id)}
                            disabled={isSubmitting || deletingNoteId === noteItem.id}
                            className="h-7 w-7 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                            title="Delete note"
                          >
                            {deletingNoteId === noteItem.id ? (
                              <span className="animate-spin h-3.5 w-3.5 border-2 border-rose-500 border-t-transparent rounded-full" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add New Note Form */}
        <div className="border-t border-stone-200/60 dark:border-stone-800/60 pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
              Add New Note
            </h3>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="customer-nickname" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                Customer nickname
              </label>
              <Input
                id="customer-nickname"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. VIP Ana or Saturday regular"
                className="h-9 text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="owner-notes" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                Owner notes
              </label>
              <Textarea
                id="owner-notes"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Enter private notes, nail length preferences, gel formulas, or client reminders..."
                rows={3}
                className="resize-none text-xs sm:text-sm"
                required
              />
              <p className="text-[11px] text-stone-500 dark:text-stone-400 font-normal">
                Private notes are stored securely and visible only to studio administrators.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-medium"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmitting || !note.trim()}
                isLoading={isSubmitting}
                className="h-9 px-4 text-xs font-medium gap-1.5"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                Save note
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  );
}
