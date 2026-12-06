import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LegalLanguage,
  LegalPolicyDocument,
  LegalPolicyKey,
  LegalSection,
  LegalSubsection,
} from '../data/legalPoliciesData';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Trash2,
} from 'lucide-react';

const LEGAL_POLICY_SQL = `-- Run inside Supabase Dashboard -> SQL Editor -> Run
CREATE TABLE IF NOT EXISTS public.legal_policies (
  id TEXT PRIMARY KEY CHECK (id IN ('terms', 'privacy', 'refund', 'publisher_terms', 'publisher_privacy')),
  path TEXT NOT NULL,
  en_doc JSONB NOT NULL,
  si_doc JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.set_legal_policies_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_legal_policies_updated_at ON public.legal_policies;
CREATE TRIGGER trg_legal_policies_updated_at
  BEFORE UPDATE ON public.legal_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.set_legal_policies_updated_at();

ALTER TABLE public.legal_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on legal_policies" ON public.legal_policies;
CREATE POLICY "Allow public read on legal_policies"
  ON public.legal_policies
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow write on legal_policies" ON public.legal_policies;
CREATE POLICY "Allow write on legal_policies"
  ON public.legal_policies
  FOR ALL
  USING (true)
  WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'legal_policies'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.legal_policies;
  END IF;
END $$;`;

const POLICY_TABS: { key: LegalPolicyKey; label: string; path: string; isPublisher?: boolean }[] = [
  { key: 'terms', label: 'Terms & Conditions', path: '/terms' },
  { key: 'privacy', label: 'Privacy Policy', path: '/privacy' },
  { key: 'refund', label: 'Refund Policy', path: '/refund' },
  { key: 'publisher_terms', label: 'Publisher Terms', path: '/publisher/terms', isPublisher: true },
  { key: 'publisher_privacy', label: 'Publisher Privacy', path: '/publisher/privacy', isPublisher: true },
];

const cloneDoc = (doc: LegalPolicyDocument): LegalPolicyDocument =>
  JSON.parse(JSON.stringify(doc)) as LegalPolicyDocument;

interface AdminLegalPoliciesEditorProps {
  initialKey?: LegalPolicyKey;
  mode?: 'all' | 'publisher';
}

