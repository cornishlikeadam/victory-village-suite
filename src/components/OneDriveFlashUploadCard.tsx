import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, FolderTree, Terminal } from 'lucide-react';
import { RoomRecord } from '../types';
import { getOneDriveFlashUploadSpec, getSuiteFurnitureManifest } from '../utils/spatialCalculators';

interface Props {
  room: RoomRecord;
}

/**
 * Maps the selected apartment/suite 1:1 to its color-coded SCAD OneDrive folder tree
 * and generates 1-room Flash-Upload manifests & SharePoint console scripts.
 */
export const OneDriveFlashUploadCard: React.FC<Props> = ({ room }) => {
  const [copiedWhat, setCopiedWhat] = useState<'path' | 'script' | null>(null);
  const spec = getOneDriveFlashUploadSpec(room);
  const manifest = getSuiteFurnitureManifest(room);

  const copyText = (text: string, what: 'path' | 'script') => {
    navigator.clipboard?.writeText(text);
    setCopiedWhat(what);
    window.setTimeout(() => setCopiedWhat(null), 2200);
  };

  const downloadFlashManifest = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      building: spec.buildingLabel,
      floor: spec.floorLabel,
      roomNumber: spec.roomNumber,
      archetype: room.archetype,
      floorColor: {
        name: spec.floorColorName,
        cssHex: spec.floorColorHexCss,
        sharePointColorHexIndex: spec.sharePointColorIndex,
      },
      oneDriveRelativePath: spec.relativePath,
      starRezUploadNames: {
        primary: spec.starRezPrimaryFilename,
        upperStack: spec.starRezUpperStackFilename,
      },
      childFolders: spec.childFolders.map((parts) => `${spec.relativePath}/${parts.join('/')}`),
      deliverableRoutes: spec.deliverableRoutes,
      furnitureSummary: manifest,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.buildingLabel}_${spec.roomNumber}_FlashUpload_Manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySingleRoomScript = () => {
    const snippet = `// Create & color ONLY ${spec.buildingLabel} / ${spec.floorLabel} / ${spec.roomNumber} (run in OneDrive Console after loading VV_ONEDRIVE)
if (!window.VV_ONEDRIVE) {
  alert('Paste onedrive_victory_village_folder_builder.js first, then run this 1-room flash folder command.');
} else {
  await window.VV_ONEDRIVE.run({ buildings: ['${room.building}'], onlyRoom: '${room.roomNumber}' });
}`;
    copyText(snippet, 'script');
  };

  const depth1Folders = spec.childFolders.filter((p) => p.length === 1).map((p) => p[0]);
  const depth2Folders = spec.childFolders.filter((p) => p.length === 2).map((p) => p.join('/'));

  return (
    <div className="rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border overflow-hidden">
      <div className="px-4 py-3 border-b hairline-border bg-[rgb(var(--c-141415))] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderTree className="w-4 h-4 text-[rgb(var(--c-38bdf8))]" />
          <h3 className="text-[14px] font-medium text-[rgb(var(--c-ededed))]">
            OneDrive folder plan
          </h3>
        </div>
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-[rgb(var(--c-ededed)/0.15)]"
          style={{ backgroundColor: `${spec.floorColorHexCss}22`, color: '#ededed' }}
        >
          <span
            className="w-2.5 h-2.5 rounded-sm inline-block"
            style={{ backgroundColor: spec.floorColorHexCss }}
          />
          {spec.floorLabel}: {spec.floorColorName} (ColorHex "{spec.sharePointColorIndex}")
        </span>
      </div>

      <div className="p-4 space-y-4">
        {/* Path & Actions Row */}
        <div className="p-3 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-[rgb(var(--c-85858b))] uppercase tracking-wide">
              Target OneDrive Unit Folder (Residence Hall Floor Plans)
            </div>
            <div className="text-[13px] font-mono text-[rgb(var(--c-38bdf8))] truncate mt-0.5">
              {spec.relativePath}/
            </div>
            <p className="text-[12px] text-[rgb(var(--c-a1a1a6))] mt-1">Prepares the folder path and file names. It does not send files to OneDrive.</p>
            <div className="text-[11px] font-mono text-[rgb(var(--c-a1a1a6))] mt-0.5">
              StarRez Output: <span className="text-[rgb(var(--c-e9b44c))]">{spec.starRezPrimaryFilename}</span>
              {spec.starRezUpperStackFilename ? (
                <span> + <span className="text-[rgb(var(--c-e9b44c))]">{spec.starRezUpperStackFilename}</span></span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(spec.relativePath, 'path')}
              className="h-8 px-2.5 rounded-[6px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2d2d30))] border hairline-border text-[11px] text-[rgb(var(--c-ededed))] flex items-center gap-1.5"
            >
              {copiedWhat === 'path' ? <Check className="w-3.5 h-3.5 text-[rgb(var(--c-34d399))]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWhat === 'path' ? 'Copied Path' : 'Copy Path'}</span>
            </button>
            <button
              type="button"
              onClick={copySingleRoomScript}
              className="h-8 px-2.5 rounded-[6px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2d2d30))] border hairline-border text-[11px] text-[rgb(var(--c-ededed))] flex items-center gap-1.5"
            >
              {copiedWhat === 'script' ? <Check className="w-3.5 h-3.5 text-[rgb(var(--c-34d399))]" /> : <Terminal className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />}
              <span>{copiedWhat === 'script' ? 'Copied Script' : 'Copy 1-Room Script'}</span>
            </button>
            <button
              type="button"
              onClick={downloadFlashManifest}
              className="h-8 px-2.5 rounded-[6px] bg-[rgb(var(--c-f7931a))] hover:bg-[rgb(var(--c-e9b44c))] text-[rgb(var(--c-141415))] text-[11px] font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Flash Manifest (.json)</span>
            </button>
            <a
              href={spec.oneDriveRootUrl}
              target="_blank"
              rel="noreferrer"
              className="h-8 px-2.5 rounded-[6px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2d2d30))] border hairline-border text-[11px] text-[rgb(var(--c-38bdf8))] flex items-center gap-1"
            >
              <span>OneDrive</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Exact Subfolders Tree */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono text-[rgb(var(--c-a1a1a6))] uppercase tracking-wide">
            Unit Empty Folder Tree ({spec.childFolders.length} Subfolders)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {depth1Folders.map((f) => (
              <span
                key={f}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-141415))] border hairline-border text-[11px] font-mono text-[rgb(var(--c-ededed))]"
              >
                /{f}
              </span>
            ))}
            {depth2Folders.map((f) => (
              <span
                key={f}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-141415))] border hairline-border text-[10px] font-mono text-[rgb(var(--c-85858b))]"
              >
                /{f}
              </span>
            ))}
          </div>
        </div>

        {/* Deliverable Routing Table for Shareholders & Viewers */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono text-[rgb(var(--c-f7931a))] uppercase tracking-wide">
            1-Room Flash Upload Deliverable Routing (For Stakeholders & Benefactors)
          </div>
          <div className="rounded-[8px] border hairline-border overflow-hidden divide-y divide-[rgb(var(--c-ededed)/0.06)] bg-[rgb(var(--c-141415))]">
            {spec.deliverableRoutes.map((route) => (
              <div key={route.targetFolder} className="px-3 py-2 text-[11.5px] space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[rgb(var(--c-38bdf8))]">{route.targetFolder}</span>
                  <span className="text-[10.5px] text-[rgb(var(--c-85858b))]">{route.purpose}</span>
                </div>
                <div className="font-mono text-[10.5px] text-[rgb(var(--c-c7c7cc))]">
                  {route.deliverableFiles.join('  •  ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
