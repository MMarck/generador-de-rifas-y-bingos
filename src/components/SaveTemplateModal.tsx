import React, { useState, useEffect } from 'react';
import { AuthUser, ProjectType, SheetSettings } from '../types';
import { X, BookmarkPlus, Ticket, Grid, Loader2, LogIn } from 'lucide-react';

interface SaveTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectType: ProjectType;
  defaultTitle: string;
  sheetSettings: SheetSettings;
  currentUser: AuthUser | null;
  onOpenAuthModal: () => void;
  onSaveTemplate: (name: string, description: string) => Promise<void>;
}

export const SaveTemplateModal: React.FC<SaveTemplateModalProps> = ({
  isOpen,
  onClose,
  projectType,
  defaultTitle,
  sheetSettings,
  currentUser,
  onOpenAuthModal,
  onSaveTemplate,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(defaultTitle ? `${defaultTitle.slice(0, 60)}` : '');
      setDescription('');
      setError(null);
    }
  }, [isOpen, defaultTitle]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Ingresa un nombre de al menos 2 caracteres.');
      return;
    }

    try {
      setIsSaving(true);
      await onSaveTemplate(name.trim(), description.trim());
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo guardar la plantilla.';
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center">
              <BookmarkPlus className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Guardar como Plantilla</h2>
              <p className="text-[11px] text-slate-400">
                Reutiliza este diseño desde el submenú de Plantillas Guardadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Current Design Pill Summary */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <div className="flex items-center gap-2 font-semibold text-indigo-300">
              {projectType === 'raffle' ? (
                <Ticket className="w-3.5 h-3.5" />
              ) : (
                <Grid className="w-3.5 h-3.5" />
              )}
              <span>{projectType === 'raffle' ? 'Boletos de Rifa' : 'Cartones de Bingo'}</span>
            </div>
            <span className="text-slate-400 text-[11px]">
              {sheetSettings.paperSize} • {sheetSettings.piecesPerSheet}/hoja
            </span>
          </div>

          {!currentUser && (
            <div className="rounded-xl bg-amber-950/40 border border-amber-500/30 p-3 text-[11px] text-amber-200 flex items-center justify-between gap-3">
              <span>
                Se guardará en este navegador. Inicia sesión para guardarla en tu cuenta.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuthModal();
                }}
                className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold transition cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                <span>Entrar</span>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nombre de la plantilla
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Rifa Día de la Madre 6/hoja"
              maxLength={100}
              required
              className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Descripción (opcional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notas sobre formato, colores o evento..."
              maxLength={250}
              rows={2}
              className="w-full rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none px-3 py-2 text-xs text-white placeholder:text-slate-500 resize-none"
            />
          </div>

          <div className="pt-1 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition cursor-pointer disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? 'Guardando...' : 'Guardar Plantilla'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
