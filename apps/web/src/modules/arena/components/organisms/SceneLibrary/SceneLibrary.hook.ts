"use client";

import {
  isErrorResult,
  type IArenaBoardInput,
  type IArenaFolder,
  type IArenaScene,
} from "@magista/shared";
import { createElement, useCallback, useEffect, useRef, useState } from "react";

import { toMediaUrl } from "@/core/services/http";
import { ARENA_FOLDERS_STORAGE_KEY, SCENE_TEXTS } from "@/modules/arena/arena.constants";
import {
  createArenaFolder,
  createArenaScene,
  deleteArenaFolder,
  deleteArenaScene,
  fetchArenaLibrary,
  moveArenaLibraryItem,
  renameArenaFolder,
  renameArenaScene,
  setArenaSceneBoard,
  setArenaSceneMapFromAsset,
} from "@/modules/arena/services";
import type { ITreeMove } from "@/modules/library/library.types";
import type { ITreeLeafSlots } from "@/modules/library/components";
import { currentAccountId, useApp, useAppStoreApi } from "@/modules/shell/store";
import { useTableSocket } from "@/modules/table/providers";

import type { ISceneFormValues } from "../SceneFormDialog";
import type { SceneDialog, SceneLibraryProps } from "./SceneLibrary.types";
import { parseExpandedFolders, sceneFolderMenu } from "./SceneLibrary.utils";
import { SceneTreeLeaf } from "./subcomponents";

/**
 * The GM scene library: loads scenes and folders (again on every Arena change and whenever the connection comes
 * back, even when the tab was opened without it), keeps the open folders on this device, moves items with drag and drop (shown at once, undone if the API refuses) and runs the
 * create, rename, map and delete dialogs. Opening a scene shows it on the GM screen only; "Colocar no ar"
 * shows it to the whole table.
 */
