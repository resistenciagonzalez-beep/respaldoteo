import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  BingoSheetData,
  BingoSheetPlayer,
  BingoSheetColumn,
  BingoSheetCell,
  AppUser,
  GameSequenceItem,
  BingoMode,
  Ball,
  SheetViewType,
  GameSettings,
  PlatformColor,
  GameObjectives,
} from '../types';
import { PlatformColorBar } from './PlatformColorBar';
import {
  Download,
  Trash2,
  Check,
  Users,
  Grid,
  ArrowLeft,
  Settings2,
  TrendingUp,
  Calculator,
  Edit3,
  Sparkles,
  Maximize2,
  Minimize2,
  Palette,
  Layers,
  ShieldCheck,
  UserPlus,
  X,
  Coins,
  Trophy,
  Table2,
  RotateCcw,
  ChevronRight,
  Play,
  DollarSign,
  Type,
  EyeOff,
  BookmarkCheck,
} from 'lucide-react';
import { SheetBackgroundSettings } from './SheetBackgroundSettings';
import { SHEET_BACKGROUND_PRESETS } from '../utils/sheetBackgroundPresets';
import { GameSequenceBar } from './GameSequenceBar';
import { BingoWinningRowBanner } from './BingoWinningRowBanner';
import { Planilla90 } from './planilla90/Planilla90';
import { GameSheetSnapshotModal } from './GameSheetSnapshotModal';
import { SyncStatusIndicator } from './SyncStatusIndicator';
import { FLUORESCENT_TEXT_COLORS } from '../utils/playerColors';
import {
  savePreviousGameSheet75,
  getPreviousGameResultItem,
  hasAssignedCells75,
} from '../utils/gameSnapshotStorage';
import { executeMismosReconstruction, getImmediatelyPrecedingSheet75 } from '../utils/mismosEngine';
import {
  getOperatorActiveLines,
} from '../utils/shiftsStorage';
import { safeSetItem, safeGetItem, safeRemoveItem } from '../utils/safeStorage';
import {
  getOperatorStorageKey,
  getCurrentLocalDateKey,
  isRealSavedGameInTodaySubfolder,
  deleteGamePermanently,
  formatTime12h,
} from '../utils/savedGamesStorage';
import { sanitizePlayerName } from '../utils/security';
import {
  MAX_COLUMN_MULTIPLIER,
  COLUMN_MULTIPLIER_OPTIONS,
  PRESET_COLORS,
  BG_PALETTE_COLORS,
  getAdaptiveCellNameStyle,
  getVibrantNeonColor,
  getCanonicalPlayerKey,
  STORAGE_KEY,
  SEQ_MAX_SLOTS,
} from './sheetBuilder/sheetBuilderHelpers';
import {
  SheetHeaderFitTitle,
  CellFitName,
} from './sheetBuilder/CellFitName';


interface BingoSheetBuilderProps {
  onBackToGame: () => void;
  currentUser?: AppUser | null;
  onOpenLogin?: () => void;
  onOpenAdmin?: () => void;
  completedRowLeaders?: number[];
  winningBall?: number | null;
  gameSequence?: GameSequenceItem[];
  todaySavedGames?: GameSequenceItem[];
  onAddSequenceItem?: (ballNumber: number, rowLeader?: number, ternaBall?: number) => void;
  onClearSequence?: () => void;
  mode?: BingoMode;
  drawnBalls?: Ball[];
  onStopBolillero?: () => void;
  onBingoCompleted?: (info: {
    rowNumber: number;
    numbers: [number, number, number];
    tableNumber: number;
    playerName?: string;
  }) => void;
  initialSheetType?: SheetViewType;
  onSheetTypeChange?: (sheetType: SheetViewType) => void;
  autoHighlightDrawn?: boolean;
  onToggleAutoHighlightDrawn?: (val: boolean) => void;
  onOpenGameSnapshot?: (item: GameSequenceItem) => void;
  onStartNewGame?: () => void;
  onSaveCurrentGame?: (
    sheet75Override?: BingoSheetData
  ) => Promise<{ success: boolean; verified: boolean; game: GameSequenceItem }> | void;
  currentBall?: Ball | null;
  onDrawBall?: () => void;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onResetGame?: () => void;
  settings?: GameSettings;
  onUpdateSettings?: (newSettings: GameSettings) => void;
  gameSequence90?: GameSequenceItem[];
  onClearSequence90?: () => void;
  onSelectMode?: (mode: BingoMode) => void;
  totalBalls?: number;
  onOpenSavedGamesGallery?: () => void;
  savedGamesCount?: number;
  platformColor?: PlatformColor;
  onSelectPlatformColor?: (color: PlatformColor) => void;
  currentMatchRound?: number;
  currentMatchAmboBall?: number | null;
  currentMatchAmboRow?: number | null;
  currentMatchTernaBall?: number | null;
  currentMatchBingoBall?: number | null;
  currentMatchTernaRow?: number | null;
  currentMatchBingoRow?: number | null;
  gameObjectives?: GameObjectives;
  onToggleObjective?: (key: 'bingo' | 'terna' | 'ambo') => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}




// Qué partes de la pantalla de la Planilla 75 están visibles (botones, panel, secuencia, ganadores)
const UI75_STORAGE_KEY = 'bingo_planilla75_ui_v1';
function readUi75Flag(key: string): boolean | null {
  try {
    const raw = safeGetItem(UI75_STORAGE_KEY);
    const obj = raw ? JSON.parse(raw) : null;
    return obj && typeof obj[key] === 'boolean' ? obj[key] : null;
  } catch {
    return null;
  }
}

