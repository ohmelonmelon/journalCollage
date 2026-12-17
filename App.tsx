import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DEFAULT_PRESET, PRESETS } from './constants';
import { PresetConfig, PhotoData } from './types';
import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import ZoomToolbar from './components/ZoomToolbar';
import { SingleCharacterControls } from './components/SingleCharacterCaption';
import { injectPrintStyles } from './utils/printUtils';
import { useHistory } from './hooks/useHistory';
import { persistPhotos, restorePhotos, savePresetId, loadPresetId } from './utils/storage';

const App: React.FC = () => {
  const [currentPreset, setCurrentPreset] = useState<PresetConfig>(DEFAULT_PRESET);

  // Use history hook for photos state
  const {
    state: photos,
    setState: replacePhotos,
    undo,
    redo,
    canUndo,
    canRedo,
    pushState: setPhotos
  } = useHistory<Map<string, PhotoData>>(new Map());

  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [viewportScale, setViewportScale] = useState(1);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  // Prevent browser pinch-to-zoom via trackpad (wheel + ctrlKey on Chrome/Firefox/modern Safari)
  useEffect(() => {
    const onWheel = (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault(); };
    document.addEventListener('wheel', onWheel, { passive: false });
    return () => document.removeEventListener('wheel', onWheel);
  }, []);

  // Restore state from IndexedDB on first load
  useEffect(() => {
    const savedPresetId = loadPresetId();
    if (savedPresetId && PRESETS[savedPresetId]) {
      setCurrentPreset(PRESETS[savedPresetId]);
    }
    restorePhotos()
      .then((restored) => {
        if (restored.size > 0) replacePhotos(restored);
      })
      .catch((error) => {
        console.error('Failed to restore photos:', error);
      })
      .finally(() => setIsStorageReady(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-save state to IndexedDB whenever photos change (debounced 600ms)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isStorageReady) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistPhotos(photos).catch((error) => {
        console.error('Failed to save photos:', error);
      });
    }, 600);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [photos, isStorageReady]);

  // Initialize Print Styles
  useEffect(() => {
    injectPrintStyles(currentPreset);
  }, [currentPreset]);

  // Handle Resize to fit canvas
  const handleResize = useCallback(() => {
    if (canvasContainerRef.current) {
      // Clamp to 0 to guard against sidebar overflowing available width at high browser zoom
      const containerW = Math.max(0, canvasContainerRef.current.clientWidth - 80);
      const containerH = Math.max(0, canvasContainerRef.current.clientHeight - 80);

      const mmToPx = 3.78;
      const paperW = currentPreset.paperWidthMm * mmToPx;
      const paperH = currentPreset.paperHeightMm * mmToPx;

      const scale = Math.min(containerW / paperW, containerH / paperH);
      // Keep a minimum of 0.05 so the canvas never collapses to invisible
      setViewportScale(Math.max(0.05, Math.min(scale, 1.2)));
    }
  }, [currentPreset]);

  useEffect(() => {
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  // Handle Paste (Global and Replace)
  const processPaste = useCallback(async (clipboardItems: DataTransferItemList, targetCellId: string) => {
      for (let i = 0; i < clipboardItems.length; i++) {
        if (clipboardItems[i].type.indexOf('image') !== -1) {
          const file = clipboardItems[i].getAsFile();
          if (file) {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                // Update photo with new file - this works for both empty and existing cells (Replace)
                // We create a new Map to push to history
                const newMap = new Map(photos);
                const existing = newMap.get(targetCellId) || {
                    id: targetCellId,
                    file: null,
                    imageUrl: null,
                    x: 0, 
                    y: 0,
                    scale: 1,
                    nativeWidth: 0,
                    nativeHeight: 0
                };

                newMap.set(targetCellId, {
                    ...existing,
                    file,
                    imageUrl: url,
                    nativeWidth: img.naturalWidth,
                    nativeHeight: img.naturalHeight,
                    scale: 0, // Reset scale to trigger auto-fit logic in GridCell/Update
                    x: 0,
                    y: 0
                });
                
                setPhotos(newMap);
            };
            img.src = url;
          }
          break; // Only take first image
        }
      }
  }, [photos, setPhotos]);

  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!selectedCellId || (e.target instanceof Element &&
        e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      await processPaste(items, selectedCellId);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [selectedCellId, processPaste]);

  // Helper for manual paste button in toolbar
  const handleManualPaste = async (targetId: string) => {
      try {
          // Check permission or try reading directly
          const clipboardItems = await navigator.clipboard.read();
          for (const item of clipboardItems) {
               // We need to convert ClipboardItem to DataTransfer-like interface or handle Blob directly
               // navigator.clipboard.read() returns Blob types.
               const imageType = item.types.find(type => type.startsWith('image/'));
               if (imageType) {
                   const blob = await item.getType(imageType);
                   const file = new File([blob], "pasted-image", { type: imageType });
                   
                   // Re-use image loading logic
                    const url = URL.createObjectURL(file);
                    const img = new Image();
                    img.onload = () => {
                        const newMap = new Map(photos);
                        const existing = newMap.get(targetId) || { id: targetId } as PhotoData; // partial cast for simplicity
                        newMap.set(targetId, {
                            ...existing,
                            id: targetId,
                            file,
                            imageUrl: url,
                            nativeWidth: img.naturalWidth,
                            nativeHeight: img.naturalHeight,
                            scale: 0,
                            x: 0, 
                            y: 0
                        } as PhotoData);
                        setPhotos(newMap);
                    };
                    img.src = url;
                   return;
               }
          }
          alert("剪贴板中没有图片 / No image in clipboard");
      } catch (e) {
          console.error(e);
          alert("无法访问剪贴板，请确保已授权或使用 Ctrl+V / Cannot access clipboard, try Ctrl+V");
      }
  };


  const updatePhoto = (id: string, updates: Partial<PhotoData>) => {
      // Create a new history entry
      const newMap = new Map(photos);
      const existing: PhotoData = newMap.get(id) || {
        id,
        file: null,
        imageUrl: null,
        x: 0,
        y: 0,
        scale: 1,
        nativeWidth: 0,
        nativeHeight: 0
      };
      
      // Optimization: If dragging (frequent updates), usually we might want to debounce history push
      // But for simplicity in this requested task, we push state. 
      // To prevent history spamming during drag, 'GridCell' updates could be local state 
      // and 'onUpdate' (this function) only called on mouseUp.
      // However, the current architecture calls onUpdate during drag. 
      // For a robust undo/redo, we should assume the user might want to undo a specific move.
      // If performance is an issue, we can debounce, but for now strict state management:
      
      newMap.set(id, { ...existing, ...updates });
      setPhotos(newMap);
  };

  const handleBatchImport = useCallback(async (files: FileList) => {
    const fileArray = Array.from(files);

    // Find empty cells in row-major order
    const emptyCells: string[] = [];
    for (let row = 0; row < currentPreset.rows; row++) {
      for (let col = 0; col < currentPreset.cols; col++) {
        const cellId = `${row}-${col}`;
        const existing = photos.get(cellId);
        if (!existing?.imageUrl) emptyCells.push(cellId);
      }
    }

    const toFill = Math.min(fileArray.length, emptyCells.length);
    if (toFill === 0) return;

    const MM_TO_PX = 3.78;
    const cellW = currentPreset.cellWidthMm * MM_TO_PX;
    const cellH = currentPreset.cellHeightMm * MM_TO_PX;

    const loadPromises = fileArray.slice(0, toFill).map((file, index) =>
      new Promise<{ cellId: string; photoData: PhotoData }>((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const scale = Math.max(cellW / img.naturalWidth, cellH / img.naturalHeight);
          resolve({
            cellId: emptyCells[index],
            photoData: {
              id: emptyCells[index],
              file,
              imageUrl: url,
              nativeWidth: img.naturalWidth,
              nativeHeight: img.naturalHeight,
              scale,
              x: (cellW - img.naturalWidth * scale) / 2,
              y: (cellH - img.naturalHeight * scale) / 2,
            },
          });
        };
        img.src = url;
      })
    );

    const results = await Promise.all(loadPromises);
    const newMap = new Map(photos);
    results.forEach(({ cellId, photoData }) => newMap.set(cellId, photoData));
    setPhotos(newMap);
  }, [photos, setPhotos, currentPreset]);

  const handleClear = () => {
    if (window.confirm('确定要清空所有内容吗？')) {
      setPhotos(new Map());
      setSelectedCellId(null);
    }
  };

  const handlePrint = () => {
    setSelectedCellId(null);
    setTimeout(() => {
        window.print();
    }, 100);
  };

  const selectedPhoto = selectedCellId ? photos.get(selectedCellId) : undefined;
  
  const cellDim = {
      width: currentPreset.cellWidthMm * 3.78,
      height: currentPreset.cellHeightMm * 3.78
  };

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      <Sidebar 
        currentPreset={currentPreset}
        onPresetChange={(p) => {
            setCurrentPreset(p);
            savePresetId(p.id);
            setPhotos(new Map());
            setSelectedCellId(null);
        }}
        photoCount={Array.from(photos.values()).filter((p: PhotoData) => p.imageUrl).length}
        onBatchImport={handleBatchImport}
        onClear={handleClear}
        onPrint={handlePrint}
        undo={undo}
        redo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      <main 
        className="flex-1 flex flex-col relative bg-gray-100/50"
        onClick={() => setSelectedCellId(null)}
      >
        {/* Fixed Top Toolbar Area */}
        <div className="h-14 shrink-0 bg-white border-b border-gray-200 z-30 shadow-sm relative">
            {selectedCellId && selectedPhoto?.imageUrl ? (
                <ZoomToolbar 
                    photoData={selectedPhoto} 
                    onUpdate={updatePhoto} 
                    cellDimensions={cellDim}
                    onReplace={() => handleManualPaste(selectedCellId)}
                />
            ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm font-medium">
                    选择图片以编辑属性
                </div>
            )}
        </div>

        {selectedPhoto?.imageUrl && (
          <div key={selectedPhoto.id} className="no-print shrink-0">
            <SingleCharacterControls
              caption={selectedPhoto.characterCaption}
              onChange={(characterCaption) => updatePhoto(selectedPhoto.id, { characterCaption })}
            />
          </div>
        )}

        {/* Scrollable Canvas Area */}
        <div
            ref={canvasContainerRef}
            className={`flex-1 overflow-auto flex items-center justify-center p-10 custom-scrollbar relative transition-colors duration-150 ${isDragOver ? 'bg-indigo-50' : ''}`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                setIsDragOver(true);
              }
            }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragOver(false); }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const files = e.dataTransfer.files;
              if (files.length > 0) handleBatchImport(files);
            }}
        >
          {isDragOver && (
            <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none">
              <div className="bg-white border-2 border-dashed border-indigo-400 rounded-2xl px-12 py-8 text-indigo-500 text-lg font-medium shadow-lg">
                松开以导入图片
              </div>
            </div>
          )}
          <Canvas 
            preset={currentPreset}
            photos={photos}
            selectedCellId={selectedCellId}
            onSelectCell={setSelectedCellId}
            onUpdatePhoto={updatePhoto}
            scale={viewportScale}
          />
        </div>
      </main>
    </div>
  );
};

export default App;
