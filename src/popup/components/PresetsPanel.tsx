import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { Save, Trash2, Edit2, Download, Upload, Check, Share2, Copy } from 'lucide-react';
import { Preset } from '../../shared/types';

const PresetsPanel: React.FC = () => {
  const { 
    presets, 
    activePresetId, 
    selectPreset, 
    saveCustomPreset, 
    deletePreset, 
    renamePreset,
    exportPresets,
    importPresets
  } = useStore();

  const [newPresetName, setNewPresetName] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Music');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [exportCopied, setExportCopied] = useState(false);
  const [importError, setImportError] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);
  
  const [shareCode, setShareCode] = useState('');
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  const [loadStatus, setLoadStatus] = useState<{
    name: string;
    appliedSummary: string;
    timestamp: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const active = presets.find((p) => p.id === activePresetId);
    if (active) {
      const eqCount = active.state.equalizer.length;
      const subBassVal = active.state.bass.subBassBoost;
      const widthVal = active.state.spatial.width.toFixed(2);
      const limiterState = active.state.limiter.enabled ? 'ON' : 'OFF';
      
      setLoadStatus({
        name: active.name,
        appliedSummary: `${eqCount} EQ Bands, Sub-Bass: +${subBassVal}dB, Width: ${widthVal}, Limiter: ${limiterState}`,
        timestamp: new Date().toLocaleTimeString()
      });
    }
  }, [activePresetId, presets]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    saveCustomPreset(
      newPresetName.trim(), 
      author.trim() || 'User', 
      description.trim() || 'Premium tuning preset', 
      category
    );
    setNewPresetName('');
    setAuthor('');
    setDescription('');
    setCategory('Music');
  };

  const startEditing = (id: string, name: string) => {
    setEditingId(id);
    setEditName(name);
  };

  const handleRename = (id: string) => {
    if (!editName.trim()) return;
    renamePreset(id, editName.trim());
    setEditingId(null);
  };

  const handleExportAll = () => {
    const dataStr = exportPresets();
    navigator.clipboard.writeText(dataStr).then(() => {
      setExportCopied(true);
      setTimeout(() => setExportCopied(false), 2000);
    });

    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = 'bassforge_presets_backup.json';
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        if (event.target && typeof event.target.result === 'string') {
          const success = importPresets(event.target.result);
          if (success) {
            setImportSuccess(true);
            setImportError(false);
            setTimeout(() => setImportSuccess(false), 3000);
          } else {
            setImportError(true);
            setImportSuccess(false);
            setTimeout(() => setImportError(false), 3000);
          }
        }
      };
    }
  };

  const handleExportSingle = (preset: Preset) => {
    const singleStr = JSON.stringify(preset, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(singleStr);
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', `${preset.name.toLowerCase().replace(/\s+/g, '_')}_preset.json`);
    linkElement.click();
  };

  const handleShareSingle = (preset: Preset) => {
    const shareObj = {
      id: preset.id,
      name: preset.name,
      state: preset.state,
      author: preset.author || 'User',
      date: preset.date || new Date().toLocaleDateString(),
      description: preset.description || '',
      category: preset.category || 'General'
    };
    try {
      const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(shareObj))));
      navigator.clipboard.writeText(b64).then(() => {
        setShareStatus(`Copied share code for "${preset.name}"!`);
        setTimeout(() => setShareStatus(null), 3000);
      });
    } catch(e) {
      setShareStatus("Failed to generate share code.");
      setTimeout(() => setShareStatus(null), 3000);
    }
  };

  const handleImportShareCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareCode.trim()) return;
    try {
      const decoded = decodeURIComponent(escape(atob(shareCode.trim())));
      const presetObj = JSON.parse(decoded);
      if (presetObj && presetObj.name && presetObj.state) {
        const newPreset: Preset = {
          ...presetObj,
          id: 'custom-' + Date.now() + '-' + Math.floor(Math.random() * 100),
          isCustom: true,
          date: new Date().toLocaleDateString()
        };
        const success = importPresets(JSON.stringify([newPreset]));
        if (success) {
          setShareStatus(`Successfully imported "${newPreset.name}"!`);
          setShareCode('');
        } else {
          setShareStatus("Import failed: Invalid preset database format.");
        }
      } else {
        setShareStatus("Import failed: Missing preset parameters.");
      }
    } catch (e) {
      setShareStatus("Import failed: Invalid share code.");
    }
    setTimeout(() => setShareStatus(null), 3500);
  };

  const builtInPresets = presets.filter((p) => !p.isCustom);
  const customPresets = presets.filter((p) => p.isCustom);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* HEADER SECTION */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold tracking-wide text-white font-sans">PRESETS DATABASE</h2>
          <p className="text-xs text-slate-400">Save custom equalizer & DSP configurations or share presets</p>
        </div>
        {shareStatus && (
          <div className="bg-gold-500 text-obsidian-950 font-bold px-3 py-1 rounded text-xs animate-pulse">
            {shareStatus}
          </div>
        )}
      </div>

      <div className="grid grid-cols-12 gap-4 flex-1 overflow-hidden">
        
        {/* LEFT COLUMN: LIST OF PRESETS */}
        <div className="col-span-7 glass-panel p-4 rounded-xl flex flex-col overflow-hidden border border-obsidian-800/30">
          <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-3 block">
            PRESET ARCHIVES
          </span>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {/* Built-In Library */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wide">Standard Library</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {builtInPresets.map((p) => {
                  const isSelected = activePresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => selectPreset(p.id)}
                      className={`text-left px-3 py-2 rounded-lg text-xs transition-all flex items-center justify-between border ${
                        isSelected 
                          ? 'bg-gold-500/10 border-gold-500/30 text-gold-400 font-bold' 
                          : 'bg-obsidian-900/30 border-transparent text-slate-400 hover:bg-obsidian-800/40 hover:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{p.name}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-gold-500 flex-shrink-0 ml-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom User Library */}
            <div>
              <h3 className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wide">Custom Forge</h3>
              {customPresets.length === 0 ? (
                <div className="text-xs text-slate-500 italic p-3 bg-obsidian-950/40 border border-obsidian-800/10 rounded-lg text-center">
                  No custom presets forged yet. Save current rack settings to add one.
                </div>
              ) : (
                <div className="space-y-2">
                  {customPresets.map((p) => {
                    const isSelected = activePresetId === p.id;
                    const isEditing = editingId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-start justify-between p-3 rounded-lg text-xs border transition-all ${
                          isSelected ? 'bg-gold-500/10 border-gold-500/30' : 'bg-obsidian-900/30 border-transparent'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex-1 flex gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="flex-1 bg-obsidian-950 border border-obsidian-800 rounded px-2 py-0.5 text-xs text-slate-200 focus:outline-none focus:border-gold-500"
                              autoFocus
                            />
                            <button
                              onClick={() => handleRename(p.id)}
                              className="bg-gold-500 text-obsidian-950 font-bold px-2 py-0.5 rounded text-[10px]"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-0.5 flex-1 min-w-0 pr-2">
                            <button
                              onClick={() => selectPreset(p.id)}
                              className={`text-left truncate font-bold text-slate-200 hover:text-white ${isSelected ? 'text-gold-400' : ''}`}
                            >
                              {p.name}
                            </button>
                            <div className="text-[10px] text-slate-500 flex gap-1.5 font-sans">
                              <span>By: <strong>{p.author || 'User'}</strong></span>
                              <span>•</span>
                              <span>Category: <strong>{p.category || 'General'}</strong></span>
                            </div>
                            {p.description && (
                              <p className="text-[10px] text-slate-400 italic font-sans leading-tight mt-0.5">{p.description}</p>
                            )}
                          </div>
                        )}

                        {!isEditing && (
                          <div className="flex gap-1.5 items-center flex-shrink-0 ml-1.5">
                            <button
                              onClick={() => handleShareSingle(p)}
                              className="text-slate-500 hover:text-gold-400 p-1 transition-colors"
                              title="Copy Share Code"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleExportSingle(p)}
                              className="text-slate-500 hover:text-slate-300 p-1 transition-colors"
                              title="Export Preset (.json)"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => startEditing(p.id, p.name)}
                              className="text-slate-500 hover:text-slate-300 p-1 transition-colors"
                              title="Rename Preset"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deletePreset(p.id)}
                              className="text-slate-500 hover:text-red-400 p-1 transition-colors"
                              title="Delete Preset"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: PRESET ACTIONS */}
        <div className="col-span-5 flex flex-col gap-4 overflow-y-auto pr-1">
          
          {/* FORGE NEW PRESET CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2.5 block">
              FORGE NEW PRESET
            </span>
            <form onSubmit={handleSave} className="space-y-2.5">
              <input
                type="text"
                placeholder="Preset Name (e.g. Sub Exciter)"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                className="w-full bg-obsidian-950 border border-obsidian-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-gold-500 font-sans"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Author Name"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="bg-obsidian-950 border border-obsidian-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-gold-500 font-sans"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="bg-obsidian-950 border border-obsidian-800 text-xs rounded-lg px-2 py-1.5 text-slate-200 focus:outline-none focus:border-gold-500 font-sans"
                >
                  <option value="Music">Music</option>
                  <option value="Cinema">Cinema</option>
                  <option value="Gaming">Gaming</option>
                  <option value="Voice/Speech">Speech</option>
                  <option value="Bass Boost">Bass Boost</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <textarea
                placeholder="Description of EQ tuning curve..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full bg-obsidian-950 border border-obsidian-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-gold-500 font-sans resize-none"
              />
              <button
                type="submit"
                className="w-full bg-gold-500 text-obsidian-950 font-bold py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-2 hover:bg-gold-400 shadow-md transition-all font-sans cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Forge Preset
              </button>
            </form>
          </div>

          {/* IMPORT SHARE CODE CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30">
            <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-2 block">
              IMPORT SHARE CODE
            </span>
            <form onSubmit={handleImportShareCode} className="space-y-2">
              <input
                type="text"
                placeholder="Paste preset share code here..."
                value={shareCode}
                onChange={(e) => setShareCode(e.target.value)}
                className="w-full bg-obsidian-950 border border-obsidian-800 rounded-lg px-3 py-1.5 text-[10px] font-mono text-slate-200 focus:outline-none focus:border-gold-500"
              />
              <button
                type="submit"
                className="w-full bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-bold py-1.5 rounded-lg text-xs flex items-center justify-center gap-2 transition-all font-sans cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-gold-500" />
                Import Shared Code
              </button>
            </form>
          </div>

          {/* LOAD STATUS DISPLAY */}
          {loadStatus && (
            <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 text-xs font-mono space-y-1 bg-emerald-500/5 border-emerald-500/20">
              <span className="text-[9px] font-mono tracking-widest text-emerald-400 font-bold uppercase block mb-1.5">
                Active Preset Logs
              </span>
              <div className="text-slate-300">
                <span className="text-slate-500 font-sans">Preset:</span> {loadStatus.name}
              </div>
              <div className="text-slate-300">
                <span className="text-slate-500 font-sans">Params:</span> {loadStatus.appliedSummary}
              </div>
              <div className="text-slate-300">
                <span className="text-slate-500 font-sans">Timestamp:</span> {loadStatus.timestamp}
              </div>
            </div>
          )}

          {/* BACKUP & SHARING CARD */}
          <div className="glass-panel p-4 rounded-xl border border-obsidian-800/30 flex flex-col justify-between gap-3">
            <div>
              <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase mb-1 block">
                FULL RACK BACKUP
              </span>
              <p className="text-[11px] text-slate-500 leading-normal font-sans">
                Export all custom forged presets as a unified backup file.
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={handleExportAll}
                className="w-full bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-medium py-1.5 px-3 rounded-lg text-xs flex items-center justify-center gap-2 transition-all font-sans cursor-pointer"
              >
                {exportCopied ? (
                  <>
                    <Check className="w-4 h-4 text-green-400" />
                    Copied to Clipboard!
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 text-gold-500" />
                    Backup Presets File
                  </>
                )}
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportFile}
                accept=".json"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full bg-obsidian-900 border border-obsidian-800 hover:border-slate-700 text-slate-300 font-medium py-1.5 px-3 rounded-lg text-xs flex items-center justify-center gap-2 transition-all font-sans cursor-pointer"
              >
                <Upload className="w-4 h-4 text-gold-500" />
                Restore Presets File
              </button>

              {importSuccess && (
                <div className="text-[10px] text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-1 rounded text-center mt-1">
                  Presets imported successfully!
                </div>
              )}
              {importError && (
                <div className="text-[10px] text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded text-center mt-1">
                  Invalid backup file format.
                </div>
              )}
            </div>
          </div>

        </div>
        
      </div>
    </div>
  );
};

export default PresetsPanel;
