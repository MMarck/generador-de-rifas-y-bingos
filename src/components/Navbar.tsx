import React, { useState } from 'react';
import { AuthUser, ProjectType, SavedTemplate } from '../types';
import { PRESET_TEMPLATES, PresetTemplate } from '../utils/presets';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Ticket,
  Grid,
  Printer,
  Download,
  BookOpen,
  Save,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  FolderHeart,
  Trash2,
  BookmarkPlus,
  LogIn,
  LogOut,
  User as UserIcon,
  Loader2,
} from 'lucide-react';

interface NavbarProps {
  projectType: ProjectType;
  onProjectTypeChange: (type: ProjectType) => void;
  onApplyPreset: (preset: PresetTemplate) => void;
  savedTemplates: SavedTemplate[];
  isLoadingTemplates: boolean;
  onApplySavedTemplate: (template: SavedTemplate) => void;
  onDeleteSavedTemplate: (id: string) => void;
  onOpenSaveTemplateModal: () => void;
  onPrintDirect: () => void;
  onDownloadPdf: () => void;
  isGeneratingPdf: boolean;
  currentUser: AuthUser | null;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  projectType,
  onProjectTypeChange,
  onApplyPreset,
  savedTemplates,
  isLoadingTemplates,
  onApplySavedTemplate,
  onDeleteSavedTemplate,
  onOpenSaveTemplateModal,
  onPrintDirect,
  onDownloadPdf,
  isGeneratingPdf,
  currentUser,
  onOpenAuthModal,
  onLogout,
}) => {
  const [showPresetsMenu, setShowPresetsMenu] = useState(false);
  const [templatesSubmenu, setTemplatesSubmenu] = useState<'main' | 'saved'>('main');
  const [showUserMenu, setShowUserMenu] = useState(false);

  const openTemplatesMenu = (initialView: 'main' | 'saved' = 'main') => {
    setTemplatesSubmenu(initialView);
    setShowPresetsMenu(true);
    setShowUserMenu(false);
  };

  const closeTemplatesMenu = () => {
    setShowPresetsMenu(false);
    setTemplatesSubmenu('main');
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Project Switcher */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-indigo-600 to-sky-400 p-0.5 shadow-md shadow-indigo-600/30 flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Ticket className="w-5 h-5 text-indigo-400" />
              </div>
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black tracking-tight text-white flex items-center gap-2">
                <span>RifaPrint & Bingo Studio</span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  PWA V1
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 hidden md:block">
                Maquetación, Imposición N-Up y Exportación Vectorial
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => onProjectTypeChange('raffle')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                projectType === 'raffle'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Boletos de Rifa</span>
            </button>
            <button
              onClick={() => onProjectTypeChange('bingo')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                projectType === 'bingo'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Cartones de Bingo</span>
            </button>
          </div>
        </div>

        {/* Action Controls, Templates Submenu & Auth */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          {/* Templates & Saved Templates Submenu Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                showPresetsMenu ? closeTemplatesMenu() : openTemplatesMenu('main')
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 text-xs font-medium hover:bg-slate-700 transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Plantillas</span>
              {savedTemplates.length > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {savedTemplates.length}
                </span>
              )}
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showPresetsMenu && (
              <>
                <div className="fixed inset-0 z-30" onClick={closeTemplatesMenu} />
                <div className="absolute right-0 mt-2 w-80 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-2 z-40 text-xs text-slate-200 overflow-hidden">
                  {templatesSubmenu === 'main' ? (
                    <>
                      {/* Submenu entry: Plantillas Guardadas */}
                      <div className="px-2 pb-2 border-b border-slate-800">
                        <button
                          type="button"
                          onClick={() => setTemplatesSubmenu('saved')}
                          className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-left transition cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5">
                            <FolderHeart className="w-4 h-4 text-indigo-400" />
                            <div>
                              <div className="font-bold text-white flex items-center gap-2">
                                <span>Plantillas Guardadas</span>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-200">
                                  {savedTemplates.length}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Ver, cargar o eliminar tus diseños guardados
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-indigo-300 group-hover:translate-x-0.5 transition-transform" />
                        </button>
                      </div>

                      <div className="px-3 py-1.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
                        Plantillas Predefinidas
                      </div>
                      <div className="max-h-80 overflow-y-auto">
                        {PRESET_TEMPLATES.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              onApplyPreset(preset);
                              closeTemplatesMenu();
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex flex-col gap-0.5 border-b border-slate-800/40 last:border-0 cursor-pointer"
                          >
                            <div className="font-semibold text-white flex items-center justify-between">
                              <span>{preset.name}</span>
                              <span className="text-[9px] uppercase px-1 rounded bg-slate-800 text-indigo-300">
                                {preset.category === 'raffle' ? 'Rifa' : 'Bingo'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {preset.description}
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    /* Submenu View: Plantillas Guardadas */
                    <div>
                      <div className="px-2 pb-2 border-b border-slate-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setTemplatesSubmenu('main')}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white font-semibold transition cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span>Volver</span>
                        </button>
                        <span className="font-bold text-white text-[11px] uppercase tracking-wide">
                          Plantillas Guardadas
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            closeTemplatesMenu();
                            onOpenSaveTemplateModal();
                          }}
                          title="Guardar diseño actual"
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-semibold text-[11px] transition cursor-pointer"
                        >
                          <BookmarkPlus className="w-3 h-3" />
                          <span>Nueva</span>
                        </button>
                      </div>

                      <div className="max-h-80 overflow-y-auto">
                        {isLoadingTemplates ? (
                          <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400">
                            <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                            <span className="text-[11px]">Cargando plantillas...</span>
                          </div>
                        ) : savedTemplates.length === 0 ? (
                          <div className="px-4 py-6 text-center space-y-3">
                            <FolderHeart className="w-8 h-8 text-slate-600 mx-auto" />
                            <div className="space-y-1">
                              <p className="font-semibold text-slate-300">
                                Aún no tienes plantillas guardadas
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Guarda tu configuración actual de boletos o bingo para reutilizarla luego.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                closeTemplatesMenu();
                                onOpenSaveTemplateModal();
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition cursor-pointer"
                            >
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              <span>Guardar diseño actual</span>
                            </button>
                          </div>
                        ) : (
                          savedTemplates.map((tpl) => (
                            <div
                              key={tpl.id}
                              className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-800/80 transition border-b border-slate-800/50 last:border-0"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onApplySavedTemplate(tpl);
                                  closeTemplatesMenu();
                                }}
                                className="flex-1 text-left min-w-0 cursor-pointer"
                              >
                                <div className="font-semibold text-white flex items-center gap-2">
                                  <span className="truncate">{tpl.name}</span>
                                  <span className="shrink-0 text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700">
                                    {tpl.category === 'raffle' ? 'Rifa' : 'Bingo'}
                                  </span>
                                </div>
                                {tpl.description ? (
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {tpl.description}
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-500 mt-0.5">
                                    {tpl.sheetSettings.paperSize} •{' '}
                                    {tpl.sheetSettings.piecesPerSheet}/hoja
                                  </div>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSavedTemplate(tpl.id)}
                                title="Eliminar plantilla"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 transition cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Save current design as template */}
          <button
            type="button"
            onClick={onOpenSaveTemplateModal}
            title="Guardar diseño actual como plantilla"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800/80 text-slate-300 text-xs font-medium hover:text-white transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Guardar</span>
          </button>

          {/* Direct Print Button */}
          <button
            type="button"
            onClick={onPrintDirect}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800 text-slate-200 text-xs font-semibold hover:bg-slate-700 transition cursor-pointer disabled:opacity-50"
            title="Enviar pliego al diálogo de impresión nativo del sistema"
          >
            <Printer className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-700/20 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{isGeneratingPdf ? 'Generando PDF...' : 'Descargar PDF'}</span>
          </button>

          {/* User Auth / Account Menu */}
          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowPresetsMenu(false);
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/50 hover:bg-indigo-900/50 text-indigo-100 text-xs font-semibold transition cursor-pointer"
              >
                <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold uppercase">
                  {currentUser.name.charAt(0)}
                </div>
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {currentUser.name}
                </span>
                <ChevronDown className="w-3 h-3 text-indigo-300" />
              </button>

              {showUserMenu && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowUserMenu(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-2 z-40 text-xs text-slate-200">
                    <div className="px-3 py-2 border-b border-slate-800">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <UserIcon className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="truncate">{currentUser.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {currentUser.email}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openTemplatesMenu('saved')}
                      className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <FolderHeart className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Mis Plantillas Guardadas</span>
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300">
                        {savedTemplates.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        onOpenSaveTemplateModal();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center gap-2 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Guardar Diseño Actual</span>
                    </button>

                    <div className="my-1 border-t border-slate-800" />

                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-rose-950/40 text-rose-300 transition flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 text-xs font-semibold transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-indigo-300" />
              <span>Iniciar Sesión</span>
            </button>
          )}

          {/* PWA Install Button */}
          <PWAInstallButton />
        </div>
      </div>
    </header>
  );
};