export const AdminLegalPoliciesEditor: React.FC<AdminLegalPoliciesEditorProps> = ({
  initialKey,
  mode = 'all',
}) => {
  const { legalPolicies, updateLegalPolicy, resetLegalPolicy, setActiveView, setNotification } =
    useApp();

  const visibleTabs =
    mode === 'publisher' ? POLICY_TABS.filter((t) => t.isPublisher) : POLICY_TABS;
  const defaultKey: LegalPolicyKey =
    initialKey || (mode === 'publisher' ? 'publisher_terms' : 'terms');

  const [selectedKey, setSelectedKey] = useState<LegalPolicyKey>(defaultKey);
  const [selectedLang, setSelectedLang] = useState<LegalLanguage>('en');
  const [draftPair, setDraftPair] = useState<{ en: LegalPolicyDocument; si: LegalPolicyDocument }>(
    () => ({
      en: cloneDoc(legalPolicies[defaultKey].en),
      si: cloneDoc(legalPolicies[defaultKey].si),
    })
  );
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showSqlBox, setShowSqlBox] = useState(false);

  // Sync draft when switching policy tab or receiving live DB updates (if not currently dirty)
  useEffect(() => {
    const source = legalPolicies[selectedKey];
    setDraftPair({
      en: cloneDoc(source.en),
      si: cloneDoc(source.si),
    });
    setIsDirty(false);
    setConfirmReset(false);
  }, [selectedKey]);

  useEffect(() => {
    if (!isDirty) {
      const source = legalPolicies[selectedKey];
      setDraftPair({
        en: cloneDoc(source.en),
        si: cloneDoc(source.si),
      });
    }
  }, [legalPolicies, selectedKey, isDirty]);

  const currentDoc = draftPair[selectedLang];

  const updateCurrentDoc = (updater: (doc: LegalPolicyDocument) => LegalPolicyDocument) => {
    setDraftPair((prev) => ({
      ...prev,
      [selectedLang]: updater(cloneDoc(prev[selectedLang])),
    }));
    setIsDirty(true);
  };

  const updateSection = (
    sectionIdx: number,
    updater: (sec: LegalSection) => LegalSection
  ) => {
    updateCurrentDoc((doc) => {
      const nextSections = [...doc.sections];
      nextSections[sectionIdx] = updater({ ...nextSections[sectionIdx] });
      return { ...doc, sections: nextSections };
    });
  };

  const handleAddSection = () => {
    updateCurrentDoc((doc) => ({
      ...doc,
      sections: [
        ...doc.sections,
        {
          id: `${selectedKey}-${selectedLang}-${Date.now()}`,
          heading:
            selectedLang === 'si'
              ? `${doc.sections.length + 1}. නව කොටස`
              : `${doc.sections.length + 1}. New Section`,
          paragraphs: [''],
        },
      ],
    }));
  };

  const handleMoveSection = (idx: number, direction: -1 | 1) => {
    updateCurrentDoc((doc) => {
      const target = idx + direction;
      if (target < 0 || target >= doc.sections.length) return doc;
      const nextSections = [...doc.sections];
      const [moved] = nextSections.splice(idx, 1);
      nextSections.splice(target, 0, moved);
      return { ...doc, sections: nextSections };
    });
  };

  const handleDeleteSection = (idx: number) => {
    updateCurrentDoc((doc) => ({
      ...doc,
      sections: doc.sections.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveLive = async () => {
    setIsSaving(true);
    try {
      const sanitizeDoc = (doc: LegalPolicyDocument): LegalPolicyDocument => ({
        ...doc,
        sections: doc.sections.map((sec) => ({
          ...sec,
          paragraphs: sec.paragraphs?.filter((p) => p.trim().length > 0),
          bullets: sec.bullets?.filter((b) => b.trim().length > 0),
          orderedItems: sec.orderedItems?.filter((o) => o.trim().length > 0),
          highlights: sec.highlights?.filter(
            (h) => h.label.trim().length > 0 || h.value.trim().length > 0
          ),
          subsections: sec.subsections?.map((sub) => ({
            ...sub,
            paragraphs: sub.paragraphs?.filter((p) => p.trim().length > 0),
            bullets: sub.bullets?.filter((b) => b.trim().length > 0),
          })),
        })),
      });

      const ok = await updateLegalPolicy(selectedKey, {
        en: sanitizeDoc(draftPair.en),
        si: sanitizeDoc(draftPair.si),
      });
      if (ok) {
        setIsDirty(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsSaving(true);
    try {
      await resetLegalPolicy(selectedKey);
      setIsDirty(false);
      setConfirmReset(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(LEGAL_POLICY_SQL);
      setNotification('Supabase Legal Policies SQL කේතය පිටපත් කරන ලදී!');
    } catch {
      setShowSqlBox(true);
    }
  };

  const lastUpdatedText = legalPolicies[selectedKey]?.updatedAt
    ? new Date(legalPolicies[selectedKey].updatedAt!).toLocaleString('en-GB')
    : 'Default version';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#092B63] shrink-0" />
              <span>
                {mode === 'publisher'
                  ? 'Publisher & Content Creator Policies Editor'
                  : 'නීතිමය ප්‍රතිපත්ති සංස්කාරකය (Live Legal Policies Editor)'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'publisher'
                ? 'Publisher Terms (/publisher/terms) සහ Publisher Privacy (/publisher/privacy) පිටු English සහ සිංහල භාෂා දෙකෙන්ම සංස්කරණය කර සජීවීව යාවත්කාලීන කරන්න.'
                : 'Terms (/terms), Privacy (/privacy), Refund (/refund) සහ Publisher Legal Pages English සහ සිංහල භාෂා දෙකෙන්ම සංස්කරණය කර සජීවීව යාවත්කාලීන කරන්න.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSqlBox((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#092B63]" />
              <span>{showSqlBox ? 'SQL වසන්න' : 'Supabase SQL බලන්න'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopySql}
              className="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#092B63] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy SQL</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView(selectedKey)}
              className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>පිටුව බලන්න ({POLICY_TABS.find((t) => t.key === selectedKey)?.path})</span>
            </button>
          </div>
        </div>

        {/* Collapsible SQL Preview Box */}
        {showSqlBox && (
          <div className="bg-slate-900 rounded-2xl p-4 space-y-2.5 text-slate-100">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-300">
                Supabase SQL Editor හි Run කළ යුතු SQL කේතය (legal_policies table + Realtime):
              </span>
              <button
                type="button"
                onClick={handleCopySql}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </button>
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed text-emerald-200">
              {LEGAL_POLICY_SQL}
            </pre>
          </div>
        )}

        {/* Policy Selector + Language Switcher + Save Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
          {/* Document Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleTabs.map((tab) => {
              const active = selectedKey === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedKey(tab.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className={`text-[10px] ${active ? 'text-blue-200' : 'text-slate-400'}`}>
                    {tab.path}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Language Toggle */}
          <div className="inline-flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-xl self-start md:self-auto">
            <Globe className="w-3.5 h-3.5 text-slate-500 ml-2 mr-1" />
            <button
              type="button"
              onClick={() => setSelectedLang('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                selectedLang === 'en'
                  ? 'bg-[#092B63] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              English (EN)
            </button>
            <button
              type="button"
              onClick={() => setSelectedLang('si')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                selectedLang === 'si'
                  ? 'bg-[#092B63] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              සිංහල (SI)
            </button>
          </div>
        </div>

        {/* Status Bar + Primary Save/Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
          <div className="text-slate-600 flex flex-wrap items-center gap-2">
            <span>
              අවසන් යාවත්කාලීනය: <strong className="text-slate-900">{lastUpdatedText}</strong>
            </span>
            {isDirty && (
              <span className="text-amber-700 font-extrabold">
                • සුරැකිය යුතු වෙනස්කම් ඇත (Unsaved Changes)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmReset ? (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                <span className="text-red-700 font-bold text-[11px]">මුල් පිටපතට යළි සකසන්නද?</span>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleConfirmReset}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  ඔව්, Reset කරන්න
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  නැත
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>මුල් පිටපතට යළි සකසන්න</span>
              </button>
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveLive}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'සුරකිමින්...' : 'සජීවීව සුරකින්න (Save & Publish Live)'}</span>
            </button>
          </div>
        </div>

        {/* Document Header Fields */}
        <div className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            ලේඛන ශීර්ෂ විස්තර ({selectedLang === 'en' ? 'English' : 'සිංහල'})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">සන්නාම නාමය (Brand Title)</label>
              <input
                type="text"
                value={currentDoc.brandTitle}
                onChange={(e) =>
                  updateCurrentDoc((doc) => ({ ...doc, brandTitle: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#092B63]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">ප්‍රධාන මාතෘකාව (Document Title)</label>
              <input
                type="text"
                value={currentDoc.title}
                onChange={(e) => updateCurrentDoc((doc) => ({ ...doc, title: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#092B63]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Navigation Label</label>
              <input
                type="text"
                value={currentDoc.navLabel}
                onChange={(e) =>
                  updateCurrentDoc((doc) => ({ ...doc, navLabel: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#092B63]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">බලපැවැත්වෙන දිනය (Effective Date)</label>
              <input
                type="text"
                value={currentDoc.effectiveDateLabel}
                onChange={(e) =>
                  updateCurrentDoc((doc) => ({ ...doc, effectiveDateLabel: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#092B63]"
              />
            </div>
          </div>
        </div>

        {/* Sections Editor */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900">
              කොටස් ලැයිස්තුව ({currentDoc.sections.length} Sections)
            </h4>
            <button
              type="button"
              onClick={handleAddSection}
              className="px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>නව කොටසක් එක් කරන්න</span>
            </button>
          </div>

          <div className="space-y-4">
            {currentDoc.sections.map((section, sIdx) => (
              <div
                key={section.id || sIdx}
                className="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-white space-y-4 shadow-2xs"
              >
                {/* Section Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      කොටස #{sIdx + 1} මාතෘකාව (Section Heading)
                    </label>
                    <input
                      type="text"
                      value={section.heading}
                      onChange={(e) =>
                        updateSection(sIdx, (sec) => ({ ...sec, heading: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-[#092B63]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-end pt-2 sm:pt-0">
                    <button
                      type="button"
                      disabled={sIdx === 0}
                      onClick={() => handleMoveSection(sIdx, -1)}
                      title="Move section up"
                      className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === currentDoc.sections.length - 1}
                      onClick={() => handleMoveSection(sIdx, 1)}
                      title="Move section down"
                      className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(sIdx)}
                      title="Delete section"
                      className="p-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Paragraphs */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">ඡේද (Paragraphs)</label>
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(sIdx, (sec) => ({
                          ...sec,
                          paragraphs: [...(sec.paragraphs || []), ''],
                        }))
                      }
                      className="text-[11px] font-bold text-[#092B63] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>ඡේදයක් එක් කරන්න</span>
                    </button>
                  </div>
                  {(section.paragraphs || []).map((para, pIdx) => (
                    <div key={pIdx} className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={para}
                        onChange={(e) =>
                          updateSection(sIdx, (sec) => {
                            const nextParas = [...(sec.paragraphs || [])];
                            nextParas[pIdx] = e.target.value;
                            return { ...sec, paragraphs: nextParas };
                          })
                        }
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed focus:outline-none focus:border-[#092B63]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sIdx, (sec) => ({
                            ...sec,
                            paragraphs: (sec.paragraphs || []).filter((_, i) => i !== pIdx),
                          }))
                        }
                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Remove paragraph"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Bullets + Numbered List */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      බුලට් ලැයිස්තුව (Bullet Points — පේළියකට එක බැගින්)
                    </label>
                    <textarea
                      rows={4}
                      placeholder="සෑම පේළියක්ම නව bullet point එකක් ලෙස දිස්වේ..."
                      value={(section.bullets || []).join('\n')}
                      onChange={(e) =>
                        updateSection(sIdx, (sec) => ({
                          ...sec,
                          bullets: e.target.value.split('\n'),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed focus:outline-none focus:border-[#092B63]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      අංකිත ලැයිස්තුව (Ordered Steps — පේළියකට එක බැගින්)
                    </label>
                    <textarea
                      rows={4}
                      placeholder="පියවර 1, පියවර 2 ලෙස පෙන්වීමට පේළියකට එක බැගින් ලියන්න..."
                      value={(section.orderedItems || []).join('\n')}
                      onChange={(e) =>
                        updateSection(sIdx, (sec) => ({
                          ...sec,
                          orderedItems: e.target.value.split('\n'),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed focus:outline-none focus:border-[#092B63]"
                    />
                  </div>
                </div>

                {/* Highlights (e.g., Platform details / Contact metadata) */}
                {(section.highlights && section.highlights.length > 0) || sIdx === 0 ? (
                  <div className="space-y-2 text-xs pt-1">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700">
                        විශේෂ තොරතුරු කාඩ්පත් (Highlights / Contact Details)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sIdx, (sec) => ({
                            ...sec,
                            highlights: [...(sec.highlights || []), { label: '', value: '' }],
                          }))
                        }
                        className="text-[11px] font-bold text-[#092B63] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>තොරතුරු පේළියක් එක් කරන්න</span>
                      </button>
                    </div>
                    {(section.highlights || []).map((hl, hIdx) => (
                      <div key={hIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          placeholder="Label (e.g. WhatsApp)"
                          value={hl.label}
                          onChange={(e) =>
                            updateSection(sIdx, (sec) => {
                              const nextHl = [...(sec.highlights || [])];
                              nextHl[hIdx] = { ...nextHl[hIdx], label: e.target.value };
                              return { ...sec, highlights: nextHl };
                            })
                          }
                          className="sm:col-span-4 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50"
                        />
                        <input
                          type="text"
                          placeholder="Value (e.g. 0719591100)"
                          value={hl.value}
                          onChange={(e) =>
                            updateSection(sIdx, (sec) => {
                              const nextHl = [...(sec.highlights || [])];
                              nextHl[hIdx] = { ...nextHl[hIdx], value: e.target.value };
                              return { ...sec, highlights: nextHl };
                            })
                          }
                          className="sm:col-span-7 px-3 py-1.5 rounded-lg border border-slate-300"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(sIdx, (sec) => ({
                              ...sec,
                              highlights: (sec.highlights || []).filter((_, i) => i !== hIdx),
                            }))
                          }
                          className="sm:col-span-1 p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Subsections Editor */}
                <div className="space-y-2.5 text-xs pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">
                      උප කොටස් (Subsections — {(section.subsections || []).length})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(sIdx, (sec) => ({
                          ...sec,
                          subsections: [
                            ...(sec.subsections || []),
                            { title: 'New Subsection', paragraphs: [''], bullets: [] },
                          ],
                        }))
                      }
                      className="text-[11px] font-bold text-[#092B63] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>උප කොටසක් එක් කරන්න</span>
                    </button>
                  </div>

                  {(section.subsections || []).map((sub: LegalSubsection, subIdx: number) => (
                    <div
                      key={subIdx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Subsection Title"
                          value={sub.title}
                          onChange={(e) =>
                            updateSection(sIdx, (sec) => {
                              const nextSubs = [...(sec.subsections || [])];
                              nextSubs[subIdx] = { ...nextSubs[subIdx], title: e.target.value };
                              return { ...sec, subsections: nextSubs };
                            })
                          }
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(sIdx, (sec) => ({
                              ...sec,
                              subsections: (sec.subsections || []).filter((_, i) => i !== subIdx),
                            }))
                          }
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            ඡේද (පේළියකට එක බැගින්)
                          </label>
                          <textarea
                            rows={2}
                            value={(sub.paragraphs || []).join('\n')}
                            onChange={(e) =>
                              updateSection(sIdx, (sec) => {
                                const nextSubs = [...(sec.subsections || [])];
                                nextSubs[subIdx] = {
                                  ...nextSubs[subIdx],
                                  paragraphs: e.target.value.split('\n'),
                                };
                                return { ...sec, subsections: nextSubs };
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            බුලට් ලැයිස්තුව (පේළියකට එක බැගින්)
                          </label>
                          <textarea
                            rows={2}
                            value={(sub.bullets || []).join('\n')}
                            onChange={(e) =>
                              updateSection(sIdx, (sec) => {
                                const nextSubs = [...(sec.subsections || [])];
                                nextSubs[subIdx] = {
                                  ...nextSubs[subIdx],
                                  bullets: e.target.value.split('\n'),
                                };
                                return { ...sec, subsections: nextSubs };
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          විශේෂ සටහන (Note - Optional)
                        </label>
                        <input
                          type="text"
                          value={sub.note || ''}
                          onChange={(e) =>
                            updateSection(sIdx, (sec) => {
                              const nextSubs = [...(sec.subsections || [])];
                              nextSubs[subIdx] = { ...nextSubs[subIdx], note: e.target.value };
                              return { ...sec, subsections: nextSubs };
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Save CTA */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveLive}
              className="px-6 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>{isSaving ? 'සුරකිමින්...' : 'සියලු වෙනස්කම් සජීවීව සුරකින්න (Save Live)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
