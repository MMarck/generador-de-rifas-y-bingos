import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  AuthUser,
  ProjectType,
  RaffleConfig,
  BingoConfig,
  SavedTemplate,
  SheetSettings,
} from './types';
import { PRESET_TEMPLATES, PresetTemplate } from './utils/presets';
import { generateRaffleTickets } from './utils/raffleGenerator';
import { generateBingoCards } from './utils/bingoGenerator';
import { generatePdfDocument } from './utils/pdfExport';
import { Navbar } from './components/Navbar';
import { SheetPreview } from './components/SheetPreview';
import { RaffleEditor } from './components/RaffleEditor';
import { BingoEditor } from './components/BingoEditor';
import { ImpositionControls } from './components/ImpositionControls';
import { SingleItemModal } from './components/SingleItemModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthModal } from './components/AuthModal';
import { SaveTemplateModal } from './components/SaveTemplateModal';
import {
  Sliders,
  LayoutGrid,
  CheckCircle,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

const STORAGE_KEY = 'rifaprint_bingo_studio_state_v1';
const GUEST_TEMPLATES_KEY = 'rifaprint_saved_templates_v1';

export default function App() {
  const [projectType, setProjectType] = useState<ProjectType>('raffle');

  const [raffleConfig, setRaffleConfig] = useState<RaffleConfig>(
    () => PRESET_TEMPLATES[0].raffleConfig!
  );

  const [bingoConfig, setBingoConfig] = useState<BingoConfig>(
    () => PRESET_TEMPLATES[3].bingoConfig!
  );

  const [sheetSettings, setSheetSettings] = useState<SheetSettings>(
    () => PRESET_TEMPLATES[0].sheetSettings
  );

  const [currentPage, setCurrentPage] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'content' | 'imposition'>('content');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState<boolean>(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(
    null
  );

  const showToast = useCallback(
    (message: string, type: 'success' | 'info' | 'error' = 'success') => {
      setToast({ message, type });
      setTimeout(() => {
        setToast(null);
      }, 3500);
    },
    []
  );

  // Load saved draft state from LocalStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.projectType) setProjectType(parsed.projectType);
        if (parsed.raffleConfig) setRaffleConfig(parsed.raffleConfig);
        if (parsed.bingoConfig) setBingoConfig(parsed.bingoConfig);
        if (parsed.sheetSettings) setSheetSettings(parsed.sheetSettings);
      }
    } catch {
      // ignore
    }
  }, []);

  // Load saved templates from API when authenticated, or guest LocalStorage when logged out
  useEffect(() => {
    let cancelled = false;

    const loadTemplates = async () => {
      if (authToken) {
        try {
          setIsLoadingTemplates(true);
          const response = await fetch('/api/templates', {
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          });
          if (response.status === 401) {
            if (!cancelled) {
              setAuthToken(null);
              setCurrentUser(null);
            }
            return;
          }
          if (!response.ok) {
            throw new Error('No se pudieron cargar las plantillas');
          }
          const data = (await response.json()) as { templates?: SavedTemplate[] };
          if (!cancelled) {
            setSavedTemplates(Array.isArray(data.templates) ? data.templates : []);
          }
        } catch {
          if (!cancelled) {
            showToast('No se pudieron sincronizar las plantillas guardadas', 'error');
          }
        } finally {
          if (!cancelled) {
            setIsLoadingTemplates(false);
          }
        }
      } else {
        try {
          const raw = localStorage.getItem(GUEST_TEMPLATES_KEY);
          const parsed = raw ? (JSON.parse(raw) as SavedTemplate[]) : [];
          if (!cancelled) {
            setSavedTemplates(Array.isArray(parsed) ? parsed : []);
          }
        } catch {
          if (!cancelled) {
            setSavedTemplates([]);
          }
        }
      }
    };

    void loadTemplates();
    return () => {
      cancelled = true;
    };
  }, [authToken, showToast]);

  // Save draft state to LocalStorage as well as saving named template
  const persistCurrentDraft = () => {
    try {
      const data = {
        projectType,
        raffleConfig,
        bingoConfig,
        sheetSettings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  };

  const handleSaveNamedTemplate = async (name: string, description: string) => {
    persistCurrentDraft();

    if (authToken) {
      const response = await fetch('/api/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name,
          description,
          category: projectType,
          raffleConfig: projectType === 'raffle' ? raffleConfig : undefined,
          bingoConfig: projectType === 'bingo' ? bingoConfig : undefined,
          sheetSettings,
        }),
      });

      if (response.status === 401) {
        setAuthToken(null);
        setCurrentUser(null);
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      const data = (await response.json()) as { template?: SavedTemplate; error?: string };
      if (!response.ok || !data.template) {
        throw new Error(data.error || 'No se pudo guardar la plantilla.');
      }

      setSavedTemplates((prev) => [data.template!, ...prev]);
      showToast(`Plantilla "${data.template.name}" guardada en tu cuenta`);
    } else {
      const now = new Date().toISOString();
      const newTemplate: SavedTemplate = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `tpl_${Date.now()}`,
        name,
        description,
        category: projectType,
        raffleConfig: projectType === 'raffle' ? { ...raffleConfig } : undefined,
        bingoConfig: projectType === 'bingo' ? { ...bingoConfig } : undefined,
        sheetSettings: { ...sheetSettings },
        createdAt: now,
        updatedAt: now,
      };
      const updated = [newTemplate, ...savedTemplates];
      setSavedTemplates(updated);
      try {
        localStorage.setItem(GUEST_TEMPLATES_KEY, JSON.stringify(updated));
      } catch {
        // ignore quota errors
      }
      showToast(`Plantilla "${name}" guardada en este navegador`);
    }
  };

  const handleApplySavedTemplate = (tpl: SavedTemplate) => {
    setProjectType(tpl.category);
    if (tpl.category === 'raffle' && tpl.raffleConfig) {
      setRaffleConfig({ ...tpl.raffleConfig });
    } else if (tpl.category === 'bingo' && tpl.bingoConfig) {
      setBingoConfig({ ...tpl.bingoConfig });
    }
    if (tpl.sheetSettings) {
      setSheetSettings({ ...tpl.sheetSettings });
    }
    setCurrentPage(0);
    showToast(`Plantilla "${tpl.name}" cargada correctamente`);
  };

  const handleDeleteSavedTemplate = async (id: string) => {
    if (authToken) {
      try {
        const response = await fetch(`/api/templates/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        if (response.status === 401) {
          setAuthToken(null);
          setCurrentUser(null);
          showToast('Tu sesión expiró. Inicia sesión nuevamente.', 'error');
          return;
        }
        if (!response.ok) {
          showToast('No se pudo eliminar la plantilla', 'error');
          return;
        }
        setSavedTemplates((prev) => prev.filter((item) => item.id !== id));
        showToast('Plantilla eliminada');
      } catch {
        showToast('Error al eliminar la plantilla', 'error');
      }
    } else {
      const next = savedTemplates.filter((item) => item.id !== id);
      setSavedTemplates(next);
      try {
        localStorage.setItem(GUEST_TEMPLATES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast('Plantilla eliminada');
    }
  };

  const handleAuthSuccess = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    showToast(`¡Bienvenido, ${user.name}!`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    showToast('Sesión cerrada', 'info');
  };

  // Generate items with memoization
  const tickets = useMemo(() => {
    return generateRaffleTickets(raffleConfig);
  }, [raffleConfig]);

  const bingoCards = useMemo(() => {
    return generateBingoCards(bingoConfig);
  }, [bingoConfig]);

  // Adjust current page if out of bounds
  const totalItems = projectType === 'raffle' ? tickets.length : bingoCards.length;
  const itemsPerPage = sheetSettings.piecesPerSheet;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(Math.max(0, totalPages - 1));
    }
  }, [totalPages, currentPage]);

  // Switch project type
  const handleProjectTypeChange = (type: ProjectType) => {
    setProjectType(type);
    setCurrentPage(0);
    // Adjust default pieces per sheet for optimal presentation if switching
    if (type === 'bingo' && sheetSettings.piecesPerSheet > 6) {
      setSheetSettings((prev) => ({ ...prev, piecesPerSheet: 4 }));
    }
  };

  // Apply a preset template
  const handleApplyPreset = (preset: PresetTemplate) => {
    setProjectType(preset.category);
    if (preset.category === 'raffle' && preset.raffleConfig) {
      setRaffleConfig(preset.raffleConfig);
    } else if (preset.category === 'bingo' && preset.bingoConfig) {
      setBingoConfig(preset.bingoConfig);
    }
    setSheetSettings(preset.sheetSettings);
    setCurrentPage(0);
    showToast(`Plantilla "${preset.name}" cargada correctamente`);
  };

  // Direct PDF Download (Client-Side Vector 300 DPI)
  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      showToast('Procesando pliegos y generando PDF vectorial...', 'info');

      // Slight timeout to allow UI update
      await new Promise((resolve) => setTimeout(resolve, 50));

      const doc = await generatePdfDocument(
        projectType,
        raffleConfig,
        bingoConfig,
        sheetSettings,
        tickets,
        bingoCards
      );

      const fileName =
        projectType === 'raffle'
          ? `Boletos_Rifa_${raffleConfig.startNumber}_al_${raffleConfig.startNumber + tickets.length - 1}.pdf`
          : `Cartones_Bingo_${bingoConfig.serialPrefix}_${bingoCards.length}_piezas.pdf`;

      doc.save(fileName);
      showToast('¡Archivo PDF descargado exitosamente!', 'success');
    } catch (err) {
      console.error(err);
      showToast('Ocurrió un error al generar el PDF', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Direct Browser Print
  const handlePrintDirect = async () => {
    try {
      setIsGeneratingPdf(true);
      showToast('Preparando documento para impresión...', 'info');

      const doc = await generatePdfDocument(
        projectType,
        raffleConfig,
        bingoConfig,
        sheetSettings,
        tickets,
        bingoCards
      );

      const blob = doc.output('blob');
      const blobUrl = URL.createObjectURL(blob);

      // Create hidden iframe to trigger print dialog directly
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.top = '-10000px';
      iframe.style.left = '-10000px';
      iframe.src = blobUrl;
      document.body.appendChild(iframe);

      iframe.onload = () => {
        setTimeout(() => {
          iframe.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
            URL.revokeObjectURL(blobUrl);
          }, 1000);
        }, 300);
      };
      showToast('Diálogo de impresión activado', 'success');
    } catch (err) {
      console.error(err);
      showToast('Error al enviar a impresión', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Toast Notification Banner */}
      {toast && (
        <div className="fixed top-16 right-4 z-50 flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-700 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl animate-in slide-in-from-top-4">
          {toast.type === 'success' && <CheckCircle className="w-4 h-4 text-emerald-400" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400" />}
          {toast.type === 'info' && <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Offline PWA Indicator */}
      <OfflineIndicator />

      {/* Navigation Header */}
      <Navbar
        projectType={projectType}
        onProjectTypeChange={handleProjectTypeChange}
        onApplyPreset={handleApplyPreset}
        savedTemplates={savedTemplates}
        isLoadingTemplates={isLoadingTemplates}
        onApplySavedTemplate={handleApplySavedTemplate}
        onDeleteSavedTemplate={handleDeleteSavedTemplate}
        onOpenSaveTemplateModal={() => {
          persistCurrentDraft();
          setIsSaveTemplateModalOpen(true);
        }}
        onPrintDirect={handlePrintDirect}
        onDownloadPdf={handleDownloadPdf}
        isGeneratingPdf={isGeneratingPdf}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Workspace (Split Screen: Controls on Left, Live Sheet Preview on Right) */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Side: Editor & Imposition Controls Panel */}
        <section className="w-full lg:w-[480px] xl:w-[520px] lg:flex-shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950 flex flex-col h-auto lg:h-[calc(100vh-61px)]">
          {/* Subtabs: Contenido vs. Imposición N-Up */}
          <div className="flex items-center px-4 pt-3 pb-2 border-b border-slate-800/80 bg-slate-950/80 gap-2">
            <button
              onClick={() => setActiveTab('content')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'content'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>
                {projectType === 'raffle' ? 'Diseño del Boleto' : 'Parámetros del Bingo'}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('imposition')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'imposition'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Imposición N-Up ({sheetSettings.piecesPerSheet}/hoja)</span>
            </button>
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeTab === 'content' ? (
              projectType === 'raffle' ? (
                <RaffleEditor
                  config={raffleConfig}
                  onChange={setRaffleConfig}
                  sheetSettings={sheetSettings}
                  onSheetSettingsChange={setSheetSettings}
                />
              ) : (
                <BingoEditor
                  config={bingoConfig}
                  onChange={setBingoConfig}
                  sheetSettings={sheetSettings}
                  onSheetSettingsChange={setSheetSettings}
                />
              )
            ) : (
              <ImpositionControls
                settings={sheetSettings}
                onChange={setSheetSettings}
                itemType={projectType}
              />
            )}
          </div>
        </section>

        {/* Right Side: Live Interactive Sheet Preview */}
        <section className="flex-1 flex flex-col p-3 sm:p-5 overflow-hidden bg-slate-950/90 h-[650px] lg:h-[calc(100vh-61px)]">
          <SheetPreview
            projectType={projectType}
            raffleConfig={raffleConfig}
            bingoConfig={bingoConfig}
            sheetSettings={sheetSettings}
            tickets={tickets}
            bingoCards={bingoCards}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onSelectItem={(idx) => setSelectedItemIndex(idx)}
            onUpdateSheetSettings={setSheetSettings}
          />
        </section>
      </main>

      {/* Single Item High-Detail Modal (Ticket / Bingo Card) */}
      {selectedItemIndex !== null && (
        <SingleItemModal
          isOpen={selectedItemIndex !== null}
          onClose={() => setSelectedItemIndex(null)}
          projectType={projectType}
          itemIndex={selectedItemIndex}
          tickets={tickets}
          bingoCards={bingoCards}
          raffleConfig={raffleConfig}
          bingoConfig={bingoConfig}
        />
      )}

      {/* Auth Modal (Login / Register) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Save Named Template Modal */}
      <SaveTemplateModal
        isOpen={isSaveTemplateModalOpen}
        onClose={() => setIsSaveTemplateModalOpen(false)}
        projectType={projectType}
        defaultTitle={projectType === 'raffle' ? raffleConfig.title : bingoConfig.title}
        sheetSettings={sheetSettings}
        currentUser={currentUser}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onSaveTemplate={handleSaveNamedTemplate}
      />
    </div>
  );
}
