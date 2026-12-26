import React, { useState } from 'react';
import { Eye, ExternalLink, X } from 'lucide-react';

interface SampleReferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_DOCS = [
  {
    id: 'sheet1',
    title: 'Broadsheet: Sheet 1 (Math & English)',
    type: 'image',
    path: '/assets/aistudio/SDA.SHEET1_98c18ce6.jpeg',
    description: 'Initial broadsheet layout showing 1st test, 2nd test, exam, total2, grade, and position for Mathematics (C/A 54) and English (C/A 49).',
  },
  {
    id: 'sheet2',
    title: 'Broadsheet: Sheet 2 (Civic Education & Electives)',
    type: 'image',
    path: '/assets/aistudio/SDA.SHEEET2_4a4a0bf4.jpeg',
    description: 'Continuation of broadsheet showing Civic Education (C/A 85) with all 18 student scores and rankings.',
  },
  {
    id: 'sheet3',
    title: 'Broadsheet: Sheet 3 (End of Broadsheet & Final Positions)',
    type: 'image',
    path: '/assets/aistudio/SDA.SHEET3_8a4ab590.jpeg',
    description: 'Final section with total scores, percentage (PER), and class positions for all students.',
  },
  {
    id: 'ss1',
    title: 'SDA Result: SS Class (OLADEJEBI NIFEMI)',
    type: 'pdf',
    path: '/assets/aistudio/SDA.result.ss1_14b3082c.pdf',
    description: 'Official Ondo State Ministry of Education Continuous Assessment Dossier format for senior secondary.',
  },
  {
    id: 'jss3',
    title: 'SDA Result: JSS Class (ATILOLA MATTHEW)',
    type: 'pdf',
    path: '/assets/aistudio/SDA.jss3.result_86b85f57.pdf',
    description: 'Star Diamond College JSS Report Card featuring C.A. (Cumulative Average) per subject and composite BST/PVS/NV groups.',
  },
];

export const SampleReferencesModal: React.FC<SampleReferencesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState(SAMPLE_DOCS[0].id);

  if (!isOpen) return null;

  const currentDoc = SAMPLE_DOCS.find((d) => d.id === activeTab) ?? SAMPLE_DOCS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 sm:p-6">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Original School Broadsheet &amp; Result Samples
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare the app’s automated computations directly against the original school source documents.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-200 bg-slate-50 flex items-center gap-2 overflow-x-auto shrink-0">
          {SAMPLE_DOCS.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveTab(doc.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === doc.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
              }`}
            >
              {doc.title.split(':')[0]}
            </button>
          ))}
        </div>

        {/* Viewer Body */}
        <div className="flex-1 min-h-0 flex flex-col p-4 bg-slate-100 overflow-hidden">
          <div className="flex items-center justify-between pb-2 text-xs text-slate-600 shrink-0">
            <span className="font-semibold text-slate-800">{currentDoc.title}</span>
            <a
              href={currentDoc.path}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium hover:underline"
            >
              Open in new tab <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex-1 min-h-0 bg-white rounded border border-slate-300 overflow-auto flex items-center justify-center p-2">
            {currentDoc.type === 'image' ? (
              <img
                src={currentDoc.path}
                alt={currentDoc.title}
                className="max-h-full max-w-full object-contain mx-auto"
              />
            ) : (
              <iframe
                src={currentDoc.path}
                title={currentDoc.title}
                className="w-full h-full border-none rounded"
              />
            )}
          </div>

          <p className="pt-2 text-xs text-slate-500 shrink-0">
            {currentDoc.description}
          </p>
        </div>
      </div>
    </div>
  );
};