export const BingoSheetBuilder: React.FC<BingoSheetBuilderProps> = ({
  onBackToGame,
  currentUser,
  onOpenAdmin,
  completedRowLeaders = [],
  winningBall = null,
  gameSequence = [],
  todaySavedGames = [],
  onAddSequenceItem,
  onClearSequence,
  mode = '75',
  drawnBalls = [],
  onStopBolillero,
  onBingoCompleted,
  initialSheetType,
  onSheetTypeChange,
  autoHighlightDrawn,
  onToggleAutoHighlightDrawn,
  onOpenGameSnapshot,
  onStartNewGame,
  onSaveCurrentGame,
  currentBall,
  onDrawBall,
  isPlaying,
  onTogglePlay,
  onResetGame,
  settings,
  onUpdateSettings,
  gameSequence90,
  onClearSequence90,
  onSelectMode,
  totalBalls = 90,
  onOpenSavedGamesGallery,
  savedGamesCount,
  platformColor,
  onSelectPlatformColor,
  currentMatchRound = 1,
  currentMatchAmboBall = null,
  currentMatchAmboRow = null,
  currentMatchTernaBall = null,
  currentMatchBingoBall = null,
  currentMatchTernaRow = null,
  currentMatchBingoRow = null,
  gameObjectives,
  onToggleObjective,
  isFullscreen,
  onToggleFullscreen,
}) => {
  // Sheet type selector: 15-row Multipliers OR Traditional 90 Triples (from photo)
  const isAdmin = currentUser?.role === 'admin';
  const assignedMode = currentUser?.assignedMode || (isAdmin ? 'all' : (mode === '90' ? '90' : '75'));

  const [selectedSheetType, setSelectedSheetType] = useState<SheetViewType>(() => {
    if (!isAdmin && assignedMode) {
      return assignedMode === '90' ? 'traditional-90' : 'multipliers-15';
    }
    return initialSheetType || 'multipliers-15';
  });

  // Pantalla de la Planilla 75 (como la Planilla 90): la planilla ocupa toda la pantalla y
  // la fila de botones, el panel (derecha), la secuencia y la barra de ganadores se pueden ocultar.
  const [areTopNavsHidden, setAreTopNavsHidden] = useState<boolean>(() => readUi75Flag('toolbarHidden') ?? false);
  // Siempre en modo "planilla grande" (las medidas internas de la planilla usan este modo)
  const is15SheetExpanded = true;
  const [panel75Open, setPanel75Open] = useState<boolean>(
    () => readUi75Flag('panel') ?? (typeof window === 'undefined' || window.innerWidth >= 900)
  );
  // Ventanita flotante "Hoy" (secuencia y partidas guardadas del día), se abre con el botón de arriba
  const [seq75Open, setSeq75Open] = useState<boolean>(false);
  const [bar75Open, setBar75Open] = useState<boolean>(() => readUi75Flag('bar') ?? true);
  // Tamaño individual del nombre de cada jugador en sus casillas (100 = normal) y tamaño de los números.
  // Se ajustan desde el panel y se guardan en este aparato; no cambian nada de la partida ni de los saldos.
  const [nameScales75, setNameScales75] = useState<Record<string, number>>(() => {
    try {
      const raw = safeGetItem('bingo_planilla75_name_scales_v1');
      const obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === 'object' ? obj : {};
    } catch {
      return {};
    }
  });
  const [numberScale75, setNumberScale75] = useState<number>(() => {
    try {
      const v = Number(safeGetItem('bingo_planilla75_number_scale_v1'));
      return Number.isFinite(v) && v >= 50 && v <= 200 ? v : 100;
    } catch {
      return 100;
    }
  });
  useEffect(() => {
    try {
      safeSetItem('bingo_planilla75_name_scales_v1', JSON.stringify(nameScales75));
      safeSetItem('bingo_planilla75_number_scale_v1', String(numberScale75));
    } catch {
      /* sin espacio: no pasa nada */
    }
  }, [nameScales75, numberScale75]);
  const getNameScale75 = (id?: string, name?: string): number =>
    nameScales75[getCanonicalPlayerKey(id, name)] ?? 100;
  const changeNameScale75 = (id: string, name: string, delta: number) => {
    const key = getCanonicalPlayerKey(id, name);
    setNameScales75((prev) => {
      const next = Math.min(200, Math.max(50, (prev[key] ?? 100) + delta));
      return { ...prev, [key]: next };
    });
  };
  useEffect(() => {
    try {
      safeSetItem(
        UI75_STORAGE_KEY,
        JSON.stringify({ toolbarHidden: areTopNavsHidden, panel: panel75Open, bar: bar75Open })
      );
    } catch {
      /* sin espacio: no pasa nada */
    }
  }, [areTopNavsHidden, panel75Open, bar75Open]);
  // Undo history stack for up to 4 moves / actions
  const [sheetUndoStack, setSheetUndoStack] = useState<BingoSheetColumn[][]>([]);

  // Direct modal for viewing previous game results
  const [directPreviousGameItem, setDirectPreviousGameItem] = useState<GameSequenceItem | null>(null);

  // Manual text font size scale slider for sheet cells (70% to 150%, default 100%)
  const [cellFontSizeScale, setCellFontSizeScale] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeGetItem('bingo_sheet_cell_font_scale');
        return saved ? Number(saved) : 100;
      } catch (err) {
        console.warn('Error reading bingo_sheet_cell_font_scale:', err);
        return 100;
      }
    }
    return 100;
  });

  const handleCellFontSizeChange = (val: number) => {
    const clamped = Math.max(70, Math.min(150, Math.round(val)));
    setCellFontSizeScale(clamped);
    if (typeof window !== 'undefined') {
      safeSetItem('bingo_sheet_cell_font_scale', String(clamped));
    }
  };

  // Custom Sequence manual overrides per row (Terna & Bingo) - Isolated per operator in IndexedDB
  const [customSeqEntries, setCustomSeqEntries] = useState<Record<number, { ambo?: number | string; terna?: number | string; bingo?: number | string }>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const key = getOperatorStorageKey('bingo_sheet_custom_sequence', currentUser);
        const saved = safeGetItem(key) || safeGetItem('bingo_sheet_custom_sequence');
        return saved ? JSON.parse(saved) : {};
      } catch (err) {
        console.warn('Error reading bingo_sheet_custom_sequence:', err);
        return {};
      }
    }
    return {};
  });

  // Reload custom sequence whenever operator signs in or changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const key = getOperatorStorageKey('bingo_sheet_custom_sequence', currentUser);
    try {
      const saved = safeGetItem(key);
      if (saved) {
        setCustomSeqEntries(JSON.parse(saved));
        return;
      }
      if (!currentUser) {
        const legacy = safeGetItem('bingo_sheet_custom_sequence');
        if (legacy) {
          setCustomSeqEntries(JSON.parse(legacy));
          return;
        }
      }
    } catch (err) {
      console.warn('Error loading custom sequence entries:', err);
    }
    setCustomSeqEntries({});
  }, [currentUser]);

  // Sequence filtered strictly to real saved games in today's subfolder (sin partidas inventadas ni de días anteriores)
  const todayKey = getCurrentLocalDateKey();
  const todayGameSequence = useMemo(() => {
    return (gameSequence || []).filter(
      (item) => item && isRealSavedGameInTodaySubfolder(item, todayKey)
    );
  }, [gameSequence, todayKey]);

  // Find the first empty row in the sequence table (1..15)
  // "la secuencia debe anotarse desde la primera fila vacia, no la segunda"
  const activeSequenceRow = useMemo(() => {
    const total = SEQ_MAX_SLOTS;
    for (let r = 1; r <= total; r++) {
      const custom = customSeqEntries[r];
      const hasCustom = custom && (custom.ambo !== undefined || custom.terna !== undefined || custom.bingo !== undefined);
      // Check if this row has an archived game sequence item
      const seqItem =
        (gameSequence && gameSequence[r - 1]) ||
        gameSequence?.find((g) => g.round === r);
      const hasSeq = Boolean(
        seqItem &&
        (seqItem.amboLeader !== undefined ||
         seqItem.ternaLeader !== undefined ||
         seqItem.rowLeader !== undefined ||
         seqItem.ballNumber !== undefined)
      );
      if (!hasCustom && !hasSeq) {
        return r;
      }
    }
    return 1;
  }, [customSeqEntries, gameSequence]);

  // Modal to edit sequence (Ambo, Terna & Bingo) for a row
  const [editingSeqRowModal, setEditingSeqRowModal] = useState<number | null>(null);
  const [seqModalAmbo, setSeqModalAmbo] = useState<string>('');
  const [seqModalTerna, setSeqModalTerna] = useState<string>('');
  const [seqModalBingo, setSeqModalBingo] = useState<string>('');

  // Helper: map any entered ball or row number (1..75 or 1..90) to its corresponding sheet row (1..15)
  const getWinningRowFromEnteredNumber = useCallback(
    (val: number | string | undefined | null, totalRows = 15): number | null => {
      if (val === undefined || val === null || val === '') return null;
      const num = typeof val === 'number' ? val : parseInt(String(val).trim(), 10);
      if (isNaN(num) || num <= 0) return null;
      return ((num - 1) % totalRows) + 1;
    },
    []
  );

  // Manual balls entered in the sheet's sequence for the active match
  const [manualAmboBall, setManualAmboBall] = useState<number | null>(null);
  const [manualTernaBall, setManualTernaBall] = useState<number | null>(null);
  const [manualBingoBall, setManualBingoBall] = useState<number | null>(null);
  const [isWinningBannerDismissed, setIsWinningBannerDismissed] = useState<boolean>(false);

  // Desplazamiento de la columna SECUENCIA: permite anotar más partidas que filas tiene la planilla
  const [seqOffset, setSeqOffset] = useState<number>(0);
  // Filas visibles de la secuencia (la planilla de 75 tiene 15 filas). No usar "sheet" aquí: aún no está declarada.
  const seqVisibleRows = 15;
  useEffect(() => {
    if (typeof activeSequenceRow !== 'number' || activeSequenceRow < 1) return;
    setSeqOffset((prev) => {
      if (activeSequenceRow > prev + seqVisibleRows) {
        return Math.min(SEQ_MAX_SLOTS - seqVisibleRows, activeSequenceRow - seqVisibleRows);
      }
      if (activeSequenceRow <= prev) return Math.max(0, activeSequenceRow - 1);
      return prev;
    });
  }, [activeSequenceRow, seqVisibleRows]);

  // Apply a manual sequence entry (Ambo, Terna, Bingo) to automatically recognize winning rows and calculate prizes
  // Only recognizes options that are currently active in the bolillero
  const applySequenceEntryToWinningRows = useCallback(
    (entry?: { ambo?: number | string; terna?: number | string; bingo?: number | string }) => {
      const rowsCount = sheetRef.current?.totalRows || 15;
      const amboOn = Boolean(gameObjectives ? gameObjectives.ambo : sheetRef.current?.amboEnabled);
      const ternaOn = Boolean(gameObjectives ? gameObjectives.terna : sheetRef.current?.ternaEnabled);
      const bingoOn = Boolean(gameObjectives ? gameObjectives.bingo : (sheetRef.current?.bingoEnabled !== false));

      const aNum =
        amboOn && entry?.ambo !== undefined && entry?.ambo !== '' && !isNaN(Number(entry.ambo)) && Number(entry.ambo) > 0
          ? Number(entry.ambo)
          : null;
      const tNum =
        ternaOn && entry?.terna !== undefined && entry?.terna !== '' && !isNaN(Number(entry.terna)) && Number(entry.terna) > 0
          ? Number(entry.terna)
          : null;
      const bNum =
        bingoOn && entry?.bingo !== undefined && entry?.bingo !== '' && !isNaN(Number(entry.bingo)) && Number(entry.bingo) > 0
          ? Number(entry.bingo)
          : null;

      setManualAmboBall(aNum);
      setManualTernaBall(tNum);
      setManualBingoBall(bNum);

      const aRow = amboOn ? getWinningRowFromEnteredNumber(aNum, rowsCount) : null;
      const tRow = ternaOn ? getWinningRowFromEnteredNumber(tNum, rowsCount) : null;
      const bRow = bingoOn ? getWinningRowFromEnteredNumber(bNum, rowsCount) : null;

      setActiveAmboRow(aRow);
      setActiveTernaRow(tRow);
      setActiveWinningRow(bRow);

      if (aRow !== null || tRow !== null || bRow !== null) {
        setIsWinningBannerDismissed(false);
      }
    },
    [getWinningRowFromEnteredNumber, gameObjectives]
  );

  // Direct inline input handler for the sheet's SECUENCIA cells (A | T | B)
  const handleInlineSeqChange = useCallback(
    (rowNum: number, field: 'ambo' | 'terna' | 'bingo', rawValue: string) => {
      const cleaned = rawValue.replace(/[^0-9]/g, '').slice(0, 2);
      const numVal = cleaned ? parseInt(cleaned, 10) : undefined;
      const validNum = numVal !== undefined && !isNaN(numVal) && numVal > 0 ? numVal : undefined;

      setCustomSeqEntries((prev) => {
        const next = { ...prev };
        const existingRow = next[rowNum] || {};
        const updatedRow = {
          ...existingRow,
          [field]: validNum,
        };

        if (
          updatedRow.ambo === undefined &&
          updatedRow.terna === undefined &&
          updatedRow.bingo === undefined
        ) {
          delete next[rowNum];
        } else {
          next[rowNum] = updatedRow;
        }

        try {
          const opKey = getOperatorStorageKey('bingo_sheet_custom_sequence', currentUser);
          safeSetItem(opKey, JSON.stringify(next));
          safeSetItem('bingo_sheet_custom_sequence', JSON.stringify(next));
        } catch (err) {
          console.error(err);
        }

        applySequenceEntryToWinningRows(updatedRow);
        return next;
      });
    },
    [currentUser, applySequenceEntryToWinningRows]
  );

  const handleOpenEditSeqRow = (rowNum: number) => {
    setEditingSeqRowModal(rowNum);
    const existing = customSeqEntries[rowNum];
    const seqItem = gameSequence && gameSequence[rowNum - 1];
    setSeqModalAmbo(
      existing?.ambo !== undefined
        ? String(existing.ambo)
        : seqItem?.amboBall !== undefined
        ? String(seqItem.amboBall)
        : seqItem?.amboLeader !== undefined
        ? String(seqItem.amboLeader)
        : ''
    );
    setSeqModalTerna(
      existing?.terna !== undefined
        ? String(existing.terna)
        : seqItem?.ternaBall !== undefined
        ? String(seqItem.ternaBall)
        : seqItem?.ternaLeader !== undefined
        ? String(seqItem.ternaLeader)
        : ''
    );
    setSeqModalBingo(
      existing?.bingo !== undefined
        ? String(existing.bingo)
        : seqItem?.ballNumber !== undefined && seqItem.ballNumber > 0
        ? String(seqItem.ballNumber)
        : seqItem?.rowLeader !== undefined
        ? String(seqItem.rowLeader)
        : ''
    );
  };

  const handleSaveSeqRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSeqRowModal === null) return;
    const aVal = seqModalAmbo.trim() ? parseInt(seqModalAmbo.trim(), 10) : undefined;
    const tVal = seqModalTerna.trim() ? parseInt(seqModalTerna.trim(), 10) : undefined;
    const bVal = seqModalBingo.trim() ? parseInt(seqModalBingo.trim(), 10) : undefined;

    const validAmbo = aVal !== undefined && !isNaN(aVal) && aVal > 0 ? aVal : undefined;
    const validTerna = tVal !== undefined && !isNaN(tVal) && tVal > 0 ? tVal : undefined;
    const validBingo = bVal !== undefined && !isNaN(bVal) && bVal > 0 ? bVal : undefined;

    const updatedRowEntry = {
      ambo: validAmbo,
      terna: validTerna,
      bingo: validBingo,
    };

    setCustomSeqEntries((prev) => {
      const next = { ...prev };
      if (validAmbo === undefined && validTerna === undefined && validBingo === undefined) {
        delete next[editingSeqRowModal];
      } else {
        next[editingSeqRowModal] = updatedRowEntry;
      }
      try {
        const opKey = getOperatorStorageKey('bingo_sheet_custom_sequence', currentUser);
        safeSetItem(opKey, JSON.stringify(next));
        safeSetItem('bingo_sheet_custom_sequence', JSON.stringify(next));
      } catch (err) {
        console.error(err);
      }
      return next;
    });

    // Automatically recognize winning rows from entered numbers and compute player prizes
    applySequenceEntryToWinningRows(updatedRowEntry);

    const rowsCount = sheetRef.current?.totalRows || 15;
    const aRow = getWinningRowFromEnteredNumber(validAmbo, rowsCount);
    const tRow = getWinningRowFromEnteredNumber(validTerna, rowsCount);
    const bRow = getWinningRowFromEnteredNumber(validBingo, rowsCount);

    notify(
      `Secuencia registrada:${validAmbo !== undefined ? ` Ambo=${validAmbo} (Fila #${aRow}),` : ''}${
        validTerna !== undefined ? ` Terna=${validTerna} (Fila #${tRow}),` : ''
      }${validBingo !== undefined ? ` Bingo=${validBingo} (Fila #${bRow})` : ''}`
    );
    setEditingSeqRowModal(null);
  };

  // Mark ONLY a player's winnings (GANO) as paid/sent to the player, setting their GANO box to 0.00
  const handleMarkPlayerGanoPaid = (playerId: string, playerName: string) => {
    const cKey = getCanonicalPlayerKey(playerId, playerName);
    const pNameKey = playerName.toLowerCase().trim();

    const summaryItem = playerSummaryListRef.current?.find(
      (p) => p.id === playerId || p.name.toLowerCase().trim() === pNameKey
    );
    const rawCurWonToOffset = summaryItem ? summaryItem.rawCurrentWon : 999999;

    // 1. Reset cumulative winnings (from previous games) to 0 for this player
    setPlayerCumulativeWinnings((prev) => {
      const updated = {
        ...prev,
        [cKey]: 0,
        [playerId]: 0,
        [pNameKey]: 0,
        [playerName]: 0,
      };
      try {
        safeSetItem('bingo_player_cumulative_winnings_v2', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving reset winnings:', err);
      }
      return updated;
    });

    // 2. Offset current match winnings so GANO becomes 0.00 immediately
    setPlayerPayoutOffsets((prev) => {
      const updated = {
        ...prev,
        [cKey]: rawCurWonToOffset,
        [playerId]: rawCurWonToOffset,
        [pNameKey]: rawCurWonToOffset,
        [playerName]: rawCurWonToOffset,
      };
      try {
        safeSetItem('bingo_player_payout_offsets_v1', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving payout offsets:', err);
      }
      return updated;
    });

    notify(`¡Premio de ${playerName.toUpperCase()} marcado como enviado/pagado! Casilla GANO en $0.00.`);
    setEditingPlayerBalance(null);
  };

  // Botón ✓ en DEBE de la barra de ganadores: pagó todo lo que debía (deuda anterior + casillas de esta partida).
  // Si después juega más casillas, solo esas nuevas vuelven a sumarse en DEBE.
  const paidUndoDebtRef = useRef<Record<string, number>>({});
  const handleMarkPlayerDebePaid = (playerId: string, playerName: string) => {
    const cKey = getCanonicalPlayerKey(playerId, playerName);
    const pNameKey = playerName.toLowerCase().trim();
    // Se recuerda lo que debía de antes por si luego se desmarca el pago
    paidUndoDebtRef.current[cKey] =
      playerCumulativeDebt[cKey] ?? playerCumulativeDebt[playerId] ?? playerCumulativeDebt[pNameKey] ?? playerCumulativeDebt[playerName] ?? 0;
    pushUndoSnapshot();
    setPlayerCumulativeDebt((prev) => {
      const updated = { ...prev, [cKey]: 0, [playerId]: 0, [pNameKey]: 0, [playerName]: 0 };
      try {
        safeSetItem('bingo_player_cumulative_debt_v2', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving paid debt:', err);
      }
      return updated;
    });
    setSheet((prev) => {
      const isMine = (id?: string, name?: string) =>
        id === playerId || Boolean(name && name.toLowerCase().trim() === pNameKey);
      return {
        ...prev,
        players: prev.players.map((pl) => (isMine(pl.id, pl.name) ? { ...pl, paid: true } : pl)),
        columns: prev.columns.map((col) => ({
          ...col,
          cells: col.cells.map((cell) => (isMine(cell.playerId, cell.playerName) ? { ...cell, isPaid: true } : cell)),
        })),
      };
    });
    notify(`${playerName.toUpperCase()}: pago confirmado. DEBE en $0.00.`);
  };

  /** Desmarcar el pago confirmado (por si se marcó por error): sus casillas vuelven a quedar pendientes. */
  const handleUnmarkPlayerDebePaid = (playerId: string, playerName: string) => {
    const cKey = getCanonicalPlayerKey(playerId, playerName);
    const pNameKey = playerName.toLowerCase().trim();
    pushUndoSnapshot();
    const prevDebt = paidUndoDebtRef.current[cKey];
    if (prevDebt !== undefined) {
      delete paidUndoDebtRef.current[cKey];
      if (prevDebt > 0) {
        setPlayerCumulativeDebt((prev) => {
          const updated = { ...prev, [cKey]: prevDebt };
          try {
            safeSetItem('bingo_player_cumulative_debt_v2', JSON.stringify(updated));
          } catch (err) {
            console.warn('Error restoring debt:', err);
          }
          return updated;
        });
      }
    }
    setSheet((prev) => {
      const isMine = (id?: string, name?: string) =>
        id === playerId || Boolean(name && name.toLowerCase().trim() === pNameKey);
      return {
        ...prev,
        players: prev.players.map((pl) => (isMine(pl.id, pl.name) ? { ...pl, paid: false } : pl)),
        columns: prev.columns.map((col) => ({
          ...col,
          cells: col.cells.map((cell) => (isMine(cell.playerId, cell.playerName) ? { ...cell, isPaid: false } : cell)),
        })),
      };
    });
    notify(`${playerName.toUpperCase()}: se desmarcó el pago, vuelve a quedar pendiente.`);
  };

  const playerHasPaidCells = (playerId: string, playerName: string) => {
    const nameKey = playerName.toLowerCase().trim();
    return sheet.columns.some((col) =>
      col.cells.some(
        (cell) =>
          cell.isPaid &&
          (cell.playerId === playerId || Boolean(cell.playerName && cell.playerName.toLowerCase().trim() === nameKey))
      )
    );
  };

  // Reset individual player balance (Ganó = 0, Debe = 0, Total = 0)
  // Handles situations where the player has already been paid their winnings or settled their debt
  const handleResetIndividualPlayerBalance = (playerId: string, playerName: string) => {
    const cKey = getCanonicalPlayerKey(playerId, playerName);
    const pNameKey = playerName.toLowerCase().trim();

    // 1. Reset cumulative winnings for this player
    setPlayerCumulativeWinnings((prev) => {
      const updated = {
        ...prev,
        [cKey]: 0,
        [playerId]: 0,
        [pNameKey]: 0,
        [playerName]: 0,
      };
      try {
        safeSetItem('bingo_player_cumulative_winnings_v2', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving reset winnings:', err);
      }
      return updated;
    });

    // 2. Reset cumulative debt for this player
    setPlayerCumulativeDebt((prev) => {
      const updated = {
        ...prev,
        [cKey]: 0,
        [playerId]: 0,
        [pNameKey]: 0,
        [playerName]: 0,
      };
      try {
        safeSetItem('bingo_player_cumulative_debt_v2', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving reset debt:', err);
      }
      return updated;
    });

    // 3. Mark current match winnings as paid out (offsetting any active round winnings)
    setPlayerPayoutOffsets((prev) => {
      const updated = {
        ...prev,
        [cKey]: 999999,
        [playerId]: 999999,
        [pNameKey]: 999999,
        [playerName]: 999999,
      };
      try {
        safeSetItem('bingo_player_payout_offsets_v1', JSON.stringify(updated));
      } catch (err) {
        console.warn('Error saving payout offsets:', err);
      }
      return updated;
    });

    // 4. Mark player's cells in the current sheet as paid (so curDebt becomes 0)
    setSheet((prev) => {
      const updatedPlayers = prev.players.map((p) =>
        p.id === playerId || p.name.toLowerCase().trim() === pNameKey
          ? { ...p, paid: true }
          : p
      );
      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) =>
          cell.playerId === playerId ||
          (cell.playerName && cell.playerName.toLowerCase().trim() === pNameKey)
            ? { ...cell, isPaid: true }
            : cell
        ),
      }));
      return {
        ...prev,
        players: updatedPlayers,
        columns: updatedColumns,
      };
    });

    notify(`¡Saldo de ${playerName.toUpperCase()} reiniciado a $0.00! Marcado como liquidado y pagado.`);
    setEditingPlayerBalance(null);
  };

  const handleSavePlayerBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayerBalance) return;

    const ganoVal = parseFloat(manualGanoStr.replace(',', '.'));
    const debeVal = parseFloat(manualDebeStr.replace(',', '.'));

    const finalGano = isNaN(ganoVal) ? 0 : Math.max(0, ganoVal);
    const finalDebe = isNaN(debeVal) ? 0 : Math.max(0, debeVal);

    const cKey = getCanonicalPlayerKey(editingPlayerBalance.id, editingPlayerBalance.name);
    const pNameKey = editingPlayerBalance.name.toLowerCase().trim();

    if (finalGano === 0) {
      setPlayerPayoutOffsets((prev) => ({
        ...prev,
        [cKey]: 999999,
        [editingPlayerBalance.id]: 999999,
        [pNameKey]: 999999,
      }));
    } else {
      setPlayerPayoutOffsets((prev) => {
        const updated = { ...prev };
        delete updated[cKey];
        delete updated[editingPlayerBalance.id];
        delete updated[pNameKey];
        return updated;
      });
    }

    // Consolidate current cells so partial or full payments don't double count board cells
    setSheet((prev) => {
      const updatedPlayers = prev.players.map((p) =>
        p.id === editingPlayerBalance.id || p.name.toLowerCase().trim() === pNameKey
          ? { ...p, paid: finalDebe === 0 }
          : p
      );
      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) =>
          cell.playerId === editingPlayerBalance.id ||
          (cell.playerName && cell.playerName.toLowerCase().trim() === pNameKey)
            ? { ...cell, isPaid: true }
            : cell
        ),
      }));
      return { ...prev, players: updatedPlayers, columns: updatedColumns };
    });

    setPlayerCumulativeWinnings((prev) => {
      const next = {
        ...prev,
        [cKey]: finalGano,
        [editingPlayerBalance.id]: finalGano,
        [pNameKey]: finalGano,
        [editingPlayerBalance.name]: finalGano,
      };
      try {
        safeSetItem('bingo_player_cumulative_winnings_v2', JSON.stringify(next));
      } catch (err) {
        console.error(err);
      }
      return next;
    });

    setPlayerCumulativeDebt((prev) => {
      const next = {
        ...prev,
        [cKey]: finalDebe,
        [editingPlayerBalance.id]: finalDebe,
        [pNameKey]: finalDebe,
        [editingPlayerBalance.name]: finalDebe,
      };
      try {
        safeSetItem('bingo_player_cumulative_debt_v2', JSON.stringify(next));
      } catch (err) {
        console.error(err);
      }
      return next;
    });

    // Record transaction history in IndexedDB
    try {
      const historyRaw = safeGetItem('bingo_player_balance_history') || '[]';
      const historyArr = JSON.parse(historyRaw);
      historyArr.unshift({
        id: `tx_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: getCurrentLocalDateKey(),
        playerId: editingPlayerBalance.id,
        playerName: editingPlayerBalance.name,
        gano: finalGano,
        debe: finalDebe,
        saldo: finalGano - finalDebe,
        operator: currentUser?.name || 'Operador',
      });
      // Keep last 100 transactions
      safeSetItem('bingo_player_balance_history', JSON.stringify(historyArr.slice(0, 100)));
    } catch (e) {
      console.warn('Balance history save warning:', e);
    }

    notify(`Saldo de "${editingPlayerBalance.name}" actualizado: Ganó $${finalGano.toFixed(2)}, Debe $${finalDebe.toFixed(2)}, Total: $${(finalGano - finalDebe).toFixed(2)}`);
    setEditingPlayerBalance(null);
  };

  // Keep selectedSheetType in sync if initialSheetType prop changes from outside (e.g. direct header buttons)
  useEffect(() => {
    if (!isAdmin && assignedMode) {
      const lockedSheet: SheetViewType = assignedMode === '90' ? 'traditional-90' : 'multipliers-15';
      if (selectedSheetType !== lockedSheet) {
        setSelectedSheetType(lockedSheet);
        onSheetTypeChange?.(lockedSheet);
      }
      return;
    }
    if (initialSheetType && initialSheetType !== selectedSheetType) {
      setSelectedSheetType(initialSheetType);
    }
  }, [initialSheetType, isAdmin, assignedMode, selectedSheetType, onSheetTypeChange]);

  const handleSelectSheetType = (type: SheetViewType) => {
    if (!isAdmin) {
      return; // Disallow switching for operators
    }
    setSelectedSheetType(type);
    if (onSheetTypeChange) {
      onSheetTypeChange(type);
    }
    if (type === 'traditional-90' && onSelectMode) {
      onSelectMode('90');
    } else if (type === 'multipliers-15' && onSelectMode) {
      onSelectMode('75');
    }
  };
  // Columns config: X1, X1, X2, X2, X3, X4 (matching the multipliers on the column headers)
  const initialData: BingoSheetData = useMemo(() => {
    const colConfigs = [
      { multiplier: 1, hasDivider: true },
      { multiplier: 1, hasDivider: false },
      { multiplier: 2, hasDivider: false },
      { multiplier: 2, hasDivider: false },
      { multiplier: 3, hasDivider: false },
      { multiplier: 4, hasDivider: false },
    ];

    const columns: BingoSheetColumn[] = colConfigs.map((cfg, idx) => {
      const colNum = idx + 1;
      const title = `X${cfg.multiplier}`;
      const cells: BingoSheetCell[] = [];

      for (let r = 1; r <= 15; r++) {
        cells.push({
          rowNumber: r,
          playerId: undefined,
          playerName: undefined,
          color: undefined,
        });
      }

      return {
        id: `col-${colNum}`,
        colNumber: colNum,
        title,
        multiplier: cfg.multiplier,
        hasRedDividerRight: cfg.hasDivider,
        columnPrice: cfg.multiplier * 0.10,
        columnPrize: cfg.multiplier * 1.35,
        columnTernaPrize: cfg.multiplier * 0.50,
        columnAmboPrize: cfg.multiplier * 0.25,
        cells,
      };
    });

    // Try restoring from IndexedDB-backed safeStorage if existing, otherwise return clean blank sheet
    if (typeof window !== 'undefined') {
      try {
        const savedRaw = safeGetItem(STORAGE_KEY);
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          const baseCost = parsed.baseCost ?? 0.10;
          const basePrize = parsed.basePrize ?? 1.35;
          const ternaEnabled = Boolean(parsed.ternaEnabled);
          const baseTernaPrize = parsed.baseTernaPrize ?? 0.50;
          const amboEnabled = Boolean(parsed.amboEnabled);
          const baseAmboPrize = parsed.baseAmboPrize ?? 0.25;
          const bingoEnabled = parsed.bingoEnabled !== false;

          const migratedColumns = (parsed.columns || columns).map((c: Partial<BingoSheetColumn>, idx: number) => {
            const mult =
              typeof c.multiplier === 'number'
                ? c.multiplier
                : c.title?.startsWith('X')
                ? parseInt(c.title.replace('X', ''), 10) || 1
                : idx < 2 ? 1 : idx < 4 ? 2 : 3;

            return {
              id: c.id || `col-${idx + 1}`,
              colNumber: c.colNumber || idx + 1,
              title: `X${mult}`,
              multiplier: mult,
              hasRedDividerRight: Boolean(c.hasRedDividerRight),
              columnPrice: c.columnPrice ?? mult * baseCost,
              columnPrize: c.columnPrize ?? mult * basePrize,
              columnTernaPrize: c.columnTernaPrize ?? mult * baseTernaPrize,
              columnAmboPrize: c.columnAmboPrize ?? mult * baseAmboPrize,
              cells: c.cells || [],
            };
          });

          return {
            title: (parsed.title && parsed.title !== 'PLANILLA OFICIAL') ? parsed.title : 'BIENVENIDOS A LA FAMILIA TEOO',
            subtitle: parsed.subtitle || 'Ronda de Juego por Columnas y Multiplicadores',
            hostName: parsed.hostName || '',
            hostPhone: parsed.hostPhone || '',
            columnPrice: baseCost,
            baseCost,
            basePrize,
            bingoEnabled,
            ternaEnabled,
            baseTernaPrize,
            amboEnabled,
            baseAmboPrize,
            currency: '',
            totalRows: parsed.totalRows || 15,
            rowMultipliers: {},
            columns: migratedColumns,
            players: parsed.players || [],
            background: parsed.background || {
              enabled: false,
              presetId: 'bingo-watermark',
              url: SHEET_BACKGROUND_PRESETS[0].svgDataUri,
              opacity: 0.18,
              brightness: 0.92,
              fit: 'tile',
            },
          };
        }
      } catch (e) {
        console.error('Failed to load saved sheet', e);
      }
    }

    return {
      title: 'BIENVENIDOS A LA FAMILIA TEOO',
      subtitle: 'Ronda de Juego por Columnas y Multiplicadores',
      hostName: '',
      hostPhone: '',
      columnPrice: 0.10,
      baseCost: 0.10,
      basePrize: 1.35,
      bingoEnabled: true,
      ternaEnabled: false,
      baseTernaPrize: 0.50,
      amboEnabled: false,
      baseAmboPrize: 0.25,
      rowMultipliers: {},
      currency: '',
      totalRows: 15,
      columns,
      players: [],
      background: {
        enabled: false,
        presetId: 'bingo-watermark',
        url: SHEET_BACKGROUND_PRESETS[0].svgDataUri,
        opacity: 0.18,
        brightness: 0.92,
        fit: 'tile',
      },
    };
  }, []);

  const [sheet, setSheet] = useState<BingoSheetData>(initialData);
  const sheetRef = useRef<BingoSheetData>(sheet);
  sheetRef.current = sheet;

  // Persistent cumulative winnings across partidas for players (IndexedDB-backed)
  const [playerCumulativeWinnings, setPlayerCumulativeWinnings] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeGetItem('bingo_player_cumulative_winnings_v2');
        return saved ? JSON.parse(saved) : {};
      } catch (err) {
        console.warn('Error reading bingo_player_cumulative_winnings_v2:', err);
        return {};
      }
    }
    return {};
  });

  // Persistent cumulative debts across partidas for players (IndexedDB-backed)
  const [playerCumulativeDebt, setPlayerCumulativeDebt] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeGetItem('bingo_player_cumulative_debt_v2');
        return saved ? JSON.parse(saved) : {};
      } catch (err) {
        console.warn('Error reading bingo_player_cumulative_debt_v2:', err);
        return {};
      }
    }
    return {};
  });

  // Persistent payout offsets (IndexedDB-backed)
  const [playerPayoutOffsets, setPlayerPayoutOffsets] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = safeGetItem('bingo_player_payout_offsets_v1');
        return saved ? JSON.parse(saved) : {};
      } catch (err) {
        console.warn('Error reading bingo_player_payout_offsets_v1:', err);
        return {};
      }
    }
    return {};
  });

  // Hydrate sheet and player balances if IndexedDB KV store finishes async hydration on initial boot
  useEffect(() => {
    const handleIdbHydrated = () => {
      try {
        const savedSheetRaw = safeGetItem(STORAGE_KEY);
        if (savedSheetRaw && !hasAssignedCells75(sheetRef.current) && (sheetRef.current?.players?.length || 0) === 0) {
          const parsed = JSON.parse(savedSheetRaw);
          if (parsed && Array.isArray(parsed.columns)) {
            setSheet((prev) => ({
              ...prev,
              ...parsed,
              columns: parsed.columns || prev.columns,
              players: parsed.players || prev.players,
            }));
          }
        }
        const savedWonRaw = safeGetItem('bingo_player_cumulative_winnings_v2');
        if (savedWonRaw) {
          setPlayerCumulativeWinnings((prev) => (Object.keys(prev).length === 0 ? JSON.parse(savedWonRaw) : prev));
        }
        const savedDebtRaw = safeGetItem('bingo_player_cumulative_debt_v2');
        if (savedDebtRaw) {
          setPlayerCumulativeDebt((prev) => (Object.keys(prev).length === 0 ? JSON.parse(savedDebtRaw) : prev));
        }
        const savedOffsetRaw = safeGetItem('bingo_player_payout_offsets_v1');
        if (savedOffsetRaw) {
          setPlayerPayoutOffsets((prev) => (Object.keys(prev).length === 0 ? JSON.parse(savedOffsetRaw) : prev));
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('bingo_indexeddb_kv_hydrated', handleIdbHydrated);
    return () => window.removeEventListener('bingo_indexeddb_kv_hydrated', handleIdbHydrated);
  }, []);

  // Modal to edit/adjust a player's balance
  const [editingPlayerBalance, setEditingPlayerBalance] = useState<{
    id: string;
    name: string;
    currentGano: number;
    currentDebe: number;
  } | null>(null);
  const [manualGanoStr, setManualGanoStr] = useState<string>('');
  const [manualDebeStr, setManualDebeStr] = useState<string>('');

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [newPlayerName, setNewPlayerName] = useState<string>('');
  const [newPlayerColor, setNewPlayerColor] = useState<string>(PRESET_COLORS[0].hex);
  const [newPlayerTextColor, setNewPlayerTextColor] = useState<string>(FLUORESCENT_TEXT_COLORS[0].hex);
  const [showNotification, setShowNotification] = useState<string | null>(null);

  // Confirmation modal for clearing the carton
  const [showClearConfirmModal, setShowClearConfirmModal] = useState<boolean>(false);

  // Manual free-text inputs for Base Rates (allows unrestricted typing: decimals, commas, clearing)
  const [manualCostStr, setManualCostStr] = useState<string>(() => (sheet.baseCost ?? 0.10).toString());
  const [manualPrizeStr, setManualPrizeStr] = useState<string>(() => (sheet.basePrize ?? 1.35).toString());
  const ternaEnabled = Boolean(sheet.ternaEnabled);
  const [manualTernaStr, setManualTernaStr] = useState<string>(() => (sheet.baseTernaPrize ?? 0.50).toString());
  const amboEnabled = Boolean(sheet.amboEnabled);
  const [manualAmboStr, setManualAmboStr] = useState<string>(() => (sheet.baseAmboPrize ?? 0.25).toString());

  // Synchronize input strings if base rates are updated externally (e.g. preset or load)
  useEffect(() => {
    const target = sheet.baseCost ?? 0.10;
    setManualCostStr((prev) => {
      const parsed = parseFloat(prev.replace(',', '.'));
      return isNaN(parsed) || Math.abs(parsed - target) > 0.0001 ? target.toString() : prev;
    });
  }, [sheet.baseCost]);

  useEffect(() => {
    const target = sheet.basePrize ?? 1.35;
    setManualPrizeStr((prev) => {
      const parsed = parseFloat(prev.replace(',', '.'));
      return isNaN(parsed) || Math.abs(parsed - target) > 0.0001 ? target.toString() : prev;
    });
  }, [sheet.basePrize]);

  useEffect(() => {
    const target = sheet.baseTernaPrize ?? 0.50;
    setManualTernaStr((prev) => {
      const parsed = parseFloat(prev.replace(',', '.'));
      return isNaN(parsed) || Math.abs(parsed - target) > 0.0001 ? target.toString() : prev;
    });
  }, [sheet.baseTernaPrize]);

  useEffect(() => {
    const target = sheet.baseAmboPrize ?? 0.25;
    setManualAmboStr((prev) => {
      const parsed = parseFloat(prev.replace(',', '.'));
      return isNaN(parsed) || Math.abs(parsed - target) > 0.0001 ? target.toString() : prev;
    });
  }, [sheet.baseAmboPrize]);

  // Column being individually edited in modal
  const [editingColumnIndex, setEditingColumnIndex] = useState<number | null>(null);

  // Active tab in sidebar for clean navigation (default to players so user can start adding right away)
  const [sidebarTab, setSidebarTab] = useState<'players' | 'background' | 'columns' | 'rates'>('players');

  // Active shift line counter for the current operator
  const [activeShiftLines, setActiveShiftLines] = useState<number>(() =>
    getOperatorActiveLines(currentUser?.id, currentUser?.name)
  );

  useEffect(() => {
    setActiveShiftLines(getOperatorActiveLines(currentUser?.id, currentUser?.name));
    const handleShiftUpdated = () => {
      setActiveShiftLines(getOperatorActiveLines(currentUser?.id, currentUser?.name));
    };
    window.addEventListener('bingo_operator_shift_updated', handleShiftUpdated);
    window.addEventListener('bingo_saved_games_updated', handleShiftUpdated);
    window.addEventListener('storage', handleShiftUpdated);
    return () => {
      window.removeEventListener('bingo_operator_shift_updated', handleShiftUpdated);
      window.removeEventListener('bingo_saved_games_updated', handleShiftUpdated);
      window.removeEventListener('storage', handleShiftUpdated);
    };
  }, [currentUser?.id, currentUser?.name]);

  // Auto-save to localStorage is handled below with playerSummaryList and customSeqEntries
  const notifyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (notifyTimeoutRef.current) {
        clearTimeout(notifyTimeoutRef.current);
      }
    };
  }, []);

  const notify = useCallback((msg: string) => {
    setShowNotification(msg);
    if (notifyTimeoutRef.current) {
      clearTimeout(notifyTimeoutRef.current);
    }
    notifyTimeoutRef.current = setTimeout(() => {
      setShowNotification(null);
      notifyTimeoutRef.current = null;
    }, 3000);
  }, []);

  // Push snapshot of current columns into undo history (capped at 4 moves)
  const pushUndoSnapshot = useCallback((currentCols?: BingoSheetColumn[]) => {
    setSheet((currentSheet) => {
      const source = currentCols || currentSheet.columns;
      if (!source) return currentSheet;
      const snapshot = source.map((col) => ({
        ...col,
        cells: col.cells.map((c) => ({ ...c })),
      }));
      setSheetUndoStack((prev) => [snapshot, ...prev].slice(0, 4));
      return currentSheet;
    });
  }, []);

  // Undo up to 4 actions
  const handleUndo = useCallback(() => {
    if (sheetUndoStack.length === 0) {
      notify('No hay movimientos en el historial para deshacer (máximo 4)');
      return;
    }
    const [previousCols, ...remainingStack] = sheetUndoStack;
    setSheetUndoStack(remainingStack);
    setSheet((prev) => ({
      ...prev,
      columns: previousCols,
    }));
    notify(`Acción deshecha. Movimientos restantes: ${remainingStack.length}/4`);
  }, [sheetUndoStack, notify]);

  // Keyboard shortcut listener for Ctrl+Z / Cmd+Z to undo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea') return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo]);

  // Show previous game direct results
  const handleShowPreviousGameResults = () => {
    const prevItem = getPreviousGameResultItem();
    if (prevItem) {
      if (onOpenGameSnapshot) {
        onOpenGameSnapshot(prevItem);
      } else {
        setDirectPreviousGameItem(prevItem);
      }
    } else {
      notify('Aún no hay una partida anterior registrada para mostrar');
    }
  };

  // Objectives active state (strictly synchronized with bolillero toggles)
  const isBingoActive = Boolean(gameObjectives ? gameObjectives.bingo : (sheet.bingoEnabled !== false));
  const isTernaActive = Boolean(gameObjectives ? gameObjectives.terna : sheet.ternaEnabled);
  const isAmboActive = Boolean(gameObjectives ? gameObjectives.ambo : sheet.amboEnabled);
  const activeSeqColsCount = (isAmboActive ? 1 : 0) + (isTernaActive ? 1 : 0) + (isBingoActive ? 1 : 0);
  const seqColWidth = activeSeqColsCount === 3 ? 86 : activeSeqColsCount === 2 ? 64 : 46;
  const seqGridColsClass =
    activeSeqColsCount === 3
      ? 'grid-cols-3'
      : activeSeqColsCount === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  // Find currently active player for brush painting
  const activePlayer = useMemo(() => {
    return sheet.players.find((p) => p.id === selectedPlayerId) || null;
  }, [sheet.players, selectedPlayerId]);

  // Set of players whose payment has been marked as confirmed (paid: true)
  const paidPlayerIds = useMemo(() => {
    return new Set(sheet.players.filter((p) => p.paid).map((p) => p.id));
  }, [sheet.players]);

  const paidPlayerNames = useMemo(() => {
    return new Set(
      sheet.players
        .filter((p) => p.paid)
        .map((p) => p.name.toLowerCase().trim())
    );
  }, [sheet.players]);

  // Active winning rows selected for prize calculation
  const [activeWinningRow, setActiveWinningRow] = useState<number | null>(null);
  const [activeTernaRow, setActiveTernaRow] = useState<number | null>(null);
  const [activeAmboRow, setActiveAmboRow] = useState<number | null>(null);

  // Reference to latest playerSummaryList so event handlers always read exact live GANO and DEBE
  const playerSummaryListRef = useRef<
    Array<{
      id: string;
      name: string;
      rawCurrentWon: number;
      totalGano: number;
      debe: number;
      total: number;
    }>
  >([]);

  // Clean slate listener when starting a new game: save snapshot for "Mismos" feature before wiping
  useEffect(() => {
    interface ResetSheetEventDetail {
      keepPlayers?: boolean;
      keepSequence?: boolean;
      keepBalances?: boolean;
      winningRow?: number;
      ternaRow?: number;
      amboRow?: number;
    }

    const handleResetEvent = (evt: Event) => {
      const e = evt as CustomEvent<ResetSheetEventDetail>;
      // Save snapshot of current sheet into previous game storage before wiping
      if (sheetRef.current) {
        savePreviousGameSheet75(sheetRef.current, currentUser);
      }

      const keepPlayers = e?.detail?.keepPlayers ?? true;
      const keepSequence = e?.detail?.keepSequence ?? true;
      const keepBalances = e?.detail?.keepBalances ?? true;

      // Handle sequence reset if operator chose to clear
      if (!keepSequence) {
        setCustomSeqEntries({});
        safeRemoveItem('bingo_sheet_custom_sequence');
        if (currentUser) {
          safeRemoveItem(getOperatorStorageKey('bingo_sheet_custom_sequence', currentUser));
        }
      }

      // Handle player balances: if keepBalances is false, reset all to 0
      if (!keepBalances) {
        setPlayerCumulativeWinnings({});
        setPlayerCumulativeDebt({});
        setPlayerPayoutOffsets({});
        safeRemoveItem('bingo_player_cumulative_winnings_v2');
        safeRemoveItem('bingo_player_cumulative_debt_v2');
        safeRemoveItem('bingo_player_payout_offsets_v1');
      } else {
        // Consolidate exact current GANO (totalGano) and DEBE (debe) for every active player into cumulative state
        // If a player's GANO was NOT marked as paid (totalGano > 0), it carries over into the next game's GANO.
        // If a player's GANO WAS marked as paid (totalGano === 0), it stays 0.00 in the next game.
        const currentSummaries = playerSummaryListRef.current || [];

        setPlayerCumulativeWinnings((prev) => {
          const updated = { ...prev };
          currentSummaries.forEach((p) => {
            const cKey = getCanonicalPlayerKey(p.id, p.name);
            const pNameKey = p.name.toLowerCase().trim();
            updated[cKey] = p.totalGano;
            updated[p.id] = p.totalGano;
            updated[pNameKey] = p.totalGano;
            updated[p.name] = p.totalGano;
          });
          safeSetItem('bingo_player_cumulative_winnings_v2', JSON.stringify(updated));
          return updated;
        });

        setPlayerCumulativeDebt((prev) => {
          const updated = { ...prev };
          currentSummaries.forEach((p) => {
            const cKey = getCanonicalPlayerKey(p.id, p.name);
            const pNameKey = p.name.toLowerCase().trim();
            updated[cKey] = p.debe;
            updated[p.id] = p.debe;
            updated[pNameKey] = p.debe;
            updated[p.name] = p.debe;
          });
          safeSetItem('bingo_player_cumulative_debt_v2', JSON.stringify(updated));
          return updated;
        });
      }

      setPlayerPayoutOffsets({});
      safeRemoveItem('bingo_player_payout_offsets_v1');

      setActiveWinningRow(null);
      setActiveTernaRow(null);
      setActiveAmboRow(null);
      setManualBingoBall(null);
      setManualTernaBall(null);
      setManualAmboBall(null);
      setIsWinningBannerDismissed(false);

      if (!keepPlayers) {
        setSheet((prev) => ({
          ...prev,
          players: [],
          columns: prev.columns.map((col) => ({
            ...col,
            cells: col.cells.map((cell) => ({
              ...cell,
              playerId: undefined,
              playerName: undefined,
              color: undefined,
              isPaid: false,
            })),
          })),
        }));
      } else {
        // Clear cells on the board for the new game, but PRESERVE all registered players in sheet.players!
        setSheet((prev) => ({
          ...prev,
          players: prev.players.map((p) => ({ ...p, paid: false })),
          columns: prev.columns.map((col) => ({
            ...col,
            cells: col.cells.map((cell) => ({
              ...cell,
              playerId: undefined,
              playerName: undefined,
              color: undefined,
              isPaid: false,
            })),
          })),
        }));
      }
    };

    window.addEventListener('bingo_reset_sheet_for_new_game', handleResetEvent);
    return () => {
      window.removeEventListener('bingo_reset_sheet_for_new_game', handleResetEvent);
    };
  }, [
    activeWinningRow,
    activeTernaRow,
    activeAmboRow,
    completedRowLeaders,
    paidPlayerIds,
    paidPlayerNames,
    currentUser,
    gameObjectives,
    currentMatchTernaRow,
    currentMatchAmboRow,
  ]);

  // Helper to calculate cell cost based on column multiplier
  const getCellCost = useCallback(
    (col: BingoSheetColumn): number => {
      if (col.columnPrice !== undefined) return col.columnPrice;
      const mult = col.multiplier || 1;
      return mult * (sheet.baseCost ?? 0.10);
    },
    [sheet.baseCost]
  );

  // Helper to calculate cell potential prize based on column multiplier
  const getCellPrize = useCallback(
    (col: BingoSheetColumn): number => {
      if (col.columnPrize !== undefined) return col.columnPrize;
      const mult = col.multiplier || 1;
      return mult * (sheet.basePrize ?? 1.35);
    },
    [sheet.basePrize]
  );

  // Statistics calculation based on column multipliers
  const stats = useMemo(() => {
    let totalCells = 0;
    let filledCells = 0;
    let totalRecaudado = 0; // Sum of costs of occupied cells
    let totalRecaudacionPosible = 0; // Sum of costs of all cells in sheet

    const playerCounts: Record<string, number> = {};
    const playerCosts: Record<string, number> = {};
    const playerMultipliers: Record<string, Record<number, number>> = {};

    sheet.columns.forEach((col) => {
      const cellCost = getCellCost(col);
      const mult = col.multiplier || 1;

      col.cells.forEach((cell) => {
        totalCells++;
        totalRecaudacionPosible += cellCost;

        if (cell.playerName || cell.playerId) {
          filledCells++;
          totalRecaudado += cellCost;

          const pKey = cell.playerId || cell.playerName || 'anon';
          playerCounts[pKey] = (playerCounts[pKey] || 0) + 1;
          playerCosts[pKey] = (playerCosts[pKey] || 0) + cellCost;

          if (!playerMultipliers[pKey]) playerMultipliers[pKey] = {};
          playerMultipliers[pKey][mult] = (playerMultipliers[pKey][mult] || 0) + 1;
        }
      });
    });

    // Check full columns count
    const fullColumnsCount = sheet.columns.filter((c) =>
      c.cells.every((cell) => cell.playerName || cell.playerId)
    ).length;

    // Total prizes for all columns if all pay out
    const totalPotentialPrizes = sheet.columns.reduce((acc, c) => acc + getCellPrize(c), 0);

    return {
      totalColumns: sheet.columns.length,
      totalCells,
      filledCells,
      emptyCells: totalCells - filledCells,
      fullColumnsCount,
      totalRecaudado,
      totalRecaudacionPosible,
      totalPotentialPrizes,
      playerCounts,
      playerCosts,
      playerMultipliers,
    };
  }, [sheet, getCellCost, getCellPrize]);

  // Conteo exacto de Líneas de la planilla: suma del valor (multiplicador) de cada columna abierta
  // Por ejemplo: 4 columnas que valen X2 todas = 8 líneas
  const totalLineas = useMemo(() => {
    if (!sheet.columns || sheet.columns.length === 0) return 0;
    return sheet.columns.reduce((sum, col) => sum + (Number(col.multiplier) || 1), 0);
  }, [sheet.columns]);

  // Unique list of all active players (registered in sheet.players + assigned to any cells)
  const allActivePlayers = useMemo(() => {
    const map = new Map<string, BingoSheetPlayer>();
    // 1. Players explicitly in sheet.players
    sheet.players.forEach((p) => {
      map.set(p.id, p);
    });
    // 2. Any cell with player info not in sheet.players
    sheet.columns.forEach((col) => {
      col.cells.forEach((cell) => {
        if (cell.playerId && !map.has(cell.playerId)) {
          map.set(cell.playerId, {
            id: cell.playerId,
            name: cell.playerName || 'Jugador',
            color: cell.color || '#fed7aa',
            textColor: cell.textColor || '#000000',
            paid: false,
          });
        } else if (cell.playerName && !Array.from(map.values()).some((p) => p.name.toLowerCase() === cell.playerName!.toLowerCase())) {
          const newId = `p_${cell.playerName.toLowerCase().replace(/\s+/g, '_')}`;
          map.set(newId, {
            id: newId,
            name: cell.playerName,
            color: cell.color || '#fed7aa',
            textColor: cell.textColor || '#000000',
            paid: false,
          });
        }
      });
    });
    return Array.from(map.values());
  }, [sheet.players, sheet.columns]);

  // Full Financial Summary per Player: NOMBRE, GANO, DEBE, TOTAL (Independiente de las columnas de la planilla)
  const playerSummaryList = useMemo(() => {
    const isBingoActive = gameObjectives ? gameObjectives.bingo : (sheet.bingoEnabled !== false);
    const isTernaActive = gameObjectives ? gameObjectives.terna : Boolean(sheet.ternaEnabled);
    const isAmboActive = gameObjectives ? gameObjectives.ambo : Boolean(sheet.amboEnabled);

    const targetWinningRow = isBingoActive
      ? activeWinningRow !== null
        ? activeWinningRow
        : completedRowLeaders && completedRowLeaders.length > 0
        ? completedRowLeaders[completedRowLeaders.length - 1]
        : null
      : null;

    const targetTernaRow = isTernaActive
      ? activeTernaRow !== null
        ? activeTernaRow
        : currentMatchTernaRow !== null && currentMatchTernaRow !== undefined
        ? currentMatchTernaRow
        : null
      : null;

    const targetAmboRow = isAmboActive
      ? activeAmboRow !== null
        ? activeAmboRow
        : currentMatchAmboRow !== null && currentMatchAmboRow !== undefined
        ? currentMatchAmboRow
        : null
      : null;

    const getCanonicalKey = (id?: string, name?: string): string => {
      if (name && name.trim()) return name.trim().toLowerCase();
      if (id && id.trim()) return id.trim().toLowerCase();
      return 'anon';
    };

    // Calculate current round prizes won in target winning row, terna row, and ambo row per player
    const currentRoundWinnings: Record<string, number> = {};
    const currentRoundBingoWon: Record<string, number> = {};
    const currentRoundTernaWon: Record<string, number> = {};
    const currentRoundAmboWon: Record<string, number> = {};
    const bingoWinnerKeys = new Set<string>();
    const ternaWinnerKeys = new Set<string>();
    const amboWinnerKeys = new Set<string>();

    const recordPrize = (cell: BingoSheetCell | undefined, prizeAmount: number, type: 'bingo' | 'terna' | 'ambo') => {
      if (!cell || (!cell.playerId && !cell.playerName) || prizeAmount <= 0) return;
      const cKey = getCanonicalKey(cell.playerId, cell.playerName);
      currentRoundWinnings[cKey] = (currentRoundWinnings[cKey] || 0) + prizeAmount;

      if (type === 'bingo') {
        currentRoundBingoWon[cKey] = (currentRoundBingoWon[cKey] || 0) + prizeAmount;
        bingoWinnerKeys.add(cKey);
        if (cell.playerId) bingoWinnerKeys.add(cell.playerId);
        if (cell.playerName) bingoWinnerKeys.add(cell.playerName.toLowerCase().trim());
      } else if (type === 'terna') {
        currentRoundTernaWon[cKey] = (currentRoundTernaWon[cKey] || 0) + prizeAmount;
        ternaWinnerKeys.add(cKey);
        if (cell.playerId) ternaWinnerKeys.add(cell.playerId);
        if (cell.playerName) ternaWinnerKeys.add(cell.playerName.toLowerCase().trim());
      } else if (type === 'ambo') {
        currentRoundAmboWon[cKey] = (currentRoundAmboWon[cKey] || 0) + prizeAmount;
        amboWinnerKeys.add(cKey);
        if (cell.playerId) amboWinnerKeys.add(cell.playerId);
        if (cell.playerName) amboWinnerKeys.add(cell.playerName.toLowerCase().trim());
      }
    };

    sheet.columns.forEach((col) => {
      const mult = col.multiplier || 1;

      // 1. Bingo Prize
      if (targetWinningRow !== null) {
        const colPrize =
          col.columnPrize !== undefined ? col.columnPrize : mult * (sheet.basePrize ?? 1.35);
        const cell = col.cells[targetWinningRow - 1];
        recordPrize(cell, colPrize, 'bingo');
      }

      // 2. Terna Prize (Automatically calculated and added to GANO)
      if (targetTernaRow !== null) {
        const colTernaPrize =
          col.columnTernaPrize !== undefined ? col.columnTernaPrize : mult * (sheet.baseTernaPrize ?? 0.50);
        const cell = col.cells[targetTernaRow - 1];
        recordPrize(cell, colTernaPrize, 'terna');
      }

      // 3. Ambo Prize (Automatically calculated and added to GANO)
      if (targetAmboRow !== null) {
        const colAmboPrize =
          col.columnAmboPrize !== undefined ? col.columnAmboPrize : mult * (sheet.baseAmboPrize ?? 0.25);
        const cell = col.cells[targetAmboRow - 1];
        recordPrize(cell, colAmboPrize, 'ambo');
      }
    });

    return allActivePlayers.map((player) => {
      const cKey = getCanonicalKey(player.id, player.name);
      const pKey = player.id;
      const pNameKey = player.name.toLowerCase().trim();

      const prevWon =
        (playerCumulativeWinnings[cKey] !== undefined ? playerCumulativeWinnings[cKey] : 0) ||
        (pKey && playerCumulativeWinnings[pKey] !== undefined ? playerCumulativeWinnings[pKey] : 0) ||
        (playerCumulativeWinnings[pNameKey] !== undefined ? playerCumulativeWinnings[pNameKey] : 0) ||
        (playerCumulativeWinnings[player.name] !== undefined ? playerCumulativeWinnings[player.name] : 0) ||
        0;

      const payoutOffset =
        (playerPayoutOffsets[cKey] !== undefined ? playerPayoutOffsets[cKey] : 0) ||
        (pKey && playerPayoutOffsets[pKey] !== undefined ? playerPayoutOffsets[pKey] : 0) ||
        (playerPayoutOffsets[pNameKey] !== undefined ? playerPayoutOffsets[pNameKey] : 0) ||
        (playerPayoutOffsets[player.name] !== undefined ? playerPayoutOffsets[player.name] : 0) ||
        0;

      const rawCurWon = currentRoundWinnings[cKey] || 0;
      const curWon = Math.max(0, rawCurWon - payoutOffset);
      const totalGano = Math.max(0, prevWon + curWon);

      const prevDebt =
        (playerCumulativeDebt[cKey] !== undefined ? playerCumulativeDebt[cKey] : 0) ||
        (pKey && playerCumulativeDebt[pKey] !== undefined ? playerCumulativeDebt[pKey] : 0) ||
        (playerCumulativeDebt[pNameKey] !== undefined ? playerCumulativeDebt[pNameKey] : 0) ||
        (playerCumulativeDebt[player.name] !== undefined ? playerCumulativeDebt[player.name] : 0) ||
        0;

      let unpaidCost = 0;
      let totalAssignedCells = 0;
      let unpaidCellsCount = 0;

      sheet.columns.forEach((col) => {
        const mult = col.multiplier || 1;
        const cellCost = col.columnPrice !== undefined ? col.columnPrice : mult * (sheet.baseCost ?? 0.10);
        col.cells.forEach((cell) => {
          const isMine =
            (cell.playerId && (cell.playerId === player.id || cell.playerId === pKey)) ||
            (cell.playerName && cell.playerName.toLowerCase().trim() === pNameKey);
          if (isMine) {
            totalAssignedCells++;
            if (!cell.isPaid) {
              unpaidCellsCount++;
              unpaidCost += cellCost;
            }
          }
        });
      });

      const curDebt = Math.round(unpaidCost * 100) / 100;
      const totalDebe = Math.round((prevDebt + curDebt) * 100) / 100;

      const total = Math.round((totalGano - totalDebe) * 100) / 100;

      const isBingoWinner = bingoWinnerKeys.has(cKey) || (pKey ? bingoWinnerKeys.has(pKey) : false) || bingoWinnerKeys.has(pNameKey);
      const isTernaWinner = ternaWinnerKeys.has(cKey) || (pKey ? ternaWinnerKeys.has(pKey) : false) || ternaWinnerKeys.has(pNameKey);
      const isAmboWinner = amboWinnerKeys.has(cKey) || (pKey ? amboWinnerKeys.has(pKey) : false) || amboWinnerKeys.has(pNameKey);

      return {
        id: player.id,
        name: player.name,
        color: player.color,
        textColor: player.textColor || '#000000',
        paid: totalAssignedCells > 0 ? unpaidCellsCount === 0 : Boolean(player.paid),
        previousWon: prevWon,
        rawCurrentWon: rawCurWon,
        currentWon: curWon,
        currentBingoWon: currentRoundBingoWon[cKey] || 0,
        currentTernaWon: currentRoundTernaWon[cKey] || 0,
        currentAmboWon: currentRoundAmboWon[cKey] || 0,
        totalGano,
        previousDebt: prevDebt,
        currentDebt: curDebt,
        debe: totalDebe,
        total,
        isBingoWinner,
        isTernaWinner,
        isAmboWinner,
      };
    });
  }, [
    allActivePlayers,
    activeWinningRow,
    activeTernaRow,
    activeAmboRow,
    completedRowLeaders,
    currentMatchTernaRow,
    currentMatchAmboRow,
    gameObjectives,
    sheet.columns,
    sheet.basePrize,
    sheet.baseTernaPrize,
    sheet.baseAmboPrize,
    sheet.bingoEnabled,
    sheet.ternaEnabled,
    sheet.amboEnabled,
    stats.playerCosts,
    playerCumulativeWinnings,
    playerCumulativeDebt,
    playerPayoutOffsets,
  ]);

  playerSummaryListRef.current = playerSummaryList;

  // Persist full sheet snapshot including player summaries and custom sequence
  useEffect(() => {
    try {
      const summaryPayload = playerSummaryList.map((p) => ({
        id: p.id,
        name: p.name,
        totalGano: p.totalGano,
        debe: p.debe,
        total: p.total,
        color: p.color,
        paid: p.paid,
      }));
      const fullSnapshot: BingoSheetData = {
        ...sheet,
        playerSummaryList: summaryPayload,
        customSeqEntries,
      };
      safeSetItem(STORAGE_KEY, JSON.stringify(fullSnapshot));
    } catch (e) {
      console.error(e);
    }
  }, [sheet, playerSummaryList, customSeqEntries]);

  // Handle cell click (assign player or clear)
  const handleCellClick = (colIndex: number, rowIndex: number) => {
    // Protección: una casilla ocupada solo se puede quitar con el marcador de SU jugador activo.
    // Así no se le quita por error una casilla a otro jugador mientras se anota a alguien.
    const clicked = sheet.columns[colIndex]?.cells[rowIndex];
    if (clicked && (clicked.playerId || clicked.playerName)) {
      const ownerName = (clicked.playerName || 'otro jugador').toUpperCase();
      const isActiveOwner =
        Boolean(activePlayer) &&
        (clicked.playerId === activePlayer!.id ||
          Boolean(clicked.playerName && clicked.playerName.toLowerCase().trim() === activePlayer!.name.toLowerCase().trim()));
      if (!isActiveOwner) {
        notify(
          activePlayer
            ? `Esa casilla es de ${ownerName}. Para quitarla, selecciona a ${ownerName}.`
            : `Para quitar esa casilla, selecciona primero a ${ownerName}.`
        );
        return;
      }
    }
    pushUndoSnapshot();
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      const targetCol = { ...newColumns[colIndex] };
      const newCells = [...targetCol.cells];
      const currentCell = newCells[rowIndex];

      let updatedPlayers = prev.players;

      if (activePlayer) {
        // If already assigned to this player, toggle off (clear)
        if (
          currentCell.playerId === activePlayer.id ||
          Boolean(currentCell.playerName && currentCell.playerName.toLowerCase().trim() === activePlayer.name.toLowerCase().trim())
        ) {
          newCells[rowIndex] = {
            ...currentCell,
            playerId: undefined,
            playerName: undefined,
            color: undefined,
            isPaid: false,
          };
        } else {
          // Assign active player (newly added cells start as unpaid: isPaid: false)
          newCells[rowIndex] = {
            ...currentCell,
            playerId: activePlayer.id,
            playerName: activePlayer.name,
            color: activePlayer.color,
            textColor: activePlayer.textColor || '#000000',
            isPaid: false,
          };

          // Player now has a new unpaid cell, so they remain/become with pending debt until marked paid again
          updatedPlayers = prev.players.map((p) =>
            p.id === activePlayer.id || p.name.toLowerCase().trim() === activePlayer.name.toLowerCase().trim()
              ? { ...p, paid: false }
              : p
          );
        }
      } else {
        // No player selected
        if (currentCell.playerName || currentCell.playerId) {
          newCells[rowIndex] = {
            ...currentCell,
            playerId: undefined,
            playerName: undefined,
            color: undefined,
            isPaid: false,
          };
        } else {
          notify('Agrega o selecciona un jugador en la pestaña "Jugadores" para asignar esta casilla');
        }
      }

      targetCol.cells = newCells;
      newColumns[colIndex] = targetCol;
      return { ...prev, columns: newColumns, players: updatedPlayers };
    });
  };

  // Toggle individual cell payment status (e.g. clicking the circled number)
  const handleToggleCellPaid = (colIndex: number, rowIndex: number) => {
    const clicked = sheet.columns[colIndex]?.cells[rowIndex];
    if (
      activePlayer &&
      clicked &&
      (clicked.playerId || clicked.playerName) &&
      clicked.playerId !== activePlayer.id &&
      !(clicked.playerName && clicked.playerName.toLowerCase().trim() === activePlayer.name.toLowerCase().trim())
    ) {
      notify(`Esa casilla es de ${(clicked.playerName || 'otro jugador').toUpperCase()}. Selecciónalo para cambiar su pago.`);
      return;
    }
    pushUndoSnapshot();
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      const targetCol = { ...newColumns[colIndex] };
      const newCells = [...targetCol.cells];
      const targetCell = newCells[rowIndex];
      if (!targetCell || (!targetCell.playerId && !targetCell.playerName)) return prev;

      const newPaid = !Boolean(targetCell.isPaid);
      newCells[rowIndex] = {
        ...targetCell,
        isPaid: newPaid,
      };
      targetCol.cells = newCells;
      newColumns[colIndex] = targetCol;

      const pId = targetCell.playerId;
      const pNameLower = targetCell.playerName ? targetCell.playerName.toLowerCase().trim() : '';

      let hasUnpaid = false;
      newColumns.forEach((col) => {
        col.cells.forEach((c) => {
          const isMine =
            (pId && c.playerId === pId) ||
            (pNameLower && c.playerName && c.playerName.toLowerCase().trim() === pNameLower);
          if (isMine && !c.isPaid) {
            hasUnpaid = true;
          }
        });
      });

      const updatedPlayers = prev.players.map((p) => {
        const isMatch =
          (pId && p.id === pId) ||
          (pNameLower && p.name.toLowerCase().trim() === pNameLower);
        return isMatch ? { ...p, paid: !hasUnpaid } : p;
      });

      return { ...prev, columns: newColumns, players: updatedPlayers };
    });
  };

  // Set multiplier for an individual column
  const handleSetColumnMultiplier = (colIndex: number, multiplier: number) => {
    const clamped = Math.max(1, multiplier);
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      newColumns[colIndex] = {
        ...newColumns[colIndex],
        multiplier: clamped,
        title: `X${clamped}`,
        columnPrice: clamped * prev.baseCost,
        columnPrize: clamped * prev.basePrize,
        columnTernaPrize: clamped * (prev.baseTernaPrize ?? 0.50),
        columnAmboPrize: clamped * (prev.baseAmboPrize ?? 0.25),
      };
      return { ...prev, columns: newColumns };
    });
    notify(`Columna ${colIndex + 1} configurada a X${clamped} (Valor: ${(clamped * sheet.baseCost).toFixed(2)})`);
  };

  // Cycle column multiplier (X1 -> X2 -> ... -> X10 -> X1)
  const handleCycleColumnMultiplier = (colIndex: number) => {
    const currentCol = sheet.columns[colIndex];
    const currentMult = currentCol.multiplier || 1;
    const nextMult = currentMult >= MAX_COLUMN_MULTIPLIER ? 1 : currentMult + 1;
    handleSetColumnMultiplier(colIndex, nextMult);
  };

  // Quick preset: Set all columns to a single multiplier
  const handleSetAllColumnsMultiplier = (multiplier: number) => {
    setSheet((prev) => ({
      ...prev,
      columns: prev.columns.map((col) => ({
        ...col,
        multiplier,
        title: `X${multiplier}`,
        columnPrice: multiplier * prev.baseCost,
        columnPrize: multiplier * prev.basePrize,
        columnTernaPrize: multiplier * (prev.baseTernaPrize ?? 0.50),
        columnAmboPrize: multiplier * (prev.baseAmboPrize ?? 0.25),
      })),
    }));
    notify(`Todas las columnas configuradas a X${multiplier}`);
  };

  // Quick preset: Set staircase multipliers (X1, X2, X3, X4, X5...)
  const handleSetStaircaseMultipliers = () => {
    setSheet((prev) => {
      const updated = prev.columns.map((col, idx) => {
        const mult = idx + 1;
        return {
          ...col,
          multiplier: mult,
          title: `X${mult}`,
          columnPrice: mult * prev.baseCost,
          columnPrize: mult * prev.basePrize,
          columnTernaPrize: mult * (prev.baseTernaPrize ?? 0.50),
          columnAmboPrize: mult * (prev.baseAmboPrize ?? 0.25),
        };
      });
      return { ...prev, columns: updated };
    });
    notify('Columnas configuradas escalonadas (X1, X2, X3, X4...)');
  };

  // Quick preset: Set pairs (X1, X1, X2, X2, X3, X3)
  const handleSetPairsMultipliers = () => {
    setSheet((prev) => {
      const updated = prev.columns.map((col, idx) => {
        const mult = Math.floor(idx / 2) + 1;
        return {
          ...col,
          multiplier: mult,
          title: `X${mult}`,
          columnPrice: mult * prev.baseCost,
          columnPrize: mult * prev.basePrize,
          columnTernaPrize: mult * (prev.baseTernaPrize ?? 0.50),
          columnAmboPrize: mult * (prev.baseAmboPrize ?? 0.25),
        };
      });
      return { ...prev, columns: updated };
    });
    notify('Columnas configuradas en pares (X1, X1, X2, X2...)');
  };

  // Update base rates and propagate to columns
  const handleUpdateBaseRates = (
    newCost: number,
    newPrize: number,
    newTernaPrize?: number,
    isTerna?: boolean,
    newAmboPrize?: number,
    isAmbo?: boolean,
    isBingo?: boolean
  ) => {
    const validCost = Math.max(0.01, newCost);
    const validPrize = Math.max(0, newPrize);
    const validTerna = Math.max(0, newTernaPrize !== undefined ? newTernaPrize : (sheet.baseTernaPrize ?? 0.50));
    const activeTerna = isTerna !== undefined ? isTerna : (sheet.ternaEnabled ?? false);
    const validAmbo = Math.max(0, newAmboPrize !== undefined ? newAmboPrize : (sheet.baseAmboPrize ?? 0.25));
    const activeAmbo = isAmbo !== undefined ? isAmbo : (sheet.amboEnabled ?? false);
    const activeBingo = isBingo !== undefined ? isBingo : (sheet.bingoEnabled ?? true);

    setSheet((prev) => ({
      ...prev,
      baseCost: validCost,
      basePrize: validPrize,
      baseTernaPrize: validTerna,
      ternaEnabled: activeTerna,
      baseAmboPrize: validAmbo,
      amboEnabled: activeAmbo,
      bingoEnabled: activeBingo,
      columnPrice: validCost,
      columns: prev.columns.map((col) => {
        const mult = col.multiplier || 1;
        return {
          ...col,
          columnPrice: mult * validCost,
          columnPrize: mult * validPrize,
          columnTernaPrize: mult * validTerna,
          columnAmboPrize: mult * validAmbo,
        };
      }),
    }));
  };

  // Handlers for free-form manual editing of Entrada Base, Punto Base, Terna Base, and Ambo Base
  const handleCostInputChange = (val: string) => {
    setManualCostStr(val);
    const cleaned = val.replace(',', '.').trim();
    if (cleaned === '' || cleaned === '.') return;
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num > 0) {
      handleUpdateBaseRates(num, sheet.basePrize, sheet.baseTernaPrize, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handlePrizeInputChange = (val: string) => {
    setManualPrizeStr(val);
    const cleaned = val.replace(',', '.').trim();
    if (cleaned === '' || cleaned === '.') return;
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num >= 0) {
      handleUpdateBaseRates(sheet.baseCost, num, sheet.baseTernaPrize, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handleTernaInputChange = (val: string) => {
    setManualTernaStr(val);
    const cleaned = val.replace(',', '.').trim();
    if (cleaned === '' || cleaned === '.') return;
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num >= 0) {
      handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, num, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handleAmboInputChange = (val: string) => {
    setManualAmboStr(val);
    const cleaned = val.replace(',', '.').trim();
    if (cleaned === '' || cleaned === '.') return;
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num >= 0) {
      handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, sheet.baseTernaPrize, ternaEnabled, num, amboEnabled);
    }
  };

  const handleCostInputBlur = () => {
    const cleaned = manualCostStr.replace(',', '.').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num) || num <= 0) {
      setManualCostStr((sheet.baseCost ?? 0.10).toString());
    } else {
      setManualCostStr(num.toString());
      handleUpdateBaseRates(num, sheet.basePrize, sheet.baseTernaPrize, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handlePrizeInputBlur = () => {
    const cleaned = manualPrizeStr.replace(',', '.').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) {
      setManualPrizeStr((sheet.basePrize ?? 1.35).toString());
    } else {
      setManualPrizeStr(num.toString());
      handleUpdateBaseRates(sheet.baseCost, num, sheet.baseTernaPrize, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handleTernaInputBlur = () => {
    const cleaned = manualTernaStr.replace(',', '.').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) {
      setManualTernaStr((sheet.baseTernaPrize ?? 0.50).toString());
    } else {
      setManualTernaStr(num.toString());
      handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, num, ternaEnabled, sheet.baseAmboPrize, amboEnabled);
    }
  };

  const handleAmboInputBlur = () => {
    const cleaned = manualAmboStr.replace(',', '.').trim();
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) {
      setManualAmboStr((sheet.baseAmboPrize ?? 0.25).toString());
    } else {
      setManualAmboStr(num.toString());
      handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, sheet.baseTernaPrize, ternaEnabled, num, amboEnabled);
    }
  };

  const handleToggleTernaEnabled = (enabled: boolean) => {
    if (onToggleObjective && gameObjectives && gameObjectives.terna !== enabled) {
      onToggleObjective('terna');
    }
    const ternaVal = parseFloat(manualTernaStr.replace(',', '.')) || sheet.baseTernaPrize || 0.50;
    handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, ternaVal, enabled, sheet.baseAmboPrize, amboEnabled);
    notify(enabled ? 'Pago de Terna HABILITADO para esta partida' : 'Pago de Terna DESACTIVADO');
  };

  const handleToggleAmboEnabled = (enabled: boolean) => {
    if (onToggleObjective && gameObjectives && gameObjectives.ambo !== enabled) {
      onToggleObjective('ambo');
    }
    const amboVal = parseFloat(manualAmboStr.replace(',', '.')) || sheet.baseAmboPrize || 0.25;
    handleUpdateBaseRates(sheet.baseCost, sheet.basePrize, sheet.baseTernaPrize, ternaEnabled, amboVal, enabled);
    notify(enabled ? 'Pago de Ambo (2 números) HABILITADO para esta partida' : 'Pago de Ambo DESACTIVADO');
  };

  const handleApplyManualRates = () => {
    const cClean = manualCostStr.replace(',', '.').trim();
    const pClean = manualPrizeStr.replace(',', '.').trim();
    const tClean = manualTernaStr.replace(',', '.').trim();
    const aClean = manualAmboStr.replace(',', '.').trim();

    const cost = Math.max(0.01, parseFloat(cClean) || sheet.baseCost || 0.10);
    const prize = Math.max(0, parseFloat(pClean) || sheet.basePrize || 1.35);
    const terna = Math.max(0, parseFloat(tClean) || sheet.baseTernaPrize || 0.50);
    const ambo = Math.max(0, parseFloat(aClean) || sheet.baseAmboPrize || 0.25);

    setManualCostStr(cost.toString());
    setManualPrizeStr(prize.toString());
    setManualTernaStr(terna.toString());
    setManualAmboStr(ambo.toString());
    handleUpdateBaseRates(cost, prize, terna, ternaEnabled, ambo, amboEnabled);
    notify(
      `¡Valores aplicados! Entrada: $${cost.toFixed(2)} | Bingo: $${prize.toFixed(2)}${
        ternaEnabled ? ` | Terna: $${terna.toFixed(2)}` : ''
      }${amboEnabled ? ` | Ambo: $${ambo.toFixed(2)}` : ''}`
    );
  };

  // Update individual column
  const handleUpdateColumn = (colIndex: number, updates: Partial<BingoSheetColumn>) => {
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      newColumns[colIndex] = {
        ...newColumns[colIndex],
        ...updates,
      };
      return { ...prev, columns: newColumns };
    });
  };

  // 1-Click fill entire column with active player
  const handleFillColumn = (colIndex: number) => {
    if (!activePlayer) {
      notify('Selecciona primero un jugador para llenar la columna.');
      return;
    }
    pushUndoSnapshot();
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      const targetCol = { ...newColumns[colIndex] };
      // Solo llena las casillas vacías: nunca le quita casillas a otro jugador
      // (y las que ya eran de este jugador quedan como estaban, con su pago).
      targetCol.cells = targetCol.cells.map((cell) =>
        cell.playerId || cell.playerName
          ? cell
          : {
              ...cell,
              playerId: activePlayer.id,
              playerName: activePlayer.name,
              color: activePlayer.color,
              textColor: activePlayer.textColor || '#000000',
              isPaid: false,
            }
      );
      newColumns[colIndex] = targetCol;
      const updatedPlayers = prev.players.map((p) =>
        p.id === activePlayer.id || p.name.toLowerCase().trim() === activePlayer.name.toLowerCase().trim()
          ? { ...p, paid: false }
          : p
      );
      return { ...prev, columns: newColumns, players: updatedPlayers };
    });
    notify(`Casillas vacías de la columna ${colIndex + 1} asignadas a ${activePlayer.name}`);
  };

  // Toggle red divider line for a column
  const handleToggleRedDivider = (colIndex: number) => {
    setSheet((prev) => {
      const newColumns = [...prev.columns];
      newColumns[colIndex] = {
        ...newColumns[colIndex],
        hasRedDividerRight: !newColumns[colIndex].hasRedDividerRight,
      };
      return { ...prev, columns: newColumns };
    });
  };

  // Add new player
  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlayerName(newPlayerName);
    if (!cleanName) return;

    const newPlayer: BingoSheetPlayer = {
      id: `p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      color: newPlayerColor,
      textColor: newPlayerTextColor || '#000000',
      paid: false,
    };

    setSheet((prev) => ({
      ...prev,
      players: [...prev.players, newPlayer],
    }));

    setSelectedPlayerId(newPlayer.id);
    setNewPlayerName('');
    notify(`Jugador "${newPlayer.name}" agregado con éxito`);
  };

  // Change background color of a player and sync their assigned cells
  const handleUpdatePlayerColor = (playerId: string, newColor: string) => {
    pushUndoSnapshot();
    setSheet((prev) => {
      const targetPlayer = prev.players.find((p) => p.id === playerId);
      const pNameLower = targetPlayer ? targetPlayer.name.toLowerCase().trim() : '';

      const updatedPlayers = prev.players.map((p) =>
        p.id === playerId || (pNameLower && p.name.toLowerCase().trim() === pNameLower)
          ? { ...p, color: newColor }
          : p
      );

      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => {
          const isMine =
            cell.playerId === playerId ||
            (pNameLower && cell.playerName && cell.playerName.toLowerCase().trim() === pNameLower);
          return isMine ? { ...cell, color: newColor } : cell;
        }),
      }));

      return {
        ...prev,
        players: updatedPlayers,
        columns: updatedColumns,
      };
    });
  };

  // Change letter/text color of a player and sync their assigned cells
  const handleUpdatePlayerTextColor = (playerId: string, newTextColor: string) => {
    pushUndoSnapshot();
    setSheet((prev) => {
      const targetPlayer = prev.players.find((p) => p.id === playerId);
      const pNameLower = targetPlayer ? targetPlayer.name.toLowerCase().trim() : '';

      const updatedPlayers = prev.players.map((p) =>
        p.id === playerId || (pNameLower && p.name.toLowerCase().trim() === pNameLower)
          ? { ...p, textColor: newTextColor }
          : p
      );

      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => {
          const isMine =
            cell.playerId === playerId ||
            (pNameLower && cell.playerName && cell.playerName.toLowerCase().trim() === pNameLower);
          return isMine ? { ...cell, textColor: newTextColor } : cell;
        }),
      }));

      return {
        ...prev,
        players: updatedPlayers,
        columns: updatedColumns,
      };
    });
  };

  // Toggle paid status for a player
  const handleTogglePlayerPaid = (playerId: string) => {
    pushUndoSnapshot();
    setSheet((prev) => {
      const targetPlayer = prev.players.find((p) => p.id === playerId);
      const pNameLower = targetPlayer ? targetPlayer.name.toLowerCase().trim() : '';

      // Determine if the player has any unpaid assigned cells
      let hasUnpaid = false;
      prev.columns.forEach((col) => {
        col.cells.forEach((cell) => {
          const isMine =
            cell.playerId === playerId ||
            (pNameLower && cell.playerName && cell.playerName.toLowerCase().trim() === pNameLower);
          if (isMine && !cell.isPaid) {
            hasUnpaid = true;
          }
        });
      });

      const nextPaidState = hasUnpaid ? true : false;

      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => {
          const isMine =
            cell.playerId === playerId ||
            (pNameLower && cell.playerName && cell.playerName.toLowerCase().trim() === pNameLower);
          return isMine ? { ...cell, isPaid: nextPaidState } : cell;
        }),
      }));

      const updatedPlayers = prev.players.map((p) =>
        p.id === playerId || (pNameLower && p.name.toLowerCase().trim() === pNameLower)
          ? { ...p, paid: nextPaidState }
          : p
      );

      return {
        ...prev,
        players: updatedPlayers,
        columns: updatedColumns,
      };
    });
  };

  // Mark all remaining newly added unpaid cells of a player as paid
  const handleMarkRemainingPlayerCellsPaid = (playerId: string) => {
    pushUndoSnapshot();
    setSheet((prev) => {
      const targetPlayer = prev.players.find((p) => p.id === playerId);
      const pNameLower = targetPlayer ? targetPlayer.name.toLowerCase().trim() : '';

      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => {
          const isMine =
            cell.playerId === playerId ||
            (pNameLower && cell.playerName && cell.playerName.toLowerCase().trim() === pNameLower);
          return isMine ? { ...cell, isPaid: true } : cell;
        }),
      }));

      const updatedPlayers = prev.players.map((p) =>
        p.id === playerId || (pNameLower && p.name.toLowerCase().trim() === pNameLower)
          ? { ...p, paid: true }
          : p
      );

      return {
        ...prev,
        players: updatedPlayers,
        columns: updatedColumns,
      };
    });
    notify('Casillas pendientes marcadas como pagadas');
  };

  // Re-assign automatically all cells/numbers this player had in the previous game ("Mismos")
  // Strict Rule: DO NOT remove or steal cells already assigned to other players; ONLY assign available cells!
  const handleAssignSameCellsFromPreviousGame = (player: BingoSheetPlayer) => {
    const previousSheet = getImmediatelyPrecedingSheet75(
      currentUser,
      undefined,
      player.name || player.id,
      currentMatchRound
    );
    if (!previousSheet) {
      notify('No se encontró la partida anterior para replicar los mismos números.');
      return;
    }

    pushUndoSnapshot();

    const result = executeMismosReconstruction({
      currentSheet: sheet,
      previousSheet,
      targetPlayerIdOrName: player.name || player.id,
      baseCost: sheet.baseCost,
      basePrize: sheet.basePrize,
    });

    if (result.success && result.totalAssigned > 0) {
      const nextSheet: BingoSheetData = {
        ...sheet,
        columns: result.updatedColumns,
        players: result.updatedPlayers,
        customSeqEntries,
      };
      setSheet(nextSheet);
      safeSetItem(STORAGE_KEY, JSON.stringify(nextSheet));
    }

    notify(result.message);
  };

  // Re-assign same cells from previous game for ALL players ("Mismos a Todos")
  // Strict Rule: DO NOT remove or steal cells already assigned to other players; ONLY assign available cells!
  const handleAssignSameCellsForAllPlayers = () => {
    const previousSheet = getImmediatelyPrecedingSheet75(
      currentUser,
      undefined,
      undefined,
      currentMatchRound
    );
    if (!previousSheet) {
      notify('No se encontró la partida anterior para replicar los mismos números.');
      return;
    }

    pushUndoSnapshot();

    const result = executeMismosReconstruction({
      currentSheet: sheet,
      previousSheet,
      targetPlayerIdOrName: undefined, // All players from previous game
      baseCost: sheet.baseCost,
      basePrize: sheet.basePrize,
    });

    if (result.success && (result.totalAssigned > 0 || result.newPlayersAdded > 0)) {
      const nextSheet: BingoSheetData = {
        ...sheet,
        columns: result.updatedColumns,
        players: result.updatedPlayers,
        customSeqEntries,
      };
      setSheet(nextSheet);
      safeSetItem(STORAGE_KEY, JSON.stringify(nextSheet));
    }

    notify(result.message);
  };

  // Delete player
  const handleDeletePlayer = (playerId: string) => {
    setSheet((prev) => {
      const filteredPlayers = prev.players.filter((p) => p.id !== playerId);
      // Also unassign from cells
      const updatedColumns = prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) =>
          cell.playerId === playerId
            ? { ...cell, playerId: undefined, playerName: undefined, color: undefined }
            : cell
        ),
      }));
      return { ...prev, players: filteredPlayers, columns: updatedColumns };
    });
    if (selectedPlayerId === playerId) {
      setSelectedPlayerId(sheet.players.find((p) => p.id !== playerId)?.id || '');
    }
  };

  // Add column
  const handleAddColumn = () => {
    setSheet((prev) => {
      const nextNum = prev.columns.length + 1;
      const mult = 1;
      const cells: BingoSheetCell[] = [];
      for (let r = 1; r <= prev.totalRows; r++) {
        cells.push({ rowNumber: r });
      }

      const newCol: BingoSheetColumn = {
        id: `col_${Date.now()}`,
        colNumber: nextNum,
        title: `X${mult}`,
        multiplier: mult,
        hasRedDividerRight: false,
        columnPrice: mult * prev.baseCost,
        columnPrize: mult * prev.basePrize,
        cells,
      };

      return {
        ...prev,
        columns: [...prev.columns, newCol],
      };
    });
    notify('Nueva columna agregada');
  };

  // Remove column
  const handleRemoveColumn = (colIndex: number) => {
    if (sheet.columns.length <= 1) {
      notify('Debe haber al menos 1 columna.');
      return;
    }
    setSheet((prev) => ({
      ...prev,
      columns: prev.columns.filter((_, idx) => idx !== colIndex),
    }));
  };

  // Reset / Clear all cells (executed reliably without blocking confirm dialogs)
  const executeClearAllCells = () => {
    // Archive current sheet for "Mismos" before clearing if it has assigned cells
    if (sheetRef.current && hasAssignedCells75(sheetRef.current)) {
      savePreviousGameSheet75(sheetRef.current, currentUser);
    }
    pushUndoSnapshot();
    setSheet((prev) => ({
      ...prev,
      players: prev.players.map((p) => ({ ...p, paid: false })),
      columns: prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => ({
          ...cell,
          playerId: undefined,
          playerName: undefined,
          color: undefined,
          isPaid: false,
        })),
      })),
    }));
    notify('Todas las casillas han sido vaciadas y se reiniciaron los pagos (puedes Deshacer si fue un error)');
  };

  // Quick action: Unmark all paid cells and players (so all become unpaid/pending)
  const handleClearAllPaidStatus = () => {
    setSheet((prev) => ({
      ...prev,
      players: prev.players.map((p) => ({ ...p, paid: false })),
      columns: prev.columns.map((col) => ({
        ...col,
        cells: col.cells.map((cell) => ({
          ...cell,
          isPaid: false,
        })),
      })),
    }));
    notify('Todos los números y jugadores fueron desmarcados como pagados');
  };

  // Guardar: descarga en el dispositivo una imagen (JPG) de la planilla completa
  const [isSavingImage, setIsSavingImage] = useState(false);
  const handleSaveSheetImage = async () => {
    const el = document.getElementById('bingo-sheet-print');
    if (!el || isSavingImage) return;
    setIsSavingImage(true);
    try {
      const { downloadLiveElementAsJpg } = await import('../utils/exportGameReport');
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
      await downloadLiveElementAsJpg(el, `planilla75_${stamp}.jpg`);
      notify('Imagen de la planilla descargada en el dispositivo');
    } catch (err) {
      console.error('Error guardando imagen de la planilla:', err);
      notify('No se pudo guardar la imagen. Intenta de nuevo.');
    } finally {
      setIsSavingImage(false);
    }
  };

  // Directly save the active sheet and match to Firestore & Gallery with verified confirmation
  const handleSaveCurrentSheetGame = useCallback(async () => {
    if (onSaveCurrentGame) {
      try {
        const fullSnapshot: BingoSheetData = {
          ...sheet,
          playerSummaryList: playerSummaryList.map((p) => ({
            id: p.id,
            name: p.name,
            totalGano: p.totalGano,
            debe: p.debe,
            total: p.total,
            color: p.color,
            paid: p.paid,
          })),
          customSeqEntries,
        };
        const res = await onSaveCurrentGame(fullSnapshot);
        if (res && res.verified) {
          notify(`¡Partida #${res.game.round} guardada con éxito a las ${formatTime12h(res.game.timestamp)} en subcarpeta ${res.game.dailyDate}!`);
        } else {
          notify('Partida guardada exitosamente');
        }
      } catch (err: any) {
        console.error('Error guardando partida:', err);
        notify(err?.message || 'Error al guardar la partida');
      }
    }
  }, [onSaveCurrentGame, sheet, playerSummaryList, customSeqEntries, notify]);

  // Alto real de cada fila de la planilla 75: los números de las casillas crecen con la fila
  const rows75Ref = useRef<HTMLDivElement | null>(null);
  const [row75Px, setRow75Px] = useState<number>(28);
  // Ancho real de un cuadrito de la secuencia (para que el número llene su cuadrito sin salirse)
  const [seqCellW75, setSeqCellW75] = useState<number>(0);
  const [seqCellH75, setSeqCellH75] = useState<number>(0);
  useEffect(() => {
    const el = rows75Ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const rowsCount = Math.max(1, sheet.totalRows || 15);
    const measure = () => {
      setRow75Px(el.clientHeight / rowsCount);
      const root: ParentNode = el.closest('div.fixed') || document;
      const seqInput = root.querySelector('input[data-seq75]');
      const w = seqInput && seqInput.parentElement ? seqInput.parentElement.clientWidth : 0;
      const h = seqInput && seqInput.parentElement ? seqInput.parentElement.clientHeight : 0;
      setSeqCellW75((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
      setSeqCellH75((prev) => (Math.abs(prev - h) < 0.5 ? prev : h));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [sheet.totalRows, selectedSheetType]);
  const cellNumberPx = Math.round(Math.min(42, Math.max(12, row75Px * 0.58)));
  // Números de la SECUENCIA: del tamaño de su cuadrito (casi todo el alto de la fila y el ancho del cuadrito),
  // con trazo extra para que se vean gruesos en los lives, y siguen el tamaño general (A−/A+)
  const seqNumberStyle: React.CSSProperties = {
    fontSize: `min(${(Math.min(66, Math.max(12, row75Px * 0.9)) * (cellFontSizeScale / 100)).toFixed(1)}px, 62cqw)`,
    WebkitTextStroke: '0.035em currentColor',
    paintOrder: 'stroke fill',
    letterSpacing: '-0.02em',
  };
  // Cada número de la secuencia llena TODO el alto de su cuadrito. Si a lo ancho no cabe, se
  // estrecha un poco (como una letra condensada, máx. 30%) en vez de achicarse; el cuadrito no cambia.
  // El número va "flotando" dentro de su cuadrito: por grande que sea, no estira la fila.
  const seqInputBox: React.CSSProperties = { position: 'absolute', left: 0, top: 0, height: '100%' };
  const seqStyleFor = (_valueStr: string): React.CSSProperties => {
    if (!seqCellW75) return { ...seqNumberStyle, ...seqInputBox }; // aún sin medir: tamaño anterior
    const cellH = Math.max(10, (seqCellH75 || row75Px) - 1);
    let fontPx = Math.min(84, cellH * 1.12) * (cellFontSizeScale / 100);
    // Todos los números con el MISMO tamaño (el de uno de dos cifras): un 6 no se ve más grande que un 14
    const digits = 2;
    const naturalW = digits * 0.6 * fontPx;
    const avail = seqCellW75 * 0.94;
    let squeeze = Math.min(1, avail / naturalW);
    if (squeeze < 0.7) {
      fontPx = fontPx * (squeeze / 0.7);
      squeeze = 0.7;
    }
    return {
      fontSize: `${fontPx.toFixed(1)}px`,
      lineHeight: 1,
      WebkitTextStroke: '0.045em currentColor',
      paintOrder: 'stroke fill',
      letterSpacing: '-0.03em',
      padding: 0,
      // El cuadro del número se ensancha y se estrecha en la misma medida: ocupa igual su cuadrito
      width: `${(100 / squeeze).toFixed(2)}%`,
      maxWidth: 'none',
      transform: squeeze < 1 ? `scaleX(${squeeze.toFixed(3)})` : undefined,
      transformOrigin: 'left center',
      ...seqInputBox,
    };
  };

  // Planilla 90 nueva: pantalla independiente (no comparte nada visual con la Planilla 75).
  // (El "as" evita que TypeScript dé por hecho el tipo en el resto del archivo.)
  if ((selectedSheetType as SheetViewType) === 'traditional-90') {
    return (
      <Planilla90
        currentUser={currentUser}
        isAdmin={isAdmin}
        drawnBalls={drawnBalls}
        currentMatchRound={currentMatchRound}
        savedGamesCount={savedGamesCount}
        isFullscreen={isFullscreen}
        onBackToGame={onBackToGame}
        onSwitchTo75={isAdmin ? () => handleSelectSheetType('multipliers-15') : undefined}
        onOpenAdmin={onOpenAdmin}
        onSaveCurrentGame={onSaveCurrentGame}
        onStartNewGame={onStartNewGame}
        onOpenSavedGamesGallery={onOpenSavedGamesGallery}
        onToggleFullscreen={onToggleFullscreen}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col overflow-hidden font-sans selection:bg-orange-500 selection:text-white"
      style={{
        height: '100dvh',
        backgroundColor: 'var(--bg-page, #fff7ed)',
        backgroundImage: 'var(--bg-page-gradient)',
        color: 'var(--text-primary, #431407)',
      }}
    >
      {/* Print-only CSS injection to ensure 100% fidelity on A4/Letter paper */}
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #000000 !important;
          }
          .no-print {
            display: none !important;
          }
          .print-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 4px !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border: none !important;
          }
          .printable-sheet {
            border: 2px solid #000000 !important;
            background: #ffffff !important;
            color: #000000 !important;
            page-break-inside: avoid;
            box-shadow: none !important;
          }
          .printable-sheet * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Floating Notification Toast */}
      {showNotification && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-sm font-semibold animate-fade-in border border-emerald-400">
          <Check className="w-4 h-4" />
          <span>{showNotification}</span>
        </div>
      )}

      {/* Column Edit Modal */}
      {editingColumnIndex !== null && sheet.columns[editingColumnIndex] && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#fffaf5] border-2 border-orange-300 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-scale-up text-[#431407]">
            <div className="flex items-center justify-between border-b border-orange-200 pb-3">
              <h3 className="text-sm font-black text-[#431407] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-orange-600" />
                Configurar Columna {editingColumnIndex + 1} ({sheet.columns[editingColumnIndex].title})
              </h3>
              <button
                onClick={() => setEditingColumnIndex(null)}
                className="text-orange-800 hover:text-orange-950 text-xs px-2.5 py-1 rounded-lg bg-orange-100 hover:bg-orange-200 font-bold border border-orange-200"
              >
                Cerrar
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Multiplier Quick Buttons */}
              <div>
                <label className="block text-[11px] font-bold text-orange-900 uppercase tracking-wider mb-1.5">
                  Multiplicador para toda la columna hacia abajo:
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {COLUMN_MULTIPLIER_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSetColumnMultiplier(editingColumnIndex, m)}
                      className={`py-2 rounded-xl text-xs font-black transition-all ${
                        sheet.columns[editingColumnIndex].multiplier === m
                          ? 'bg-orange-500 text-white shadow-md scale-105 ring-2 ring-orange-300'
                          : 'bg-white text-orange-950 border border-orange-200 hover:bg-orange-100'
                      }`}
                    >
                      X{m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-1">
                    Valor por casilla:
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={getCellCost(sheet.columns[editingColumnIndex])}
                      onChange={(e) => {
                        const clean = e.target.value.replace(',', '.');
                        const num = parseFloat(clean);
                        if (!isNaN(num) && num >= 0) {
                          handleUpdateColumn(editingColumnIndex, { columnPrice: num });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-emerald-500 text-emerald-950 font-bold text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-orange-900 uppercase tracking-wider mb-1">
                    Puntos por casilla:
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={getCellPrize(sheet.columns[editingColumnIndex])}
                      onChange={(e) => {
                        const clean = e.target.value.replace(',', '.');
                        const num = parseFloat(clean);
                        if (!isNaN(num) && num >= 0) {
                          handleUpdateColumn(editingColumnIndex, { columnPrize: num });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-orange-400 text-orange-950 font-bold text-sm focus:outline-none focus:ring-1 focus:ring-orange-500"
                    />
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-orange-100/70 border border-orange-200 text-[11px] text-orange-950 space-y-1">
                <div className="flex justify-between">
                  <span>Multiplicador actual:</span>
                  <strong className="text-orange-700 text-sm font-black">
                    X{sheet.columns[editingColumnIndex].multiplier || 1}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Total columna (15 casillas):</span>
                  <strong className="text-emerald-700 font-black">
                    {(getCellCost(sheet.columns[editingColumnIndex]) * sheet.totalRows).toFixed(2)}
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-orange-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(sheet.columns[editingColumnIndex].hasRedDividerRight)}
                    onChange={() => handleToggleRedDivider(editingColumnIndex)}
                    className="w-4 h-4 rounded accent-red-600"
                  />
                  <span className="text-xs text-orange-950 font-semibold">Línea divisoria roja a la derecha</span>
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setEditingColumnIndex(null)}
                  className="w-full py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold shadow-md transition-all active:scale-95"
                >
                  Guardar y Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sequence Row (Terna & Bingo) Edit Modal */}
      {editingSeqRowModal !== null && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#fffaf5] border-2 border-orange-300 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-scale-up text-[#431407]">
            <div className="flex items-center justify-between border-b border-orange-200 pb-3">
              <h3 className="text-sm font-black text-[#431407] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-purple-600" />
                Secuencia de Fila #{editingSeqRowModal}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSeqRowModal(null)}
                className="text-orange-800 hover:text-orange-950 text-xs px-2.5 py-1 rounded-lg bg-orange-100 hover:bg-orange-200 font-bold border border-orange-200"
              >
                Cerrar
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Ingresa los números de <strong>Ambo (A)</strong>, <strong>Terna (T)</strong> y/o <strong>Bingo (B)</strong>. El sistema reconocerá automáticamente las filas ganadoras y calculará los premios de cada jugador:
            </p>

            <form onSubmit={handleSaveSeqRow} className="space-y-3.5">
              <div className={`grid ${seqGridColsClass} gap-2.5`}>
                {isAmboActive && (
                  <div className="p-2.5 bg-sky-50 rounded-xl border border-sky-200 space-y-1">
                    <label className="block text-[10.5px] font-black text-sky-950 uppercase tracking-wider">
                      Ambo (A):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={seqModalAmbo}
                      onChange={(e) => setSeqModalAmbo(e.target.value)}
                      placeholder="Ej: 3"
                      className="w-full px-2 py-1.5 rounded-lg bg-white border border-sky-300 font-black text-center text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <span className="text-[8.5px] text-sky-700 block text-center font-semibold">
                      {seqModalAmbo && !isNaN(Number(seqModalAmbo)) && Number(seqModalAmbo) > 0
                        ? `Fila #${getWinningRowFromEnteredNumber(seqModalAmbo, sheet.totalRows)}`
                        : 'N° Ambo'}
                    </span>
                  </div>
                )}

                {isTernaActive && (
                  <div className="p-2.5 bg-purple-50 rounded-xl border border-purple-200 space-y-1">
                    <label className="block text-[10.5px] font-black text-purple-950 uppercase tracking-wider">
                      Terna (T):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={seqModalTerna}
                      onChange={(e) => setSeqModalTerna(e.target.value)}
                      placeholder="Ej: 14"
                      className="w-full px-2 py-1.5 rounded-lg bg-white border border-purple-300 font-black text-center text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <span className="text-[8.5px] text-purple-700 block text-center font-semibold">
                      {seqModalTerna && !isNaN(Number(seqModalTerna)) && Number(seqModalTerna) > 0
                        ? `Fila #${getWinningRowFromEnteredNumber(seqModalTerna, sheet.totalRows)}`
                        : 'N° Terna'}
                    </span>
                  </div>
                )}

                {isBingoActive && (
                  <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 space-y-1">
                    <label className="block text-[10.5px] font-black text-amber-950 uppercase tracking-wider">
                      Bingo (B):
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={seqModalBingo}
                      onChange={(e) => setSeqModalBingo(e.target.value)}
                      placeholder="Ej: 68"
                      autoFocus
                      className="w-full px-2 py-1.5 rounded-lg bg-white border border-amber-300 font-black text-center text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <span className="text-[8.5px] text-amber-700 block text-center font-semibold">
                      {seqModalBingo && !isNaN(Number(seqModalBingo)) && Number(seqModalBingo) > 0
                        ? `Fila #${getWinningRowFromEnteredNumber(seqModalBingo, sheet.totalRows)}`
                        : 'N° Bingo'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSeqModalAmbo('');
                    setSeqModalTerna('');
                    setSeqModalBingo('');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Limpiar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer"
                >
                  Guardar y Calcular Premios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Player Balance Adjustment Modal */}
      {editingPlayerBalance !== null && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#fffaf5] border-2 border-orange-300 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-scale-up text-[#431407]">
            <div className="flex items-center justify-between border-b border-orange-200 pb-3">
              <h3 className="text-sm font-black text-[#431407] flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Ajustar Saldo: <strong>{editingPlayerBalance.name}</strong></span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingPlayerBalance(null)}
                className="text-orange-800 hover:text-orange-950 text-xs px-2.5 py-1 rounded-lg bg-orange-100 hover:bg-orange-200 font-bold border border-orange-200 cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Ajusta los montos acumulados de <strong>Ganó</strong> y <strong>Debe</strong> para el saldo de este jugador:
            </p>

            {/* Quick Action: Mark ONLY Winnings (GANO) as Paid / Sent to Player */}
            {editingPlayerBalance.currentGano > 0 && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-300 flex items-center justify-between gap-2.5 shadow-2xs">
                <div className="min-w-0">
                  <span className="text-xs font-black text-emerald-950 block uppercase tracking-tight">
                    ¿Ya enviaste el premio ganado (${editingPlayerBalance.currentGano.toFixed(2)})?
                  </span>
                  <span className="text-[10px] text-emerald-900 block leading-tight mt-0.5 font-semibold">
                    Marca su premio como pagado y deja su casilla GANO en $0.00.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkPlayerGanoPaid(editingPlayerBalance.id, editingPlayerBalance.name)}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap flex-shrink-0"
                  title="Marca el premio como enviado/pagado y pone GANO en $0.00"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Premio Pagado ($0)</span>
                </button>
              </div>
            )}

            {/* Quick Settle / Reset Balance to $0 */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 flex items-center justify-between gap-2.5 shadow-2xs">
              <div className="min-w-0">
                <span className="text-xs font-black text-amber-950 block uppercase tracking-tight">¿Cuenta total saldada?</span>
                <span className="text-[10px] text-amber-900 block leading-tight mt-0.5 font-semibold">
                  Reinicia tanto deudas como ganancias a $0.00 para empezar desde cero.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleResetIndividualPlayerBalance(editingPlayerBalance.id, editingPlayerBalance.name)}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-black font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap flex-shrink-0"
                title="Pone el saldo en $0.00 y marca pagadas sus casillas"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar a $0</span>
              </button>
            </div>

            <form onSubmit={handleSavePlayerBalance} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                {/* Ganó */}
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1.5">
                  <label className="block text-[11px] font-black text-emerald-950 uppercase tracking-wider">
                    Ganó Acumulado ($):
                  </label>
                  <input
                    type="text"
                    value={manualGanoStr}
                    onChange={(e) => setManualGanoStr(e.target.value)}
                    placeholder="0.00"
                    autoFocus
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 font-black text-center text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => setManualGanoStr('0')}
                      className="flex-1 py-0.5 text-[9px] font-bold bg-white text-emerald-800 rounded border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                    >
                      Poner $0
                    </button>
                  </div>
                </div>

                {/* Debe */}
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 space-y-1.5">
                  <label className="block text-[11px] font-black text-amber-950 uppercase tracking-wider">
                    Debe ($):
                  </label>
                  <input
                    type="text"
                    value={manualDebeStr}
                    onChange={(e) => setManualDebeStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 font-black text-center text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <div className="flex flex-wrap gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => setManualDebeStr('0')}
                      className="px-2 py-0.5 text-[9.5px] font-black bg-emerald-100 text-emerald-900 rounded border border-emerald-300 hover:bg-emerald-200 cursor-pointer"
                      title="Marca la deuda completa como pagada ($0.00)"
                    >
                      Pagar Todo ($0)
                    </button>
                    {[1, 2, 5, 10].map((amt) => {
                      const curVal = parseFloat(manualDebeStr.replace(',', '.')) || 0;
                      if (curVal <= 0) return null;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            const remaining = Math.max(0, curVal - amt);
                            setManualDebeStr(remaining.toFixed(2));
                          }}
                          className="px-1.5 py-0.5 text-[9px] font-bold bg-white text-amber-900 rounded border border-amber-200 hover:bg-amber-100 cursor-pointer"
                          title={`Abonar $${amt} a la deuda`}
                        >
                          - ${amt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Saldo Final Preview */}
              {(() => {
                const gVal = parseFloat(manualGanoStr.replace(',', '.')) || 0;
                const dVal = parseFloat(manualDebeStr.replace(',', '.')) || 0;
                const net = gVal - dVal;
                return (
                  <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                    net > 0
                      ? 'bg-emerald-100/80 border-emerald-300 text-emerald-950'
                      : net < 0
                      ? 'bg-rose-100/80 border-rose-300 text-rose-950'
                      : 'bg-slate-100 border-slate-300 text-slate-800'
                  }`}>
                    <span className="text-xs font-black uppercase">Saldo Total Resultante:</span>
                    <span className="text-sm font-black">
                      {net > 0 ? `+$${net.toFixed(2)}` : net < 0 ? `-$${Math.abs(net).toFixed(2)}` : '$0.00'}
                    </span>
                  </div>
                );
              })()}

              <div className="flex items-center gap-2 pt-1 border-t border-orange-200">
                <button
                  type="button"
                  onClick={() => setEditingPlayerBalance(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Guardar Saldo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showClearConfirmModal && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#fffaf5] border-2 border-orange-300 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-scale-up text-[#431407]">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-300 flex-shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#431407]">¿Vaciar Cartón?</h3>
                <p className="text-xs text-orange-800">Esta acción limpiará todas las casillas.</p>
              </div>
            </div>
            <p className="text-xs text-orange-900">
              Se desasignarán todos los jugadores de las casillas de la planilla actual.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-orange-200">
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-3.5 py-1.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-900 text-xs font-bold transition-all border border-orange-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  executeClearAllCells();
                  setShowClearConfirmModal(false);
                }}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all shadow-md active:scale-95 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sí, Vaciar Todo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Botón para volver a mostrar la fila de botones cuando está oculta */}
      {areTopNavsHidden && (
        <button
          type="button"
          onClick={() => setAreTopNavsHidden(false)}
          className="no-print fixed top-1 z-40 px-2 py-0.5 rounded-md border-2 border-black bg-orange-500 text-white text-[10px] font-black shadow-lg opacity-60 hover:opacity-100 cursor-pointer"
          style={{ right: panel75Open ? 238 : 30 }}
          title="Mostrar los botones de arriba"
        >
          ▼ BOTONES
        </button>
      )}

      {/* Fila de botones compacta (se puede ocultar) */}
      {!areTopNavsHidden && (() => {
        const tb =
          'inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-black border transition-all active:scale-95 cursor-pointer whitespace-nowrap flex-shrink-0';
        const onCls = 'bg-orange-500 text-white border-orange-600';
        const offCls = 'bg-white text-orange-950 border-orange-300';
        return (
          <div className="no-print flex-shrink-0 flex items-center gap-1 px-1 py-1 bg-[#fffaf5] border-b border-orange-200 overflow-x-auto">
            <button type="button" onClick={onBackToGame} className={`${tb} bg-orange-100 text-orange-950 border-orange-300`} title="Regresar al Bolillero y Sorteador">
              <ArrowLeft className="w-3.5 h-3.5" /> Bolillero
            </button>
            <SyncStatusIndicator compact />
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleSelectSheetType('traditional-90')}
                className={`${tb} bg-white text-orange-950 border-orange-300`}
                title="Cambiar a la Planilla 90"
              >
                <Table2 className="w-3.5 h-3.5" /> Planilla 90
              </button>
            )}
            <div className="flex-1" />
            <button
              type="button"
              onClick={handleUndo}
              disabled={sheetUndoStack.length === 0}
              className={`${tb} bg-blue-600 text-white border-blue-700 disabled:bg-white disabled:text-slate-400 disabled:border-slate-300 disabled:cursor-not-allowed`}
              title="Deshacer hasta 4 movimientos o acciones dentro de la planilla (Ctrl+Z)"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Deshacer{sheetUndoStack.length > 0 ? ` (${sheetUndoStack.length})` : ''}
            </button>
            <button
              type="button"
              onClick={handleShowPreviousGameResults}
              className={`${tb} bg-amber-500 text-amber-950 border-amber-600`}
              title="Ver directamente los resultados y planilla completa de la partida anterior"
            >
              <Trophy className="w-3.5 h-3.5" /> Resultados
            </button>
            {onOpenSavedGamesGallery && (
              <button
                type="button"
                onClick={onOpenSavedGamesGallery}
                className={`${tb} bg-amber-600 text-white border-amber-700`}
                title="Abrir galería con todas las partidas guardadas, planillas e historial"
              >
                <Layers className="w-3.5 h-3.5" /> Partidas{savedGamesCount ? ` (${savedGamesCount})` : ''}
              </button>
            )}
            {onStartNewGame && (
              <button
                type="button"
                onClick={onStartNewGame}
                className={`${tb} bg-emerald-600 text-white border-emerald-700`}
                title="Finalizar partida actual, archivar y comenzar nueva partida"
              >
                <Play className="w-3.5 h-3.5 fill-white" /> Nueva
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveSheetImage}
              disabled={isSavingImage}
              className={`${tb} bg-white text-orange-950 border-orange-300 disabled:opacity-60`}
              title="Guardar: descarga una imagen de la planilla completa en el dispositivo"
            >
              <Download className="w-3.5 h-3.5" /> {isSavingImage ? 'Guardando…' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={() => setShowClearConfirmModal(true)}
              className={`${tb} bg-rose-100 text-rose-900 border-rose-300`}
              title="Vaciar todas las casillas del cartón"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {/* Tamaño de letra de la planilla */}
            <div className="flex-shrink-0 inline-flex items-center rounded-lg border border-orange-300 bg-white text-[11px] font-black text-orange-950 overflow-hidden">
              <button
                type="button"
                onClick={() => handleCellFontSizeChange(cellFontSizeScale - 5)}
                className="px-1.5 py-1 hover:bg-orange-100 cursor-pointer active:scale-95"
                title="Letra más pequeña"
              >
                A−
              </button>
              <button
                type="button"
                onClick={() => handleCellFontSizeChange(100)}
                className="px-1 py-1 border-x border-orange-200 hover:bg-orange-100 cursor-pointer tabular-nums"
                title="Tamaño de letra (tocar para volver a 100%)"
              >
                {cellFontSizeScale}%
              </button>
              <button
                type="button"
                onClick={() => handleCellFontSizeChange(cellFontSizeScale + 5)}
                className="px-1.5 py-1 hover:bg-orange-100 cursor-pointer active:scale-95"
                title="Letra más grande"
              >
                A+
              </button>
            </div>
            {onOpenAdmin && (
              <button type="button" onClick={onOpenAdmin} className={`${tb} bg-slate-800 text-white border-slate-900`} title="Panel de Administrador (Gestión de Usuarios)">
                <ShieldCheck className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleFullscreen && (
              <button type="button" onClick={onToggleFullscreen} className={`${tb} bg-white text-slate-800 border-slate-300`} title="Pantalla completa">
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setBar75Open((v) => !v)}
              className={`${tb} ${bar75Open ? onCls : offCls}`}
              title="Mostrar u ocultar la barra de ganadores"
            >
              <Coins className="w-3.5 h-3.5" /> Ganadores
            </button>
            <button
              type="button"
              onClick={() => setSeq75Open((v) => !v)}
              className={`${tb} ${seq75Open ? onCls : offCls}`}
              title="Secuencia y partidas guardadas de hoy"
            >
              <BookmarkCheck className="w-3.5 h-3.5" /> Hoy
            </button>
            <button
              type="button"
              onClick={() => setPanel75Open((v) => !v)}
              className={`${tb} ${panel75Open ? onCls : offCls}`}
              title="Mostrar u ocultar el panel"
            >
              <Settings2 className="w-3.5 h-3.5" /> Panel
            </button>
            <button
              type="button"
              onClick={() => setAreTopNavsHidden(true)}
              className={`${tb} bg-black text-yellow-300 border-black`}
              title="Ocultar esta fila de botones"
            >
              <EyeOff className="w-3.5 h-3.5" /> Ocultar
            </button>
          </div>
        );
      })()}

      {/* Main Content Area */}
      {selectedSheetType !== 'traditional-90' && (
        /* OFFICIAL 1-15 MULTIPLIERS FORMAT */
        <div className="flex-1 min-h-0 w-full flex flex-row items-stretch gap-1 p-1 overflow-hidden relative">
          {/* Orden en pantalla: planilla (izquierda) · secuencia · panel (derecha) */}
          <div className="contents">
          {/* Panel (a la derecha, se puede ocultar) */}
          {panel75Open && (
          <aside
            className="no-print order-3 w-[224px] max-w-[85vw] h-full overflow-y-auto overflow-x-hidden pr-0.5 gap-1.5 text-xs flex flex-col flex-shrink-0 transition-all max-[899px]:absolute max-[899px]:right-1 max-[899px]:top-1 max-[899px]:bottom-1 max-[899px]:z-30 max-[899px]:bg-[#fffaf5] max-[899px]:p-1 max-[899px]:rounded-xl max-[899px]:shadow-2xl"
          >
            {/* Encabezado del panel con la flechita para ocultarlo */}
            {is15SheetExpanded && (
              <div className="flex items-center justify-between px-2.5 py-1 bg-orange-100/90 rounded-xl border border-orange-200 text-xs font-black text-orange-950">
                <span className="flex items-center gap-1">
                  <Settings2 className="w-3.5 h-3.5 text-orange-600" />
                  <span>Panel</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPanel75Open(false)}
                  className="px-2 py-0.5 rounded-lg bg-white hover:bg-orange-200 text-orange-900 border border-orange-300 text-[10px] font-black flex items-center gap-0.5 cursor-pointer transition-all active:scale-95 shadow-2xs"
                  title="Ocultar panel (puedes volver a abrirlo en cualquier momento)"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-orange-700" />
                  <span>Ocultar</span>
                </button>
              </div>
            )}
            {/* Navigation tabs for sidebar */}
            <div
              className={`grid grid-cols-4 ${
                is15SheetExpanded ? 'p-0.5 rounded-lg text-[9px]' : 'p-1 rounded-xl text-[10.5px]'
              } bg-orange-100/80 border border-orange-200 font-bold text-orange-950`}
            >
              <button
                onClick={() => setSidebarTab('players')}
                className={`${
                  is15SheetExpanded ? 'py-1 px-0.5' : 'py-2 px-1'
                } rounded-lg transition-all flex flex-col items-center justify-center gap-0 leading-tight ${
                  sidebarTab === 'players'
                    ? 'bg-orange-500 text-white shadow-xs font-black'
                    : 'text-orange-900/80 hover:bg-orange-200/50'
                }`}
                title="Gestión y asignación de jugadores"
              >
                <Users className={`${is15SheetExpanded ? 'w-3 h-3' : 'w-3.5 h-3.5'} flex-shrink-0`} />
                <span className="truncate">Jugadores</span>
              </button>
              <button
                onClick={() => setSidebarTab('background')}
                className={`${
                  is15SheetExpanded ? 'py-1 px-0.5' : 'py-2 px-1'
                } rounded-lg transition-all flex flex-col items-center justify-center gap-0 leading-tight ${
                  sidebarTab === 'background'
                    ? 'bg-purple-600 text-white shadow-xs font-black'
                    : 'text-orange-900/80 hover:bg-orange-200/50'
                }`}
                title="Fondo del cartón, marcas de agua y opacidad"
              >
                <Palette className={`${is15SheetExpanded ? 'w-3 h-3' : 'w-3.5 h-3.5'} flex-shrink-0`} />
                <span className="truncate">Fondo</span>
              </button>
              <button
                onClick={() => setSidebarTab('columns')}
                className={`${
                  is15SheetExpanded ? 'py-1 px-0.5' : 'py-2 px-1'
                } rounded-lg transition-all flex flex-col items-center justify-center gap-0 leading-tight ${
                  sidebarTab === 'columns'
                    ? 'bg-orange-500 text-white shadow-xs font-black'
                    : 'text-orange-900/80 hover:bg-orange-200/50'
                }`}
                title="Multiplicadores de columna X1, X2..."
              >
                <TrendingUp className={`${is15SheetExpanded ? 'w-3 h-3' : 'w-3.5 h-3.5'} flex-shrink-0`} />
                <span className="truncate">Columnas</span>
              </button>
              <button
                onClick={() => setSidebarTab('rates')}
                className={`${
                  is15SheetExpanded ? 'py-1 px-0.5' : 'py-2 px-1'
                } rounded-lg transition-all flex flex-col items-center justify-center gap-0 leading-tight ${
                  sidebarTab === 'rates'
                    ? 'bg-orange-500 text-white shadow-xs font-black'
                    : 'text-orange-900/80 hover:bg-orange-200/50'
                }`}
                title="Valores base y premios"
              >
                <Calculator className={`${is15SheetExpanded ? 'w-3 h-3' : 'w-3.5 h-3.5'} flex-shrink-0`} />
                <span className="truncate">Valores</span>
              </button>
            </div>

            {/* TAB 1: Columns Multipliers Management (X1, X2, X3...) */}
            {sidebarTab === 'columns' && (
              <div
                className={`${
                  is15SheetExpanded ? 'p-1.5 rounded-xl space-y-1.5 text-xs' : 'p-4 sm:p-5 rounded-2xl space-y-4'
                } bg-[#ffffff] border border-orange-200 shadow-md animate-fade-in text-[#431407]`}
              >
                <div className="flex items-center justify-between border-b border-orange-100 pb-2">
                  <div>
                    <h2
                      className={`${
                        is15SheetExpanded ? 'text-xs' : 'text-sm'
                      } font-black text-[#431407] flex items-center gap-1.5`}
                    >
                      <TrendingUp className={`${is15SheetExpanded ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-orange-600`} />
                      Multiplicadores de Columna
                    </h2>
                    <p className={`${is15SheetExpanded ? 'text-[10px]' : 'text-[11px]'} text-orange-900/70 mt-0.5`}>
                      Define el valor de todas las casillas de esa columna.
                    </p>
                  </div>
                </div>

                {/* Quick Preset Buttons */}
                <div className="space-y-1">
                  <span className="text-[9.5px] font-bold uppercase text-orange-900/80 tracking-wider">
                    Presets Rápidos:
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => handleSetAllColumnsMultiplier(1)}
                      className={`${
                        is15SheetExpanded ? 'py-1 px-1 text-[10px]' : 'py-1.5 px-2 text-xs'
                      } rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-950 font-bold border border-orange-200 transition-all text-center`}
                      title="Todas las columnas en X1"
                    >
                      Todas X1
                    </button>
                    <button
                      type="button"
                      onClick={handleSetStaircaseMultipliers}
                      className={`${
                        is15SheetExpanded ? 'py-1 px-1 text-[10px]' : 'py-1.5 px-2 text-xs'
                      } rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold border border-amber-300 transition-all text-center`}
                      title="Col 1: X1, Col 2: X2, Col 3: X3..."
                    >
                      X1, X2, X3...
                    </button>
                    <button
                      type="button"
                      onClick={handleSetPairsMultipliers}
                      className={`${
                        is15SheetExpanded ? 'py-1 px-1 text-[10px]' : 'py-1.5 px-2 text-xs'
                      } rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-950 font-bold border border-orange-300 transition-all text-center`}
                      title="X1, X1, X2, X2, X3, X3..."
                    >
                      Por Pares
                    </button>
                  </div>
                </div>

              {/* Lista de columnas: una fila compacta por columna con − / + para el multiplicador */}
              <div className="space-y-1 max-h-80 overflow-y-auto pr-0.5">
                {sheet.columns.map((col, cIdx) => {
                  const mult = col.multiplier || 1;
                  const colCost = getCellCost(col);
                  const colPrize = getCellPrize(col);
                  const minMult = COLUMN_MULTIPLIER_OPTIONS[0] ?? 1;
                  const maxMult = COLUMN_MULTIPLIER_OPTIONS[COLUMN_MULTIPLIER_OPTIONS.length - 1] ?? 10;
                  const multName =
                    mult === 1 ? 'SOLO' : mult === 2 ? 'DOBLE' : mult === 3 ? 'TRIPLE' : mult === 4 ? 'CUARTA' : mult === 5 ? 'QUINTA' : `X${mult}`;
                  const stepBtn =
                    'w-5 h-5 flex-shrink-0 rounded-md bg-white border border-orange-300 text-orange-950 font-black text-xs leading-none flex items-center justify-center hover:bg-orange-100 active:scale-95 disabled:opacity-30 cursor-pointer';

                  return (
                    <div
                      key={col.id}
                      className={`px-1.5 py-1 rounded-lg border ${
                        col.hasRedDividerRight ? 'bg-red-50 border-red-300' : 'bg-[#fffaf5] border-orange-200'
                      }`}
                    >
                      <div className="flex items-center gap-0.5 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-orange-200 border border-orange-300 flex items-center justify-center text-[10px] font-black text-orange-950 flex-shrink-0">
                          {cIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSetColumnMultiplier(cIdx, Math.max(minMult, mult - 1))}
                          disabled={mult <= minMult}
                          className={stepBtn}
                          title="Bajar multiplicador"
                        >
                          −
                        </button>
                        <span
                          className={`min-w-[2.9rem] text-center px-0.5 py-0.5 rounded-md text-[10px] font-black ${
                            mult >= 2 ? 'bg-[#facc15] text-black' : 'bg-white text-black border border-orange-200'
                          }`}
                          title={`Columna ${cIdx + 1}: X${mult}`}
                        >
                          {multName}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSetColumnMultiplier(cIdx, Math.min(maxMult, mult + 1))}
                          disabled={mult >= maxMult}
                          className={stepBtn}
                          title="Subir multiplicador"
                        >
                          +
                        </button>
                        <div className="flex-1" />
                        <button
                          type="button"
                          onClick={() => handleFillColumn(cIdx)}
                          className="px-1 py-0.5 rounded bg-orange-500 hover:bg-orange-600 text-white text-[9px] font-bold shadow-xs active:scale-95"
                          title="Llenar columna con jugador seleccionado"
                        >
                          Llenar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleRedDivider(cIdx)}
                          className={`px-1 py-0.5 rounded text-[10px] font-bold border ${
                            col.hasRedDividerRight ? 'bg-red-600 text-white border-red-700' : 'bg-white text-orange-950 border-orange-200 hover:bg-orange-100'
                          }`}
                          title="Alternar línea roja"
                        >
                          |
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveColumn(cIdx)}
                          disabled={sheet.columns.length <= 1}
                          className="p-0.5 rounded text-orange-400 hover:text-rose-600 disabled:opacity-30"
                          title="Eliminar columna"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="mt-0.5 text-[9px] text-orange-900/80 leading-none">
                        Valor <strong className="text-emerald-700 font-black">{colCost.toFixed(2)}</strong> · Puntos{' '}
                        <strong className="text-orange-700 font-black">{colPrize.toFixed(2)}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add column button */}
              <button
                type="button"
                onClick={handleAddColumn}
                className="w-full py-2 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-950 text-xs font-bold transition-all border border-orange-300 flex items-center justify-center gap-1.5 shadow-xs active:scale-95"
              >
                <Grid className="w-3.5 h-3.5 text-orange-600" />
                <span>+ Agregar Otra Columna</span>
              </button>
            </div>
          )}

          {/* TAB 2: Base Rates & Sheet Info */}
          {sidebarTab === 'rates' && (
            <div
              className={`${
                is15SheetExpanded ? 'p-1.5 rounded-xl space-y-1.5 text-xs' : 'p-4 sm:p-5 rounded-2xl space-y-4'
              } bg-[#ffffff] border border-orange-200 shadow-md animate-fade-in text-[#431407]`}
            >
              <div className="flex items-center justify-between border-b border-orange-100 pb-2">
                <h2
                  className={`${
                    is15SheetExpanded ? 'text-xs' : 'text-sm'
                  } font-black text-[#431407] flex items-center gap-1.5`}
                >
                  <Calculator className={`${is15SheetExpanded ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-orange-600`} />
                  Tasa Base del Juego
                </h2>
                <span className="text-[10px] font-bold text-orange-900/70">
                  {sheet.columns.length} col. × {sheet.totalRows} filas
                </span>
              </div>

              {/* Base Rate 0.10 x 1.35 - Free-Form Manual Entry */}
              <div
                className={`${
                  is15SheetExpanded ? 'p-2 rounded-lg space-y-2' : 'p-3.5 sm:p-4 rounded-xl space-y-3.5'
                } bg-orange-50/90 border border-orange-200`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-lg bg-orange-500 text-white flex items-center justify-center shadow-xs">
                      <Coins className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <span className="text-xs font-black text-orange-950 uppercase tracking-wide block">
                        Valores Base por cada X1
                      </span>
                      <span className="text-[10px] text-orange-900/70 block">
                        Ingresa cualquier número manualmente (acepta decimales con punto o coma)
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Entrada Libre
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {/* 1. Valor Inicial del Juego (Entrada Base X1) */}
                  <div className="p-2.5 rounded-xl bg-white border border-emerald-400 shadow-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-black text-emerald-950 uppercase tracking-wider">
                        Valor Inicial del Juego (X1):
                      </label>
                      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Costo Casilla
                      </span>
                    </div>

                    <div className="relative flex items-center">
                      <span className="absolute left-3 text-emerald-600 font-bold text-base pointer-events-none">$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={manualCostStr}
                        onChange={(e) => handleCostInputChange(e.target.value)}
                        onBlur={handleCostInputBlur}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleApplyManualRates();
                        }}
                        placeholder="0.10"
                        className="w-full pl-7 pr-8 py-1.5 rounded-lg bg-emerald-50/40 border border-emerald-300 text-emerald-950 text-base font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all tabular-nums"
                      />
                      {manualCostStr && (
                        <button
                          type="button"
                          onClick={() => setManualCostStr('')}
                          className="absolute right-2 p-1 rounded-full text-emerald-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                          title="Borrar para escribir nuevo valor"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 2. Cuánto Paga el Bingo (Premio Bingo X1) */}
                  <div className="p-2.5 rounded-xl bg-white border border-orange-400 shadow-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[11px] font-black text-orange-950 uppercase tracking-wider">
                        Cuánto Paga el Bingo (X1):
                      </label>
                      <span className="text-[10px] font-extrabold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                        Premio Bingo
                      </span>
                    </div>

                    <div className="relative flex items-center">
                      <span className="absolute left-3 text-orange-600 font-bold text-base pointer-events-none">$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={manualPrizeStr}
                        onChange={(e) => handlePrizeInputChange(e.target.value)}
                        onBlur={handlePrizeInputBlur}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleApplyManualRates();
                        }}
                        placeholder="1.35"
                        className="w-full pl-7 pr-8 py-1.5 rounded-lg bg-orange-50/40 border border-orange-300 text-orange-950 text-base font-black focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white transition-all tabular-nums"
                      />
                      {manualPrizeStr && (
                        <button
                          type="button"
                          onClick={() => setManualPrizeStr('')}
                          className="absolute right-2 p-1 rounded-full text-orange-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                          title="Borrar para escribir nuevo valor"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 3. Cuánto Paga la Terna (Premio Terna X1 - OPCIONAL) */}
                  <div className={`p-2.5 rounded-xl bg-white border shadow-xs space-y-2 transition-all ${
                    ternaEnabled ? 'border-purple-400 ring-1 ring-purple-300/40' : 'border-slate-200 bg-slate-50/60'
                  }`}>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={ternaEnabled}
                          onChange={(e) => handleToggleTernaEnabled(e.target.checked)}
                          className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-gray-300 cursor-pointer"
                        />
                        <span className="text-[11px] font-black text-purple-950 uppercase tracking-wider">
                          Pagar Terna en esta partida
                        </span>
                      </label>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        ternaEnabled
                          ? 'text-purple-800 bg-purple-50 border-purple-200'
                          : 'text-slate-500 bg-slate-100 border-slate-200'
                      }`}>
                        {ternaEnabled ? 'Opcional (Activa)' : 'Opcional (Desactivada)'}
                      </span>
                    </div>

                    {ternaEnabled ? (
                      <div className="space-y-1 animate-fade-in">
                        <label className="block text-[10px] font-bold text-purple-900">
                          Cuánto Paga la Terna (X1):
                        </label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-purple-600 font-bold text-base pointer-events-none">$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={manualTernaStr}
                            onChange={(e) => handleTernaInputChange(e.target.value)}
                            onBlur={handleTernaInputBlur}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyManualRates();
                            }}
                            placeholder="0.50"
                            className="w-full pl-7 pr-8 py-1.5 rounded-lg bg-purple-50/40 border border-purple-300 text-purple-950 text-base font-black focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all tabular-nums"
                          />
                          {manualTernaStr && (
                            <button
                              type="button"
                              onClick={() => setManualTernaStr('')}
                              className="absolute right-2 p-1 rounded-full text-purple-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                              title="Borrar para escribir nuevo valor"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 font-semibold italic">
                        Solo se pagará el Bingo. Marca la casilla de arriba si esta partida también pagará Terna.
                      </p>
                    )}
                  </div>

                  {/* 4. Cuánto Paga el Ambo (Premio Ambo X1 - OPCIONAL: 2 números en una fila) */}
                  <div className={`p-2.5 rounded-xl bg-white border shadow-xs space-y-2 transition-all ${
                    amboEnabled ? 'border-sky-400 ring-1 ring-sky-300/40 bg-sky-50/20' : 'border-slate-200 bg-slate-50/60'
                  }`}>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={amboEnabled}
                          onChange={(e) => handleToggleAmboEnabled(e.target.checked)}
                          className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 border-gray-300 cursor-pointer"
                        />
                        <span className="text-[11px] font-black text-sky-950 uppercase tracking-wider">
                          Pagar Ambo (2 números) en esta partida
                        </span>
                      </label>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        amboEnabled
                          ? 'text-sky-800 bg-sky-50 border-sky-200'
                          : 'text-slate-500 bg-slate-100 border-slate-200'
                      }`}>
                        {amboEnabled ? 'Opcional (Activa)' : 'Opcional (Desactivada)'}
                      </span>
                    </div>

                    {amboEnabled ? (
                      <div className="space-y-1 animate-fade-in">
                        <label className="block text-[10px] font-bold text-sky-900">
                          Cuánto Paga el Ambo (X1):
                        </label>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-sky-600 font-bold text-base pointer-events-none">$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={manualAmboStr}
                            onChange={(e) => handleAmboInputChange(e.target.value)}
                            onBlur={handleAmboInputBlur}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyManualRates();
                            }}
                            placeholder="0.25"
                            className="w-full pl-7 pr-8 py-1.5 rounded-lg bg-sky-50/40 border border-sky-300 text-sky-950 text-base font-black focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-all tabular-nums"
                          />
                          {manualAmboStr && (
                            <button
                              type="button"
                              onClick={() => setManualAmboStr('')}
                              className="absolute right-2 p-1 rounded-full text-sky-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                              title="Borrar para escribir nuevo valor"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 font-semibold italic">
                        Marca la casilla si esta partida premiará Ambo (la primera fila en completar 2 números).
                      </p>
                    )}
                  </div>
                </div>

                {/* Explicit Apply Button */}
                <button
                  type="button"
                  onClick={handleApplyManualRates}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-amber-700 text-white font-black text-xs shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 active:scale-98 cursor-pointer"
                >
                  <Check className="w-4 h-4 text-white" />
                  <span>Aplicar y Guardar Valores en Todas las Columnas</span>
                </button>
              </div>

              {/* Title & Host Fields */}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-orange-900 uppercase tracking-wider mb-1">
                    Título de la Planilla:
                  </label>
                  <input
                    type="text"
                    value={sheet.title}
                    onChange={(e) => setSheet({ ...sheet, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-orange-950 focus:outline-none focus:border-orange-500 font-bold"
                    placeholder="Ej: BIENVENIDOS A LA FAMILIA TEOO"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-orange-900 uppercase tracking-wider mb-1">
                      Les Atiende:
                    </label>
                    <input
                      type="text"
                      value={sheet.hostName}
                      onChange={(e) => setSheet({ ...sheet, hostName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-orange-950 focus:outline-none focus:border-orange-500 font-semibold"
                      placeholder="Tu nombre o alias..."
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-orange-900 uppercase tracking-wider mb-1">
                      Yappy / Tel:
                    </label>
                    <input
                      type="text"
                      value={sheet.hostPhone}
                      onChange={(e) => setSheet({ ...sheet, hostPhone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-orange-200 text-orange-950 focus:outline-none focus:border-orange-500 font-mono font-bold"
                      placeholder="Tu número de Yappy o teléfono..."
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Players & Paint Brush */}
          {sidebarTab === 'players' && (
            <div
              className={`${
                is15SheetExpanded ? 'p-1.5 rounded-xl space-y-1.5 text-xs' : 'p-4 sm:p-5 rounded-2xl space-y-4'
              } bg-[#ffffff] border border-orange-200 shadow-md animate-fade-in text-[#431407]`}
            >
              <div className="flex items-center justify-between flex-wrap gap-1 border-b border-orange-100 pb-1">
                <h2
                  className={`${
                    is15SheetExpanded ? 'text-xs' : 'text-sm'
                  } font-black text-[#431407] flex items-center gap-1`}
                >
                  <Users className={`${is15SheetExpanded ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-orange-600`} />
                  Jugadores
                  <span className="text-[10px] font-bold text-orange-900/70">({sheet.players.length})</span>
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleClearAllPaidStatus}
                    className="px-1.5 py-0.5 rounded-lg text-[9.5px] font-black bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Desmarcar todos los números y jugadores como pagados"
                  >
                    <span>Desmarcar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAssignSameCellsForAllPlayers}
                    className="px-1.5 py-0.5 rounded-lg text-[9.5px] font-black bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Anotar automáticamente para todos los jugadores las mismas casillas que tenían en la partida anterior"
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-amber-700" />
                    <span>Mismos</span>
                  </button>
                </div>
              </div>

              {/* Tamaño de los montos de la barra de ganadores (GANO / DEBE / TOTAL) */}
              <div className="flex items-center justify-between gap-1 px-1.5 py-1 rounded-lg bg-orange-50 border border-orange-200 text-[10px] font-black text-orange-950">
                <span className="min-w-0 leading-tight" title="Tamaño de los montos GANO / DEBE / TOTAL de la barra de abajo">Números de la barra</span>
                <div className="inline-flex flex-shrink-0 items-center rounded-md border border-orange-300 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setNumberScale75((v) => Math.max(50, v - 10))}
                    className="px-1.5 py-0.5 hover:bg-orange-100 cursor-pointer active:scale-95"
                    title="Números más pequeños"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => setNumberScale75(100)}
                    className="px-1 py-0.5 border-x border-orange-200 tabular-nums hover:bg-orange-100 cursor-pointer"
                    title="Volver al tamaño normal"
                  >
                    {numberScale75}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setNumberScale75((v) => Math.min(200, v + 10))}
                    className="px-1.5 py-0.5 hover:bg-orange-100 cursor-pointer active:scale-95"
                    title="Números más grandes"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Players List with Active Selection and Financial Breakdown */}
              <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
                {sheet.players.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#fffaf5] border border-dashed border-orange-300 text-center space-y-1.5">
                    <Users className="w-6 h-6 text-orange-400 mx-auto" />
                    <p className="text-xs font-bold text-orange-950">No hay jugadores registrados</p>
                    <p className="text-[11px] text-orange-900/70">
                      Escribe el nombre abajo y presiona <strong className="text-orange-600">+ Agregar</strong> para comenzar.
                    </p>
                  </div>
                ) : (
                  sheet.players.map((player) => {
                    const isSelected = player.id === selectedPlayerId;
                    const assignedCells: BingoSheetCell[] = [];
                    sheet.columns.forEach((col) => {
                      col.cells.forEach((cell) => {
                        if (
                          cell.playerId === player.id ||
                          (cell.playerName && cell.playerName.toLowerCase().trim() === player.name.toLowerCase().trim())
                        ) {
                          assignedCells.push(cell);
                        }
                      });
                    });
                    const count = assignedCells.length;
                    const paidCellsCount = assignedCells.filter((c) => Boolean(c.isPaid)).length;
                    const unpaidCellsCount = count - paidCellsCount;
                    const isAllPaid = count > 0 && unpaidCellsCount === 0;
                    const isPartiallyPaid = paidCellsCount > 0 && unpaidCellsCount > 0;
                    const playerCost = stats.playerCosts[player.id] || 0;
                    const mults = stats.playerMultipliers[player.id] || {};

                    return (
                      <div
                        key={player.id}
                        onClick={() => setSelectedPlayerId(player.id)}
                        className={`px-1.5 py-1 rounded-lg cursor-pointer transition-all border ${
                          isSelected
                            ? 'bg-orange-100/90 border-orange-400 shadow-xs ring-2 ring-orange-400/50'
                            : 'bg-[#fffaf5] border-orange-200 hover:bg-orange-50'
                        }`}
                      >
                        <div className="flex items-center justify-between flex-wrap gap-x-1.5 gap-y-0.5">
                          {/* Player identity with overflow protection (nombre en su propia línea para que se vea completo) */}
                          <div className="flex items-center gap-1.5 min-w-0 flex-1 basis-full overflow-hidden">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/30 shadow-2xs flex-shrink-0"
                              style={{ backgroundColor: player.color }}
                            />
                            <span
                              className="text-xs font-black truncate"
                              style={{
                                color: player.textColor || '#000000',
                                textShadow:
                                  player.textColor && player.textColor !== '#000000'
                                    ? '0 1px 1px rgba(0,0,0,0.8)'
                                    : undefined,
                              }}
                              title={player.name}
                            >
                              {player.name}
                            </span>
                            {isSelected && (
                              <span className="text-[8px] font-black px-1 py-0.2 rounded bg-orange-500 text-white uppercase flex-shrink-0 tracking-tight">
                                Activo
                              </span>
                            )}
                          </div>

                          {/* Compact Action Buttons that never overflow */}
                          <div className="flex items-center gap-1 flex-shrink-0 flex-wrap justify-end">
                            {/* Tamaño del nombre de este jugador en sus casillas */}
                            <div
                              className="inline-flex items-center rounded-md border border-orange-300 bg-white overflow-hidden text-[9px] font-black text-orange-950"
                              onClick={(e) => e.stopPropagation()}
                              title={`Tamaño del nombre de ${player.name} en la planilla`}
                            >
                              <button
                                type="button"
                                onClick={() => changeNameScale75(player.id, player.name, -10)}
                                className="px-1 py-0.5 hover:bg-orange-100 cursor-pointer active:scale-95"
                                title="Nombre más pequeño"
                              >
                                A−
                              </button>
                              <button
                                type="button"
                                onClick={() => changeNameScale75(player.id, player.name, 100 - getNameScale75(player.id, player.name))}
                                className="px-0.5 py-0.5 border-x border-orange-200 tabular-nums hover:bg-orange-100 cursor-pointer"
                                title="Volver al tamaño normal"
                              >
                                {getNameScale75(player.id, player.name)}%
                              </button>
                              <button
                                type="button"
                                onClick={() => changeNameScale75(player.id, player.name, 10)}
                                className="px-1 py-0.5 hover:bg-orange-100 cursor-pointer active:scale-95"
                                title="Nombre más grande"
                              >
                                A+
                              </button>
                            </div>
                            {/* Mismos Button: compact micro-pill */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAssignSameCellsFromPreviousGame(player);
                              }}
                              className="px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tight transition-all flex items-center gap-0.5 shadow-2xs bg-amber-300 hover:bg-amber-200 text-amber-950 border border-amber-400 cursor-pointer active:scale-95 whitespace-nowrap"
                              title={`Anotar automáticamente las mismas casillas y números que ${player.name} tenía en la partida anterior`}
                            >
                              <RotateCcw className="w-2 h-2 text-amber-900" />
                              <span>Mismos</span>
                            </button>

                            {/* Paid Status & Incremental Pay Button */}
                            {isPartiallyPaid ? (
                              <div className="flex items-center gap-1">
                                <span className="text-[8.5px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300" title={`Pagó ${paidCellsCount} de ${count} casillas. Hay ${unpaidCellsCount} casillas nuevas pendientes.`}>
                                  {paidCellsCount}/{count}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkRemainingPlayerCellsPaid(player.id);
                                  }}
                                  className="px-1.5 py-0.5 rounded-md text-[8.5px] font-black tracking-tight transition-all bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-700 shadow-2xs whitespace-nowrap cursor-pointer active:scale-95"
                                  title={`Marcar las ${unpaidCellsCount} casillas nuevas como pagadas`}
                                >
                                  + Pagar {unpaidCellsCount}
                                </button>
                              </div>
                            ) : isAllPaid ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePlayerPaid(player.id);
                                }}
                                className="px-1 py-px rounded text-[8px] font-black tracking-tight transition-all flex items-center gap-0.5 shadow-2xs whitespace-nowrap bg-emerald-100 text-emerald-900 border border-emerald-300 hover:bg-emerald-200 cursor-pointer active:scale-95"
                                title="Pago Completo Confirmado. Clic para marcar como pendiente."
                              >
                                <span>✓ Pagado ({paidCellsCount})</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePlayerPaid(player.id);
                                }}
                                className="px-1 py-px rounded text-[8px] font-black tracking-tight transition-all flex items-center gap-0.5 shadow-2xs whitespace-nowrap bg-rose-100 text-rose-900 border border-rose-300 hover:bg-rose-200 cursor-pointer active:scale-95"
                                title="Pago Pendiente. Clic para marcar como Confirmado."
                              >
                                <span>Pendiente</span>
                              </button>
                            )}

                            {/* Delete Player Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePlayer(player.id);
                              }}
                              className="p-1 rounded-md text-orange-400 hover:text-rose-600 hover:bg-rose-100 transition-colors flex-shrink-0"
                              title={`Eliminar jugador ${player.name}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Financial & Multiplier breakdown */}
                        <div className="mt-0.5 flex items-center justify-between text-[9.5px] text-orange-950 pt-0.5 border-t border-orange-200/60">
                          <div className="text-orange-900/70 font-semibold truncate mr-1">
                            {count} c.
                            {Object.keys(mults).length > 0 && (
                              <span className="text-orange-700 font-bold ml-1">
                                ({Object.entries(mults).map(([m, c]) => `X${m}:${c}`).join(' ')})
                              </span>
                            )}
                          </div>

                          <div className="font-black flex-shrink-0">
                            Total:{' '}
                            <span className="text-emerald-700 font-black tabular-nums">
                              ${playerCost.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add New Player Form - Compact & Balanced when Expanded */}
              <form
                onSubmit={handleAddPlayer}
                className={`${is15SheetExpanded ? 'space-y-1.5 pt-0.5' : 'space-y-3 pt-1'}`}
              >
                <span
                  className={`${
                    is15SheetExpanded ? 'text-[10px]' : 'text-[11px]'
                  } font-bold text-orange-900 uppercase tracking-wider block`}
                >
                  Nuevo Jugador:
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    placeholder={
                      is15SheetExpanded ? 'Nombre del jugador...' : 'Escribe el nombre del jugador...'
                    }
                    className={`flex-1 min-w-0 ${
                      is15SheetExpanded
                        ? 'px-2 py-1 text-[11px] rounded-lg'
                        : 'px-3 py-2 text-xs rounded-xl'
                    } bg-white border border-orange-200 text-orange-950 focus:outline-none focus:border-orange-500 font-bold placeholder:text-orange-900/40`}
                  />
                  <button
                    type="submit"
                    className={`${
                      is15SheetExpanded
                        ? 'px-2.5 py-1 text-[10.5px] rounded-lg gap-1'
                        : 'px-3.5 py-2 text-xs rounded-xl gap-1'
                    } bg-orange-500 hover:bg-orange-600 text-white font-bold transition-all shadow-xs active:scale-95 cursor-pointer flex items-center justify-center flex-shrink-0 whitespace-nowrap`}
                    title="Agregar nuevo jugador"
                  >
                    <UserPlus
                      className={`${
                        is15SheetExpanded ? 'w-3 h-3' : 'w-3.5 h-3.5'
                      } flex-shrink-0`}
                    />
                    <span>Agregar</span>
                  </button>
                </div>

                {/* Paleta 1: Color de Fondo de Casilla (Más de 50 Colores Vivos) */}
                <div className={`${is15SheetExpanded ? 'space-y-0.5' : 'space-y-1'}`}>
                  <div className="flex items-center justify-between">
                    <span
                      className={`${
                        is15SheetExpanded ? 'text-[9px]' : 'text-[10px]'
                      } font-black text-orange-950 uppercase tracking-wider flex items-center gap-1`}
                    >
                      <Palette className="w-3 h-3 text-orange-600" />
                      <span>Fondo</span>
                    </span>
                    <span
                      className="w-4 h-4 rounded-full border border-black/30 shadow-2xs"
                      style={{ backgroundColor: newPlayerColor }}
                      title="Color de fondo seleccionado"
                    />
                  </div>
                  <div
                    className={`grid ${
                      is15SheetExpanded
                        ? 'grid-cols-8 gap-1 p-1 rounded-lg justify-items-center'
                        : 'grid-cols-11 gap-1.5 p-2 rounded-xl'
                    } bg-orange-50/70 border border-orange-200/90 max-h-24 overflow-y-auto scrollbar-thin`}
                  >
                    {BG_PALETTE_COLORS.map((c, idx) => (
                      <button
                        key={`preset_bg_${c.hex}_${c.name}_${idx}`}
                        type="button"
                        onClick={() => {
                          setNewPlayerColor(c.hex);
                          if (activePlayer) {
                            handleUpdatePlayerColor(activePlayer.id, c.hex);
                          }
                          // Con fondo negro, si las letras están en negro se pasan a blanco para que el nombre se vea
                          if (c.hex === '#000000') {
                            const currentText = ((activePlayer ? activePlayer.textColor : newPlayerTextColor) || '#000000').toLowerCase();
                            if (currentText === '#000000' || currentText === '#1e293b') {
                              setNewPlayerTextColor('#ffffff');
                              if (activePlayer) handleUpdatePlayerTextColor(activePlayer.id, '#ffffff');
                            }
                          }
                        }}
                        className={`${
                          is15SheetExpanded ? 'w-4 h-4' : 'w-5 h-5'
                        } rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                          newPlayerColor === c.hex
                            ? 'scale-125 border-white ring-2 ring-orange-600 shadow-md z-10'
                            : 'border-black/20 hover:scale-110 opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={`${c.name} (${c.hex})${activePlayer ? ` • Clic para aplicar a ${activePlayer.name}` : ''}`}
                      >
                        {newPlayerColor === c.hex && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: c.text || '#ffffff' }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Paleta 2: Color de Letras (Llamativos y Fosforescentes) */}
                <div className={`${is15SheetExpanded ? 'space-y-0.5' : 'space-y-1'}`}>
                  <div className="flex items-center justify-between">
                    <span
                      className={`${
                        is15SheetExpanded ? 'text-[9px]' : 'text-[10px]'
                      } font-black text-purple-950 uppercase tracking-wider flex items-center gap-1`}
                    >
                      <Type className="w-3 h-3 text-purple-600" />
                      <span>Letras</span>
                    </span>
                    <span
                      className="w-4 h-4 rounded-full border border-black/30 shadow-2xs"
                      style={{ backgroundColor: newPlayerTextColor }}
                      title="Color de letra seleccionado"
                    />
                  </div>
                  <div
                    className={`grid ${
                      is15SheetExpanded
                        ? 'grid-cols-8 gap-1 p-1 rounded-lg justify-items-center'
                        : 'grid-cols-10 gap-1.5 p-2 rounded-xl'
                    } bg-purple-50/70 border border-purple-200/90 max-h-24 overflow-y-auto scrollbar-thin`}
                  >
                    {FLUORESCENT_TEXT_COLORS.map((c, idx) => (
                      <button
                        key={`fluor_txt_${c.hex}_${c.name}_${idx}`}
                        type="button"
                        onClick={() => {
                          setNewPlayerTextColor(c.hex);
                          if (activePlayer) {
                            handleUpdatePlayerTextColor(activePlayer.id, c.hex);
                          }
                        }}
                        className={`${
                          is15SheetExpanded ? 'w-4 h-4' : 'w-5 h-5'
                        } rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                          newPlayerTextColor === c.hex
                            ? 'scale-125 border-white ring-2 ring-purple-600 shadow-md z-10'
                            : 'border-black/30 hover:scale-110 opacity-85 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={`${c.name} (${c.hex})${activePlayer ? ` • Clic para aplicar a ${activePlayer.name}` : ''}`}
                      >
                        {newPlayerTextColor === c.hex && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: c.hex === '#000000' ? '#ffffff' : '#000000' }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Vista Previa en Vivo del Texto con Fondo */}
                <div
                  className="p-1.5 rounded-xl border-2 border-black/40 flex items-center justify-between text-center shadow-xs"
                  style={{ backgroundColor: newPlayerColor }}
                >
                  <span className="text-[9px] font-black uppercase opacity-70 tracking-tight" style={{ color: newPlayerTextColor }}>
                    Vista:
                  </span>
                  <span
                    className="font-black uppercase text-xs tracking-tight truncate max-w-[170px]"
                    style={{
                      color: newPlayerTextColor,
                      textShadow: newPlayerTextColor !== '#000000' ? '0 1px 2px rgba(0,0,0,0.85), 0 0 1px rgba(0,0,0,0.95)' : undefined,
                    }}
                  >
                    {newPlayerName.trim() ? newPlayerName.toUpperCase() : activePlayer ? activePlayer.name.toUpperCase() : 'NOMBRE JUGADOR'}
                  </span>
                  <span className="text-[9px] font-mono font-bold" style={{ color: newPlayerTextColor }}>
                    #1
                  </span>
                </div>
              </form>
            </div>
          )}

          {/* TAB: Background Settings with Opacity Slider */}
          {sidebarTab === 'background' && (
            <SheetBackgroundSettings
              background={sheet.background}
              onChange={(newBg) => setSheet((prev) => ({ ...prev, background: newBg }))}
              onNotify={notify}
            />
          )}

          {/* Quick Statistics Card */}
          <div
            className={`${
              is15SheetExpanded ? 'p-2 rounded-xl space-y-2 text-xs' : 'p-4 rounded-2xl space-y-3'
            } bg-[#ffffff] border border-orange-200 shadow-md text-[#431407]`}
          >
            <h3
              className={`${
                is15SheetExpanded ? 'text-[11px]' : 'text-xs'
              } font-black text-orange-900 uppercase tracking-wider flex items-center gap-1.5`}
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-500" />
              Resumen General
            </h3>

            <div className={`grid grid-cols-2 ${is15SheetExpanded ? 'gap-1.5' : 'gap-2'}`}>
              <div className={`${is15SheetExpanded ? 'p-1.5 rounded-lg' : 'p-2.5 rounded-xl'} bg-[#fffaf5] border border-orange-200`}>
                <span className="text-[9.5px] text-orange-900/70 font-bold block leading-tight">Total Acumulado</span>
                <span
                  className={`${
                    is15SheetExpanded ? 'text-sm' : 'text-lg'
                  } font-black text-emerald-700 font-mono block mt-0.5 leading-tight`}
                >
                  ${stats.totalRecaudado.toFixed(2)}
                </span>
                <span className="text-[8.5px] text-orange-900/60 block mt-0.5 font-semibold">
                  {stats.filledCells}/{stats.totalCells} casillas
                </span>
              </div>

              <div className={`${is15SheetExpanded ? 'p-1.5 rounded-lg' : 'p-2.5 rounded-xl'} bg-[#fffaf5] border border-orange-200`}>
                <span className="text-[9.5px] text-orange-900/70 font-bold block leading-tight">Total Planilla (100%)</span>
                <span
                  className={`${
                    is15SheetExpanded ? 'text-sm' : 'text-lg'
                  } font-black text-orange-950 font-mono block mt-0.5 leading-tight`}
                >
                  ${stats.totalRecaudacionPosible.toFixed(2)}
                </span>
                <span className="text-[8.5px] text-orange-900/60 block mt-0.5 font-semibold">
                  {stats.emptyCells} restantes
                </span>
              </div>
            </div>
          </div>

          {/* Color de la plataforma (antes estaba abajo de toda la pantalla) */}
          {onSelectPlatformColor && platformColor && (
            <div className="p-1.5 rounded-xl bg-white border border-orange-200 shadow-md min-w-0 overflow-hidden [&_nav>div:last-child]:!hidden">
              <PlatformColorBar currentColor={platformColor} onSelectColor={onSelectPlatformColor} />
            </div>
          )}
        </aside>
        )}

        {/* Tira para volver a mostrar el panel */}
        {!panel75Open && (
          <button
            type="button"
            onClick={() => setPanel75Open(true)}
            className="no-print order-3 flex-shrink-0 w-5 rounded-l-lg border-2 border-black bg-orange-500 text-white font-black text-[11px] cursor-pointer hover:bg-orange-600 flex items-center justify-center"
            style={{ writingMode: 'vertical-rl' }}
            title="Mostrar el panel"
          >
            ◀ PANEL
          </button>
        )}

        {/* La planilla (izquierda, ocupa todo el espacio disponible) */}
        <div
          className={`order-1 flex-1 min-w-0 ${
            is15SheetExpanded ? 'h-full flex flex-col justify-center items-center overflow-hidden min-h-0' : 'w-full'
          }`}
        >
          <main
            className={`flex-1 w-full flex flex-col items-center print-container ${
              is15SheetExpanded ? 'justify-start h-full max-h-full overflow-y-auto overflow-x-hidden p-0.5 sm:p-1' : 'justify-center overflow-x-auto'
            }`}
          >
          {/* Winning Row Banner with automatic calculation of player earnings across Bingo, Terna, and Ambo */}
          {(() => {
            const isBingoActive = gameObjectives ? gameObjectives.bingo : (sheet.bingoEnabled !== false);
            const isTernaActive = gameObjectives ? gameObjectives.terna : Boolean(sheet.ternaEnabled);
            const isAmboActive = gameObjectives ? gameObjectives.ambo : Boolean(sheet.amboEnabled);

            const bannerBingoRow = isBingoActive
              ? activeWinningRow !== null
                ? activeWinningRow
                : completedRowLeaders && completedRowLeaders.length > 0
                ? completedRowLeaders[completedRowLeaders.length - 1]
                : null
              : null;

            const bannerTernaRow = isTernaActive
              ? activeTernaRow !== null
                ? activeTernaRow
                : currentMatchTernaRow !== null && currentMatchTernaRow !== undefined
                ? currentMatchTernaRow
                : null
              : null;

            const bannerAmboRow = isAmboActive
              ? activeAmboRow !== null
                ? activeAmboRow
                : currentMatchAmboRow !== null && currentMatchAmboRow !== undefined
                ? currentMatchAmboRow
                : null
              : null;

            const hasBanner =
              !isWinningBannerDismissed &&
              (bannerBingoRow !== null || bannerTernaRow !== null || bannerAmboRow !== null);

            if (!hasBanner) return null;

            return (
              <div className={'no-print w-full mb-2 ' + (is15SheetExpanded ? 'max-w-full' : 'max-w-[1100px]')}>
                <BingoWinningRowBanner
                  large={is15SheetExpanded}
                  winningRowNumber={bannerBingoRow}
                  winningBall={manualBingoBall ?? currentMatchBingoBall ?? winningBall}
                  ternaRowNumber={bannerTernaRow}
                  ternaBall={manualTernaBall ?? currentMatchTernaBall}
                  amboRowNumber={bannerAmboRow}
                  amboBall={manualAmboBall ?? currentMatchAmboBall}
                  sheet={sheet}
                  onClose={() => setIsWinningBannerDismissed(true)}
                  onMarkPlayerGanoPaid={handleMarkPlayerGanoPaid}
                  playerSummaryList={playerSummaryList}
                />
              </div>
            );
          })()}

          {/* Bloque fijo (barra + planilla): ocupa siempre el alto completo. Si el cuadro rojo crece,
              empuja este bloque hacia abajo sin encoger la planilla, y se recorre con scroll. */}
          <div
            className={is15SheetExpanded ? 'w-full flex flex-col items-center flex-shrink-0 min-h-0' : 'contents'}
            style={is15SheetExpanded ? { height: '100%' } : undefined}
          >
          {/* Paper Canvas */}
          <div
            id="bingo-sheet-print"
            className={`printable-sheet relative overflow-hidden bg-white text-black rounded-xl shadow-2xl border-[3px] border-black transition-all ${
              is15SheetExpanded
                ? 'w-full max-w-[1280px] h-full max-h-full flex flex-col min-h-0 p-1 sm:p-1.5'
                : 'w-full p-2.5 sm:p-3.5 shadow-xl'
            }`}
            style={{
              maxWidth: is15SheetExpanded ? '100%' : `${Math.max(780, 80 + sheet.columns.length * 125)}px`,
            }}
          >
            {/* Background Layer with controllable Opacity & Anti-Brightness Filter */}
            {sheet.background?.enabled && sheet.background.url && (
              <div
                className="absolute inset-0 pointer-events-none z-0 transition-opacity duration-150"
                style={{
                  backgroundImage: `url("${sheet.background.url}")`,
                  backgroundSize:
                    sheet.background.fit === 'tile'
                      ? '140px 140px'
                      : sheet.background.fit === 'contain'
                      ? 'contain'
                      : 'cover',
                  backgroundPosition: 'center',
                  backgroundRepeat: sheet.background.fit === 'tile' ? 'repeat' : 'no-repeat',
                  opacity: sheet.background.opacity ?? 0.18,
                  filter: `brightness(${sheet.background.brightness ?? 0.92})`,
                }}
              />
            )}

            {/* Inner Content Layer */}
            <div className={`relative z-10 ${is15SheetExpanded ? 'h-full flex flex-col min-h-0' : ''}`}>
              {/* Encabezado: Les atiende, título y Yappy (letras grandes, sin precios ni cuadro dorado) */}
              <div
                className={'flex items-center justify-between border-b-[2px] border-black gap-2 sm:gap-3 select-none flex-shrink-0 ' + (is15SheetExpanded ? 'pb-0.5 mb-1' : 'pb-1 mb-1.5')}
                style={{ containerType: 'inline-size' }}
              >
                {/* Izquierda: Les atiende */}
                <div className="border-[2px] border-black rounded-md bg-white flex items-center px-1.5 sm:px-2 py-0.5 gap-1 sm:gap-1.5 flex-shrink-0">
                  <span
                    className="font-black text-black uppercase tracking-tight whitespace-nowrap leading-none"
                    style={{ fontSize: 'clamp(10px, 1.6cqw, 17px)' }}
                  >
                    LES ATIENDE:
                  </span>
                  <span
                    className="font-black tracking-wide text-black uppercase truncate max-w-[140px] sm:max-w-[240px] leading-none"
                    style={{ fontSize: 'clamp(12px, 2cqw, 21px)' }}
                    title={sheet.hostName || 'LES ATIENDE'}
                  >
                    {(sheet.hostName || 'ADMINISTRACIÓN').toUpperCase()}
                  </span>
                </div>

                {/* Centro: título que se ajusta solo para verse completo */}
                <SheetHeaderFitTitle
                  text={(sheet.title && sheet.title !== 'PLANILLA OFICIAL') ? sheet.title.toUpperCase() : 'BIENVENIDOS A LA FAMILIA TEOO'}
                />

                {/* Derecha: Yappy */}
                <div className="border-[2px] border-black rounded-md bg-white flex items-center px-1.5 sm:px-2 py-0.5 gap-1 sm:gap-1.5 flex-shrink-0">
                  <span
                    className="font-black text-black uppercase tracking-tight whitespace-nowrap leading-none"
                    style={{ fontSize: 'clamp(10px, 1.6cqw, 17px)' }}
                  >
                    YAPPY:
                  </span>
                  <span
                    className="font-black tracking-wider text-black uppercase whitespace-nowrap leading-none"
                    style={{ fontSize: 'clamp(12px, 2cqw, 21px)' }}
                    title={sheet.hostPhone || 'YAPPY'}
                  >
                    {sheet.hostPhone || '6341-9199'}
                  </span>
                </div>
              </div>

              {/* THE GRID TABLE */}
              <div
                className={`w-full border-[3px] border-black overflow-hidden bg-white/95 flex flex-col ${
                  is15SheetExpanded ? 'flex-1 min-h-0' : ''
                }`}
              >
              {/* Columns Header Row: AUTOSUMA + SECUENCIA (A | T | B) + BIG X1, X2, X3... MULTIPLIERS */}
              <div
                className="grid divide-x-[2.5px] divide-black border-b-[3px] border-black bg-slate-100 text-center select-none flex-shrink-0"
                style={{
                  gridTemplateColumns: `${seqColWidth}px repeat(${sheet.columns.length}, minmax(0, 1fr))`,
                }}
              >
                {/* Left Column Header: AUTOSUMA DE LÍNEAS + SECUENCIA (A | T | B) */}
                <div className="flex flex-col bg-slate-200 border-r-[2.5px] border-black overflow-hidden select-none justify-between">
                  {/* Conteo Exacto de Líneas de la Planilla (Suma de los multiplicadores de las columnas) */}
                  <div
                    className="py-1 px-1 bg-[#581c87] text-white flex items-center justify-center select-none text-center"
                    title={`Líneas de esta planilla: ${totalLineas} líneas (suma del valor/multiplicador de cada columna abierta). Líneas acumuladas en el turno: ${activeShiftLines}.`}
                  >
                    <div className="flex flex-col items-center leading-none">
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-black font-mono leading-none tracking-tight text-yellow-300 drop-shadow-xs">
                          {totalLineas}
                        </span>
                        <span className="text-[7.5px] sm:text-[8px] font-black uppercase text-purple-100 tracking-wider leading-none">
                          LÍN
                        </span>
                      </div>
                      {activeShiftLines > 0 && activeShiftLines !== totalLineas && (
                        <span className="text-[6.5px] sm:text-[7px] text-purple-200 font-bold leading-none mt-0.5" title={`Turno acumulado: ${activeShiftLines} líneas`}>
                          Turno: {activeShiftLines}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* SECUENCIA Banner */}
                  <div className="bg-[#facc15] text-black font-black uppercase text-[8px] sm:text-[9px] tracking-wider text-center py-0.5 border-t border-b border-black leading-none flex items-center justify-between gap-0.5 px-0.5">
                    <button
                      type="button"
                      onClick={() => setSeqOffset((o) => Math.max(0, o - 5))}
                      disabled={seqOffset === 0}
                      className="no-print px-1 rounded bg-black/10 hover:bg-black/25 disabled:opacity-30 cursor-pointer leading-none"
                      title="Subir en la secuencia (partidas anteriores)"
                    >
                      ▲
                    </button>
                    <span className="truncate">
                      {seqOffset > 0 ? 'SEC ' + (seqOffset + 1) + '-' + (seqOffset + seqVisibleRows) : 'SECUENCIA'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSeqOffset((o) => Math.min(SEQ_MAX_SLOTS - seqVisibleRows, o + 5))}
                      disabled={seqOffset >= SEQ_MAX_SLOTS - seqVisibleRows}
                      className="no-print px-1 rounded bg-black/10 hover:bg-black/25 disabled:opacity-30 cursor-pointer leading-none"
                      title="Bajar en la secuencia (más casillas para anotar partidas)"
                    >
                      ▼
                    </button>
                  </div>

                  {/* Sub-headers: Only show AMB, TER, BIN if their option is active in the bolillero */}
                  <div className={`grid ${seqGridColsClass} divide-x divide-purple-300 bg-[#581c87] text-white font-black text-[8px] sm:text-[9px] py-0.5 text-center leading-none uppercase`}>
                    {isAmboActive && (
                      <span
                        title="Ambo (AMB) - Anota aquí el número de Ambo"
                        className="cursor-help hover:bg-sky-700 bg-sky-950/40 text-sky-200 transition-colors"
                      >
                        AMB
                      </span>
                    )}
                    {isTernaActive && (
                      <span
                        title="Terna (TER) - Anota aquí el número de Terna"
                        className="cursor-help hover:bg-purple-700 transition-colors"
                      >
                        TER
                      </span>
                    )}
                    {isBingoActive && (
                      <span
                        title="Bingo (BIN) - Anota aquí el número de Bingo"
                        className="cursor-help hover:bg-purple-700 transition-colors"
                      >
                        BIN
                      </span>
                    )}
                    {activeSeqColsCount === 0 && (
                      <span className="text-purple-200">-</span>
                    )}
                  </div>
                </div>

                {/* Individual Columns: SOLO, DOBLE, TRIPLE, CUARTA, QUINTA + BIG X1, X2, X3... HEADERS */}
                {sheet.columns.map((col, cIdx) => {
                  const mult = col.multiplier || 1;
                  const multName =
                    mult === 1
                      ? 'SOLO'
                      : mult === 2
                      ? 'DOBLE'
                      : mult === 3
                      ? 'TRIPLE'
                      : mult === 4
                      ? 'CUARTA'
                      : mult === 5
                      ? 'QUINTA'
                      : `X${mult}`;

                  return (
                    <div
                      key={col.id}
                      className={`relative group select-none flex flex-col h-full ${
                        col.hasRedDividerRight ? 'border-r-[4px] !border-r-red-600' : ''
                      }`}
                    >
                      {/* Cuadro ajustado del multiplicador: más compacto en altura, pero con fuente X y número más gruesa */}
                      <button
                        type="button"
                        onClick={() => {
                          pushUndoSnapshot();
                          handleCycleColumnMultiplier(cIdx);
                        }}
                        className={`w-full h-full py-0.5 px-0.5 flex items-center justify-center overflow-hidden transition-colors active:scale-95 cursor-pointer ${
                          mult >= 2 ? 'bg-[#facc15] hover:bg-[#fde047]' : 'bg-white hover:bg-amber-50'
                        }`}
                        style={{ containerType: 'inline-size' }}
                        title={`Columna ${multName} (X${mult}). Clic para alternar multiplicador.`}
                      >
                        {/* Multiplicador X1, X2... grande y grueso. Se ajusta al ancho de la columna
                            (con más columnas, más angosto) sin cambiar el alto del cuadro. */}
                        <span
                          className="font-black text-black leading-none whitespace-nowrap"
                          style={{
                            fontSize: mult >= 10 ? 'clamp(14px, 42cqw, 40px)' : 'clamp(16px, 56cqw, 46px)',
                            fontWeight: 900,
                            WebkitTextStroke: '1.2px black',
                            letterSpacing: '-0.04em',
                          }}
                        >
                          X{mult}
                        </span>
                      </button>

                      {/* Quick action buttons on hover (hidden when printing) */}
                      <div className="no-print absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity z-10">
                        <button
                          type="button"
                          onClick={() => setEditingColumnIndex(cIdx)}
                          className="p-0.5 rounded bg-slate-800 text-white text-[8px] font-bold"
                          title="Configurar columna"
                        >
                          <Edit3 className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFillColumn(cIdx)}
                          className="p-0.5 rounded bg-blue-600 text-white text-[8px] font-bold"
                          title="Llenar las casillas vacías de la columna con el jugador activo"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleRedDivider(cIdx)}
                          className={`p-0.5 rounded text-[8px] font-bold ${
                            col.hasRedDividerRight ? 'bg-red-600 text-white' : 'bg-slate-300 text-black'
                          }`}
                          title="Alternar línea divisoria roja"
                        >
                          |
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Grid Rows (1 to totalRows) */}
              <div ref={rows75Ref} className={`flex flex-col divide-y-2 divide-black ${is15SheetExpanded ? 'flex-1 min-h-0' : ''}`}>
                {Array.from({ length: sheet.totalRows }).map((_, rIdx) => {
                  const rowNumber = rIdx + 1;
                  const isBingoActive = gameObjectives ? gameObjectives.bingo : (sheet.bingoEnabled !== false);
                  const isTernaActive = gameObjectives ? gameObjectives.terna : Boolean(sheet.ternaEnabled);
                  const isAmboActive = gameObjectives ? gameObjectives.ambo : Boolean(sheet.amboEnabled);

                  const isBingoCompleted = isBingoActive && completedRowLeaders.includes(rowNumber);
                  const isWinningRow = isBingoActive && (activeWinningRow === rowNumber || isBingoCompleted);
                  const isTernaRow =
                    isTernaActive &&
                    (activeTernaRow === rowNumber || currentMatchTernaRow === rowNumber);
                  const isAmboRow =
                    isAmboActive &&
                    (activeAmboRow === rowNumber || currentMatchAmboRow === rowNumber);

                  return (
                    <div
                      key={rowNumber}
                      className={`grid divide-x-[2px] divide-black transition-all relative ${
                        is15SheetExpanded ? 'flex-1 min-h-0' : 'h-[28px] sm:h-[30px] min-h-[28px]'
                      }`}
                      style={{
                        gridTemplateColumns: `${seqColWidth}px repeat(${sheet.columns.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {/* LÍNEA / RESALTADO DE BINGO MÁS TRANSPARENTE (Detrás del texto en z-0 para no tapar los nombres) */}
                      {isWinningRow && (
                        <div
                          className="pointer-events-none absolute right-0 inset-y-0 bg-amber-400/25 border-y-2 border-red-500/50 z-0 rounded-r-md transition-all shadow-xs"
                          style={{ left: `${seqColWidth + 3}px` }}
                          title={`¡BINGO en Fila #${rowNumber}!`}
                        />
                      )}

                      {/* RESALTADO DE TERNA EN VERDE CLARITO (Detrás del texto en z-0 para no tapar los nombres) */}
                      {isTernaRow && !isWinningRow && (
                        <div
                          className="pointer-events-none absolute right-0 inset-y-0 bg-emerald-200/35 border-y-2 border-emerald-400/50 z-0 rounded-r-md transition-all shadow-xs"
                          style={{ left: `${seqColWidth + 3}px` }}
                          title={`¡TERNA en Fila #${rowNumber}!`}
                        />
                      )}

                      {/* RESALTADO DE AMBO EN CELESTE CLARITO (Detrás del texto en z-0 para no tapar los nombres) */}
                      {isAmboRow && !isWinningRow && !isTernaRow && (
                        <div
                          className="pointer-events-none absolute right-0 inset-y-0 bg-sky-200/35 border-y-2 border-sky-400/50 z-0 rounded-r-md transition-all shadow-xs"
                          style={{ left: `${seqColWidth + 3}px` }}
                          title={`¡AMBO en Fila #${rowNumber}! (2 números completados antes)`}
                        />
                      )}

                      {/* Left Cell: SECUENCIA (Only shows active bolillero lines: AMB, TER, BIN) */}
                      {(() => {
                        const seqSlot = rowNumber + seqOffset;
const isCurrentMatchRow = activeSequenceRow === seqSlot;
                        const customEntry = customSeqEntries[seqSlot];

                        const aValStr =
                          customEntry?.ambo !== undefined && customEntry.ambo !== null && Number(customEntry.ambo) > 0
                            ? String(customEntry.ambo)
                            : '';

                        const tValStr =
                          customEntry?.terna !== undefined && customEntry.terna !== null && Number(customEntry.terna) > 0
                            ? String(customEntry.terna)
                            : '';

                        const bValStr =
                          customEntry?.bingo !== undefined && customEntry.bingo !== null && Number(customEntry.bingo) > 0
                            ? String(customEntry.bingo)
                            : '';

                        return (
                          <div
                            className={`group/seq relative grid ${seqGridColsClass} divide-x divide-black text-center select-none transition-colors border-r-[2.5px] border-black ${
                              isCurrentMatchRow
                                ? 'bg-amber-100/80 text-black font-black ring-1 ring-amber-400'
                                : 'bg-slate-50 text-black'
                            }`}
                            title={`Secuencia #${seqSlot} - Escribe directamente el número para calcular premios automáticamente.`}
                          >
                            {/* A (Ambo) - Only rendered if Ambo is active in the bolillero */}
                            {isAmboActive && (
                              <div
                                className={`flex items-center justify-center transition-colors ${
                                  isAmboRow ? 'bg-sky-200 text-sky-950 font-black' : 'bg-sky-50/40 hover:bg-sky-100/70'
                                }`}
                                style={{ containerType: 'inline-size', overflow: 'hidden', position: 'relative' }}
                              >
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={aValStr}
                                  onChange={(e) => handleInlineSeqChange(seqSlot, 'ambo', e.target.value)}
                                  placeholder="-"
                                  className="w-full h-full bg-transparent text-center font-black text-sky-950 leading-none focus:outline-none focus:bg-sky-100 placeholder:text-slate-300 placeholder:font-bold"
                                  data-seq75="1"
                                  style={seqStyleFor(aValStr)}
                                  title={`Anotar número de AMBO en secuencia #${seqSlot}`}
                                />
                              </div>
                            )}

                            {/* T (Terna) - Only rendered if Terna is active in the bolillero */}
                            {isTernaActive && (
                              <div
                                className={`flex items-center justify-center transition-colors ${
                                  isTernaRow ? 'bg-emerald-200 text-emerald-950 font-black' : 'hover:bg-emerald-100/70'
                                }`}
                                style={{ containerType: 'inline-size', overflow: 'hidden', position: 'relative' }}
                              >
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={tValStr}
                                  onChange={(e) => handleInlineSeqChange(seqSlot, 'terna', e.target.value)}
                                  placeholder="-"
                                  className="w-full h-full bg-transparent text-center font-black text-slate-950 leading-none focus:outline-none focus:bg-emerald-100 placeholder:text-slate-300 placeholder:font-bold"
                                  data-seq75="1"
                                  style={seqStyleFor(tValStr)}
                                  title={`Anotar número de TERNA en secuencia #${seqSlot}`}
                                />
                              </div>
                            )}

                            {/* B (Bingo) - Only rendered if Bingo is active in the bolillero */}
                            {isBingoActive && (
                              <div
                                className={`flex items-center justify-center transition-colors ${
                                  isWinningRow ? 'bg-amber-300 text-amber-950 font-black' : 'hover:bg-amber-100/70'
                                }`}
                                style={{ containerType: 'inline-size', overflow: 'hidden', position: 'relative' }}
                              >
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={bValStr}
                                  onChange={(e) => handleInlineSeqChange(seqSlot, 'bingo', e.target.value)}
                                  placeholder="-"
                                  className="w-full h-full bg-transparent text-center font-black text-slate-950 leading-none focus:outline-none focus:bg-amber-200 placeholder:text-slate-300 placeholder:font-bold"
                                  data-seq75="1"
                                  style={seqStyleFor(bValStr)}
                                  title={`Anotar número de BINGO en secuencia #${seqSlot}`}
                                />
                              </div>
                            )}

                            {activeSeqColsCount === 0 && (
                              <div className="flex items-center justify-center text-[10px] font-bold text-slate-400">
                                #{rowNumber}
                              </div>
                            )}

                            {/* Quick edit modal button on hover */}
                            {activeSeqColsCount > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditSeqRow(rowNumber);
                                }}
                                className="no-print absolute -top-1 -right-1 opacity-0 group-hover/seq:opacity-100 p-0.5 bg-purple-900 text-yellow-300 rounded-full shadow-xs hover:scale-110 transition-all z-30 cursor-pointer"
                                title="Abrir ventana para editar secuencia de esta fila"
                              >
                                <Edit3 className="w-2 h-2" />
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {/* Cells for each column in this row */}
                      {sheet.columns.map((col, cIdx) => {
                        const cell = col.cells[rIdx] || { rowNumber };
                        const hasPlayer = Boolean(cell.playerName || cell.playerId);
                        const isCellPaid = hasPlayer && Boolean(cell.isPaid);
                        const cellBg = cell.color || 'transparent';
                        const neonBorderColor = getVibrantNeonColor(cell.color);

                        // Borde interno condicional de exactamente 1px de grosor, color neón vibrante correspondiente al color asignado a la casilla
                        // Sin alterar fondo, tamaño ni alineación
                        const innerShadows: string[] = [];
                        if (isCellPaid) {
                          innerShadows.push(`inset 0 0 0 1px ${neonBorderColor}`);
                        }
                        if (isWinningRow) {
                          innerShadows.push('inset 0 0 0 2px rgba(239, 68, 68, 0.75)');
                        } else if (isTernaRow) {
                          innerShadows.push('inset 0 0 0 2px rgba(16, 185, 129, 0.75)');
                        }

                        return (
                          <div
                            key={`${col.id}_${rowNumber}`}
                            onClick={() => handleCellClick(cIdx, rIdx)}
                            className={`relative px-1 py-0.5 flex items-center cursor-pointer select-none transition-colors group overflow-hidden ${
                              col.hasRedDividerRight ? 'border-r-[4px] !border-r-red-600' : ''
                            } ${
                              !hasPlayer && !isWinningRow && !isTernaRow ? 'hover:bg-slate-100' : ''
                            }`}
                            style={{
                              backgroundColor: cellBg,
                              boxShadow: innerShadows.length > 0 ? innerShadows.join(', ') : undefined,
                            }}
                            title={`Columna X${col.multiplier || 1}, Casilla #${rowNumber}${
                              cell.playerName ? ` (${cell.playerName.toUpperCase()}${isCellPaid ? ' - PAGO CONFIRMADO' : ' - PAGO PENDIENTE'})` : ' (Vacía, clic para asignar)'
                            }${isWinningRow ? ' ★ ¡Fila con BINGO!' : isTernaRow ? ' ★ ¡Fila con TERNA!' : ''}`}
                          >
                            {/* Número de casilla: altura completa igual a la casilla, más grande, grueso y visible */}
                            <div
                              onClick={(e) => {
                                if (hasPlayer) {
                                  e.stopPropagation();
                                  handleToggleCellPaid(cIdx, rIdx);
                                }
                              }}
                              className={`self-stretch flex items-center justify-center shrink-0 mr-[2px] sm:mr-[2.5px] z-20 select-none ${
                                hasPlayer ? 'cursor-pointer hover:scale-105 active:scale-95' : ''
                              }`}
                              title={
                                hasPlayer
                                  ? isCellPaid
                                    ? 'Casilla Pagada (Clic para marcar como pendiente)'
                                    : 'Casilla Pendiente de Pago (Clic para marcar como pagada)'
                                  : undefined
                              }
                            >
                              {isCellPaid ? (
                                <span
                                  className="h-[calc(100%-3px)] min-w-[17px] sm:min-w-[18px] px-0.5 rounded-xs border-[2px] border-red-600 flex items-center justify-center font-black font-sans text-[11px] sm:text-[12px] md:text-[13px] text-red-600 leading-none bg-red-50/95 shadow-2xs"
                                  style={{ fontSize: `${Math.round(cellNumberPx * 0.92)}px` }}
                                >
                                  {rowNumber}
                                </span>
                              ) : (
                                <span
                                  className="h-full flex items-center justify-center font-black font-sans text-[12px] sm:text-[13.5px] md:text-[14.5px] leading-none text-black select-none tracking-tight"
                                  style={{
                                    fontWeight: 900,
                                    WebkitTextStroke: '0.45px black',
                                    fontSize: `${cellNumberPx}px`,
                                  }}
                                >
                                  {rowNumber}
                                </span>
                              )}
                            </div>

                            {/* Player Name / Tag: centrado en el espacio restante de la casilla sin margen excesivo pero sin chocar con el número */}
                            <div className="flex-1 min-w-0 h-full flex items-center justify-center text-center z-10 pointer-events-none overflow-hidden pr-0.5">
                              {hasPlayer ? (() => {
                                const playerForCell = sheet.players.find(
                                  (p) =>
                                    p.id === cell.playerId ||
                                    (cell.playerName && p.name.toLowerCase().trim() === cell.playerName.toLowerCase().trim())
                                );
                                const effectiveTextColor = cell.textColor || playerForCell?.textColor || '#000000';
                                const adaptiveStyle = getAdaptiveCellNameStyle(
                                  cell.playerName,
                                  sheet.columns.length,
                                  is15SheetExpanded,
                                  cellFontSizeScale,
                                  effectiveTextColor
                                );
                                return (
                                  <CellFitName
                                    text={cell.playerName || ''}
                                    scalePercent={cellFontSizeScale}
                                    extraScale={getNameScale75(cell.playerId, cell.playerName) / 100}
                                    style={adaptiveStyle.style}
                                  />
                                );
                              })() : (
                                <span className={`no-print text-[8px] sm:text-[8.5px] opacity-0 group-hover:opacity-100 font-black uppercase block leading-none ${
                                  isWinningRow ? 'text-red-700 opacity-70' : isTernaRow ? 'text-emerald-700 opacity-70' : 'text-slate-400'
                                }`}>
                                  + ASIGNAR
                                </span>
                              )}
                            </div>

                            {/* Winning & Terna Indicator Icons */}
                            {isWinningRow && hasPlayer && (
                              <div
                                className="absolute top-0.5 right-0.5 pointer-events-none z-10 text-[10px]"
                                title="¡Casilla ganadora en fila BINGO!"
                              >
                                🏆
                              </div>
                            )}
                            {isTernaRow && !isWinningRow && hasPlayer && (
                              <div
                                className="absolute top-0.5 right-0.5 pointer-events-none z-10 text-[10px]"
                                title="¡Casilla en fila de TERNA!"
                              >
                                ⭐
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* BOTTOM SUMMARY ROWS: NOMBRE, GANO, DEBE, TOTAL (Independiente de las columnas de la planilla) */}
              {/* La barra de ganadores se puede ocultar para que la planilla crezca */}
              {bar75Open ? (
              <div className="border-t-[2.5px] border-black flex flex-col bg-slate-50 flex-shrink-0 select-none overflow-hidden">
                <div className="flex w-full overflow-x-auto scroll-rojo">
                  {/* Fixed Left Header Column (Matching width of SECUENCIA column in top grid!) */}
                  <div
                    className="flex-shrink-0 sticky left-0 z-20 bg-slate-100 border-r-[2.5px] border-black flex flex-col select-none"
                    style={{
                      width: `${seqColWidth}px`,
                      minWidth: `${seqColWidth}px`,
                      maxWidth: `${seqColWidth}px`,
                    }}
                  >
                    {/* Header 1: NOMBRE */}
                    <div
                      className={`${
                        is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[28px]'
                      } bg-[#d8b4fe] text-purple-950 font-black text-[clamp(9px,1.6vh,16px)] uppercase tracking-tight flex items-center justify-center border-b border-black`}
                    >
                      NOMBRE
                    </div>
                    {/* Header 2: GANO */}
                    <div
                      className={`${
                        is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                      } bg-[#fde047] text-amber-950 font-black text-[clamp(9px,1.6vh,16px)] uppercase tracking-tight flex items-center justify-center border-b border-black`}
                    >
                      GANO
                    </div>
                    {/* Header 3: DEBE */}
                    <div
                      className={`${
                        is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                      } bg-[#fef08a] text-amber-950 font-black text-[clamp(9px,1.6vh,16px)] uppercase tracking-tight flex items-center justify-center border-b border-black`}
                    >
                      DEBE
                    </div>
                    {/* Header 4: TOTAL */}
                    <div
                      className={`${
                        is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                      } bg-[#facc15] text-amber-950 font-black text-[clamp(9px,1.6vh,16px)] uppercase tracking-tight flex items-center justify-center`}
                    >
                      TOTAL
                    </div>
                  </div>

                  {/* Right Player Columns (One column per registered player, independent of top sheet columns) */}
                  {/* Con muchos jugadores no se achican: se corre de lado (scroll horizontal) para ver a los demás */}
                  <div className="flex-1 flex min-w-0 overflow-x-auto scroll-rojo">
                    {playerSummaryList.length === 0 ? (
                      <div className={`flex-1 flex items-center justify-center ${is15SheetExpanded ? 'h-[clamp(92px,15vh,190px)] text-[clamp(10px,1.6vh,16px)]' : 'h-[106px] text-xs'} px-3 text-slate-400 italic font-bold uppercase bg-white`}>
                        <span>+ Agrega jugadores para ver saldos</span>
                      </div>
                    ) : (
                      playerSummaryList.map((p) => {
                        const isNegative = p.total < 0;
                        const isPositive = p.total > 0;

                        return (
                          <div
                            key={p.id}
                            className="min-w-max flex-[1_0_auto] flex flex-col border-r border-black text-center group/pcol overflow-hidden"
                            // Ancho según el largo del nombre (alto de la fila × letras); min-w-max: nunca menos que el saldo
                            style={{
                              width: `max(80px, calc(clamp(23px, 3.75vh, 47.5px) * ${(0.48 * Math.max(3, p.name.trim().length) * (cellFontSizeScale / 100)).toFixed(2)} + 14px))`,
                            }}
                          >
                            {/* Row 1: NOMBRE */}
                            <div
                              onClick={() => setSelectedPlayerId(p.id)}
                              className={`${
                                is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[28px]'
                              } px-0.5 sm:px-1 flex items-center justify-center overflow-hidden font-black uppercase cursor-pointer hover:opacity-90 border-b border-black transition-opacity`}
                              style={{
                                backgroundColor: p.color ? `${p.color}dd` : '#f3e8ff',
                                color: '#000000',
                                // El ancho lo pone la columna (según el largo del nombre); así el nombre no la empuja
                                contain: 'inline-size',
                              }}
                              title={`${p.name.toUpperCase()}. Clic para pintar casillas con este jugador.`}
                            >
                              <div className="flex items-center justify-center gap-0.5 w-full h-full min-w-0 overflow-hidden">
                                {(() => {
                                  const pObj = sheet.players.find(
                                    (pl) =>
                                      pl.id === p.id ||
                                      pl.name.toLowerCase().trim() === p.name.toLowerCase().trim()
                                  );
                                  const effTextColor = p.textColor || pObj?.textColor || '#000000';
                                  const pNameStyle = getAdaptiveCellNameStyle(
                                    p.name,
                                    6,
                                    is15SheetExpanded,
                                    cellFontSizeScale,
                                    effTextColor
                                  );
                                  return (
                                    <div className="flex-1 min-w-0 h-full">
                                      <CellFitName
                                        text={p.name}
                                        scalePercent={cellFontSizeScale}
                                        style={pNameStyle.style}
                                        heightRatio={0.7}
                                      />
                                    </div>
                                  );
                                })()}
                                {p.isBingoWinner && (
                                  <span
                                    className="text-[8px] font-black bg-amber-400 text-amber-950 px-0.5 py-0.2 rounded border border-black leading-none"
                                    title="Ganador de BINGO en esta partida"
                                  >
                                    B
                                  </span>
                                )}
                                {p.isTernaWinner && (
                                  <span
                                    className="text-[8px] font-black bg-emerald-500 text-white px-0.5 py-0.2 rounded border border-black leading-none"
                                    title="Ganador de TERNA en esta partida"
                                  >
                                    T
                                  </span>
                                )}
                                {p.isAmboWinner && (
                                  <span
                                    className="text-[8px] font-black bg-sky-500 text-white px-0.5 py-0.2 rounded border border-black leading-none"
                                    title="Ganador de AMBO en esta partida"
                                  >
                                    A
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Row 2: GANO */}
                            <div
                              onClick={() => {
                                setEditingPlayerBalance({
                                  id: p.id,
                                  name: p.name,
                                  currentGano: p.totalGano,
                                  currentDebe: p.debe,
                                });
                                setManualGanoStr(p.totalGano.toString());
                                setManualDebeStr(p.debe.toString());
                              }}
                              className={`${
                                is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                              } px-1 flex items-center justify-center gap-1 overflow-hidden leading-none font-black tabular-nums text-[12px] sm:text-[13px] tracking-tight border-b border-black cursor-pointer hover:bg-yellow-100 transition-colors relative group/ganocell ${
                                p.totalGano > 0 ? 'text-emerald-950 bg-emerald-100/90' : 'text-black bg-[#fefce8]'
                              }`}
                              style={{ fontSize: `min(clamp(14px, ${((2.7 * cellFontSizeScale * numberScale75) / 10000).toFixed(2)}vh, ${Math.round(32 * numberScale75 / 100)}px)` }}
                              title={`${p.name.toUpperCase()} - Ganado Acumulado: $${p.previousWon.toFixed(2)}${
                                p.currentWon > 0
                                  ? ` + Esta Partida: $${p.currentWon.toFixed(2)}${
                                      p.currentBingoWon > 0 ? ` [Bingo: $${p.currentBingoWon.toFixed(2)}]` : ''
                                    }${p.currentTernaWon > 0 ? ` [Terna: $${p.currentTernaWon.toFixed(2)}]` : ''}${
                                      p.currentAmboWon > 0 ? ` [Ambo: $${p.currentAmboWon.toFixed(2)}]` : ''
                                    }`
                                  : ''
                              } = $${p.totalGano.toFixed(2)}. Clic para ajustar o marcar premio como pagado.`}
                            >
                              <span className="font-black drop-shadow-2xs" style={{ WebkitTextStroke: '0.9px currentColor', letterSpacing: '0.02em' }}>
                                {p.totalGano.toFixed(2)}
                              </span>

                              {/* Quick 1-click button in the bottom section to mark GANO as paid/sent (sets GANO to 0.00) */}
                              {p.totalGano > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkPlayerGanoPaid(p.id, p.name);
                                  }}
                                  className="no-print p-[0.1em] rounded bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 leading-none flex items-center justify-center shadow-sm transition-all cursor-pointer flex-shrink-0"
                                  title={`Marcar premio de ${p.name.toUpperCase()} como enviado/pagado (deja GANO en 0.00)`}
                                >
                                  <Check style={{ width: '0.48em', height: '0.48em' }} strokeWidth={4} />
                                </button>
                              )}
                            </div>

                            {/* Row 3: DEBE */}
                            <div
                              onClick={() => {
                                setEditingPlayerBalance({
                                  id: p.id,
                                  name: p.name,
                                  currentGano: p.totalGano,
                                  currentDebe: p.debe,
                                });
                                setManualGanoStr(p.totalGano.toString());
                                setManualDebeStr(p.debe.toString());
                              }}
                              className={`${
                                is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                              } px-0.5 sm:px-1 flex items-center justify-center overflow-hidden leading-none font-black tabular-nums text-[12px] sm:text-[13px] tracking-tight border-b border-black cursor-pointer hover:bg-yellow-100 transition-colors ${
                                p.debe > 0 ? 'text-rose-950 bg-rose-100/80' : 'text-black bg-[#fefce8]'
                              }`}
                              style={{ fontSize: `min(clamp(14px, ${((2.7 * cellFontSizeScale * numberScale75) / 10000).toFixed(2)}vh, ${Math.round(32 * numberScale75 / 100)}px)` }}
                              title={`${p.name.toUpperCase()} debe $${p.debe.toFixed(2)}${
                                p.previousDebt > 0 ? ` (Deuda anterior: $${p.previousDebt.toFixed(2)})` : ''
                              }. Clic para abonar o liquidar.`}
                            >
                              <span className="font-black drop-shadow-2xs" style={{ WebkitTextStroke: '0.9px currentColor', letterSpacing: '0.02em' }}>
                                {p.debe.toFixed(2)}
                              </span>
                              {/* Botón rápido: pagó lo que debe (DEBE en 0.00) */}
                              {p.debe > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkPlayerDebePaid(p.id, p.name);
                                  }}
                                  className="no-print ml-[0.2em] p-[0.1em] rounded bg-red-600 text-white hover:bg-red-700 active:scale-95 leading-none flex items-center justify-center shadow-sm transition-all cursor-pointer flex-shrink-0"
                                  title={`Marcar como pagado lo que debe ${p.name.toUpperCase()} (deja DEBE en 0.00)`}
                                >
                                  <Check style={{ width: '0.48em', height: '0.48em' }} strokeWidth={4} />
                                </button>
                              )}
                              {/* Desmarcar el pago confirmado */}
                              {p.debe <= 0 && playerHasPaidCells(p.id, p.name) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUnmarkPlayerDebePaid(p.id, p.name);
                                  }}
                                  className="no-print ml-[0.2em] p-[0.1em] rounded bg-slate-500 text-white hover:bg-slate-600 active:scale-95 leading-none flex items-center justify-center shadow-sm transition-all cursor-pointer flex-shrink-0"
                                  title={`Desmarcar el pago de ${p.name.toUpperCase()} (vuelve a quedar pendiente)`}
                                >
                                  <RotateCcw style={{ width: '0.48em', height: '0.48em' }} strokeWidth={4} />
                                </button>
                              )}
                            </div>

                            {/* Row 4: TOTAL */}
                            <div
                              onClick={() => {
                                setEditingPlayerBalance({
                                  id: p.id,
                                  name: p.name,
                                  currentGano: p.totalGano,
                                  currentDebe: p.debe,
                                });
                                setManualGanoStr(p.totalGano.toString());
                                setManualDebeStr(p.debe.toString());
                              }}
                              className={`${
                                is15SheetExpanded ? 'h-[clamp(23px,3.75vh,47.5px)]' : 'h-[26px]'
                              } px-0.5 sm:px-1 flex items-center justify-center overflow-hidden leading-none font-black tabular-nums text-[12px] sm:text-[13.5px] tracking-tight cursor-pointer hover:opacity-90 transition-opacity relative group/totcell ${
                                isNegative
                                  ? 'text-red-950 bg-red-200/95'
                                  : isPositive
                                  ? 'text-emerald-950 bg-emerald-200/95'
                                  : 'text-black bg-amber-100/90'
                              }`}
                              style={{ fontSize: `min(clamp(14px, ${((2.7 * cellFontSizeScale * numberScale75) / 10000).toFixed(2)}vh, ${Math.round(32 * numberScale75 / 100)}px)` }}
                              title={`Saldo final de ${p.name.toUpperCase()}: Ganó $${p.totalGano.toFixed(2)} - Debe $${p.debe.toFixed(2)} = $${p.total.toFixed(2)}. Clic para ajustar o reiniciar saldo a $0.`}
                            >
                              <span className="font-black drop-shadow-2xs" style={{ WebkitTextStroke: '0.9px currentColor', letterSpacing: '0.02em' }}>
                                {isNegative
                                  ? `-${Math.abs(p.total).toFixed(2)}`
                                  : isPositive
                                  ? `+${p.total.toFixed(2)}`
                                  : '0.00'}
                              </span>

                              {/* Quick Reset to $0.00 Button on Hover when saldo != 0 */}
                              {p.total !== 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleResetIndividualPlayerBalance(p.id, p.name);
                                  }}
                                  className="no-print ml-[0.25em] px-[0.25em] py-[0.15em] rounded bg-black text-yellow-300 hover:bg-zinc-800 font-black tracking-tight leading-none flex items-center gap-[0.1em] shadow-sm flex-shrink-0 cursor-pointer active:scale-95"
                                  style={{ fontSize: '0.36em' }}
                                  title={`Reiniciar saldo de ${p.name.toUpperCase()} a $0.00 (Marcar como pagado)`}
                                >
                                  <RotateCcw style={{ width: '1em', height: '1em' }} />
                                  <span>$0</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setBar75Open(true)}
                  className="no-print flex-shrink-0 w-full py-0.5 border-t-[2.5px] border-black bg-black text-yellow-300 text-[11px] font-black tracking-wide cursor-pointer hover:bg-zinc-800"
                  title="Mostrar la barra de ganadores"
                >
                  ▲ GANADORES
                </button>
              )}
            </div>

          </div>
        </div>
          </div>
      </main>
      </div>

      {/* Ventanita "Hoy": secuencia y partidas guardadas del día (se cierra tocando afuera) */}
      {seq75Open && (
        <div className="no-print fixed inset-0 z-50" onClick={() => setSeq75Open(false)}>
          <div
            className="absolute top-10 right-2 w-64 max-w-[92vw] max-h-[75vh] flex flex-col gap-1 p-1.5 rounded-xl border-2 border-black bg-[#fffaf5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSeq75Open(false)}
              className="flex-shrink-0 flex items-center justify-between px-2 py-1 rounded-lg bg-orange-100/90 border border-orange-200 text-[11px] font-black text-orange-950 cursor-pointer hover:bg-orange-200"
              title="Cerrar"
            >
              <span>Hoy</span>
              <span>✕</span>
            </button>
            <div className="flex-1 min-h-0 overflow-y-auto">
            <GameSequenceBar
              sequence={todayGameSequence}
              todaySavedGames={todaySavedGames}
              activeRowLeader={activeWinningRow}
              onSelectRowLeader={(row) => {
                setActiveWinningRow(row);
                notify(`Fila #${row} seleccionada en la planilla.`);
              }}
              onOpenGameSnapshot={onOpenGameSnapshot}
              onAddSequenceItem={onAddSequenceItem}
              onClearSequence={() => {
                setCustomSeqEntries({});
                setActiveWinningRow(null);
                setActiveTernaRow(null);
                setActiveAmboRow(null);
                setManualBingoBall(null);
                setManualTernaBall(null);
                setManualAmboBall(null);
                if (onClearSequence) onClearSequence();
                notify('Barra de secuencia vaciada correctamente.');
              }}
              onStartNewGame={onStartNewGame}
              onOpenSavedGamesGallery={onOpenSavedGamesGallery}
              savedGamesCount={savedGamesCount}
              mode={mode}
              orientation="vertical"
              onUndo={handleUndo}
              undoCount={sheetUndoStack.length}
              onShowPreviousGameResults={handleShowPreviousGameResults}
              isAdmin={currentUser?.role === 'admin'}
              onDeleteGameItem={(item) => {
                void deleteGamePermanently(item);
                notify(`Partida #${item.round} eliminada.`);
              }}
            />
            </div>
          </div>
        </div>
      )}
      </div>
      </div>
      )}

      {/* Direct Previous Game Results Modal */}
      {directPreviousGameItem && (
        <GameSheetSnapshotModal
          isOpen={!!directPreviousGameItem}
          item={directPreviousGameItem}
          onClose={() => setDirectPreviousGameItem(null)}
        />
      )}

    </div>
  );
};