export function useSceneLibrary({
  liveSceneId,
  viewingSceneId,
  onPreview,
  onGoLive,
}: SceneLibraryProps) {
  const store = useAppStoreApi();
  const socket = useTableSocket();
  const library = useApp((state) => state.arena.library);
  const expandedFolderIds = useApp((state) => state.arena.expandedFolderIds);
  const toggleFolder = useApp((state) => state.toggleArenaFolder);
  const expandFolders = useApp((state) => state.expandArenaFolders);
  const [dialog, setDialog] = useState<SceneDialog | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    store.getState().startArenaLibraryLoad();
    const accountId = currentAccountId(store.getState());
    const result = await fetchArenaLibrary();
    if (seq !== loadSeq.current || accountId !== currentAccountId(store.getState())) return;
    if (isErrorResult(result)) store.getState().failArenaLibraryLoad(result.error);
    else store.getState().finishArenaLibraryLoad(result.payload);
  }, [store]);

  useEffect(() => {
    try {
      store
        .getState()
        .setArenaFolders(
          parseExpandedFolders(window.localStorage.getItem(ARENA_FOLDERS_STORAGE_KEY)),
        );
    } catch {
      store.getState().setArenaFolders([]);
    }
    void load();
  }, [load, store]);

  useEffect(() => {
    if (!socket) return;
    const onChange = () => void load();
    socket.on("arena:scene", onChange);
    socket.on("connect", onChange);
    return () => {
      socket.off("connect", onChange);
      socket.off("arena:scene", onChange);
    };
  }, [socket, load]);

  useEffect(() => {
    if (library.status !== "ready") return;
    try {
      window.localStorage.setItem(ARENA_FOLDERS_STORAGE_KEY, JSON.stringify(expandedFolderIds));
    } catch {
      return;
    }
  }, [expandedFolderIds, library.status]);

  const fail = (error: string) => {
    setNotice(error);
    void load();
  };

  const onMove = useCallback(
    async (move: ITreeMove) => {
      if (move.kind !== "folder" && move.kind !== "scene") return;
      const snapshot = store.getState().applyArenaLibraryMove(move);
      const result = await moveArenaLibraryItem({ ...move, kind: move.kind });
      if (!isErrorResult(result)) return;
      store.getState().restoreArenaLibrary(snapshot);
      setNotice(result.error);
      void load();
    },
    [store, load],
  );

  const folderMenu = useCallback((folder: IArenaFolder) => sceneFolderMenu(folder, setDialog), []);

  const renderLeaf = useCallback(
    (scene: IArenaScene, slots: ITreeLeafSlots) =>
      createElement(SceneTreeLeaf, {
        scene,
        slots,
        live: scene.id === liveSceneId,
        viewing: scene.id === viewingSceneId,
        onDialog: setDialog,
        onPreview,
        onGoLive,
      }),
    [liveSceneId, viewingSceneId, onPreview, onGoLive],
  );

  const portraitOf = useCallback(
    (scene: IArenaScene) => toMediaUrl(scene.mapThumbUrl ?? scene.mapUrl),
    [],
  );

  const sendMap = (sceneId: string, { picked }: ISceneFormValues) =>
    picked ? setArenaSceneMapFromAsset(sceneId, picked.id) : null;

  const submitScene = async (values: ISceneFormValues): Promise<string | null> => {
    const { name } = values;
    if (dialog?.type !== "createScene") return null;
    const created = await createArenaScene(name, dialog.folderId);
    if (isErrorResult(created)) return created.error;
    if (dialog.folderId) expandFolders([dialog.folderId]);
    setDialog(null);
    onPreview(created.payload.id);
    const sending = sendMap(created.payload.id, values);
    if (sending) {
      const uploaded = await sending;
      if (isErrorResult(uploaded)) setNotice(`${SCENE_TEXTS.mapNotSent} ${uploaded.error}`);
    }
    return null;
  };

  const submitFolder = async ({ name }: ISceneFormValues): Promise<string | null> => {
    if (dialog?.type === "createFolder") {
      const result = await createArenaFolder(name, dialog.parentId);
      if (isErrorResult(result)) return result.error;
      if (dialog.parentId) expandFolders([dialog.parentId]);
    } else if (dialog?.type === "renameFolder") {
      const result = await renameArenaFolder(dialog.folder.id, name);
      if (isErrorResult(result)) return result.error;
    }
    setDialog(null);
    return null;
  };

  const submitRename = async ({ name }: ISceneFormValues): Promise<string | null> => {
    if (dialog?.type !== "renameScene") return null;
    const result = await renameArenaScene(dialog.scene.id, name);
    if (isErrorResult(result)) return result.error;
    setDialog(null);
    return null;
  };

  const submitMap = async (values: ISceneFormValues): Promise<string | null> => {
    if (dialog?.type !== "changeMap") return null;
    const sending = sendMap(dialog.scene.id, values);
    if (!sending) return null;
    const result = await sending;
    if (isErrorResult(result)) return result.error;
    setDialog(null);
    return null;
  };

  const submitBoard = async (board: IArenaBoardInput): Promise<string | null> => {
    if (dialog?.type !== "board") return null;
    const result = await setArenaSceneBoard(dialog.scene.id, board);
    if (isErrorResult(result)) return result.error;
    setDialog(null);
    return null;
  };

  const confirmDelete = async () => {
    const current = dialog;
    if (current?.type === "deleteScene") {
      const result = await deleteArenaScene(current.scene.id);
      if (isErrorResult(result)) fail(result.error);
    } else if (current?.type === "deleteFolder") {
      const result = await deleteArenaFolder(current.folder.id);
      if (isErrorResult(result)) fail(result.error);
    }
    setDialog((open) => (open === current ? null : open));
  };

  return {
    status: library.status,
    error: library.error,
    scenes: library.scenes,
    folders: library.folders,
    expandedFolderIds,
    query,
    setQuery,
    searching: query.trim() !== "",
    toggleFolder,
    expandFolders,
    onMove,
    folderSummary: SCENE_TEXTS.summary,
    folderMenu,
    renderLeaf,
    portraitOf,
    dialog,
    closeDialog: () => setDialog(null),
    newScene: () => setDialog({ type: "createScene", folderId: null }),
    newFolder: () => setDialog({ type: "createFolder", parentId: null }),
    notice,
    dismissNotice: () => setNotice(null),
    submitScene,
    submitFolder,
    submitRename,
    submitMap,
    submitBoard,
    confirmDelete,
    retry: () => void load(),
  };
}
