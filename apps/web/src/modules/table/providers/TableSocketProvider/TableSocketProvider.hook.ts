"use client";

import {
  LATENCY_PING_INTERVAL_MS,
  LATENCY_PING_MIN_GAP_MS,
  ROLL_REVEAL_DELAY_MS,
  type ICharacterFeaturesEvent,
  type ICharacterImages,
  type IRollPending,
  type IRollResult,
  type ISession,
} from "@magista/shared";
import { useEffect, useState } from "react";

import { createTableSocket } from "@/core/services/socket";
import { currentAccountId, useApp, useAppStoreApi } from "@/modules/shell/store";
import { checkSession } from "@/modules/table/services";
import {
  LATENCY_PING_TIMEOUT_MS,
  PENDING_ROLL_GRACE_MS,
  SERVER_DISCONNECT_REASON,
} from "@/modules/table/table.constants";

import { createSessionResumer } from "./TableSocketProvider.utils";

/**
 * Opens one realtime connection for the table and mirrors presence, roll history and new rolls into the store.
 * Connecting on the next tick avoids opening and killing a socket during React's dev double mount.
 * When the server drops the connection (password changed or logout in another tab) or refuses the handshake, the
 * session resumer reconnects or clears the session so the gate sends the visitor to the login screen.
 * After an interruption it only counts as connected once the session is known to be of the same account: if another one
 * logged in through another tab, this tab starts over as that account.
 */
export function useTableSocketProvider() {
  const [socket] = useState(() => (typeof window === "undefined" ? null : createTableSocket()));
  const store = useAppStoreApi();
  const setConnection = useApp((state) => state.setConnection);
  const setLatency = useApp((state) => state.setLatency);
  const setMembers = useApp((state) => state.setMembers);
  const pushRoll = useApp((state) => state.pushRoll);
  const setRolls = useApp((state) => state.setRolls);
  const addPendingRoll = useApp((state) => state.addPendingRoll);
  const dropPendingRoll = useApp((state) => state.dropPendingRoll);
  const setSession = useApp((state) => state.setSession);
  const applyLibraryImages = useApp((state) => state.applyLibraryImages);
  const applySheetImages = useApp((state) => state.applySheetImages);
  const applyLibraryFeatures = useApp((state) => state.applyLibraryFeatures);
  const applySheetFeatures = useApp((state) => state.applySheetFeatures);

  useEffect(() => {
    if (!socket) return;
    const resumer = createSessionResumer({
      check: async () => (await checkSession()).status,
      connect: () => socket.connect(),
      expire: () => setSession(null),
    });
    let interrupted = false;
    let returned: ISession | null = null;
    const accountCheck = createSessionResumer({
      check: async () => {
        const check = await checkSession();
        returned = check.status === "active" ? check.session : null;
        return check.status;
      },
      connect: () => {
        if (!socket.connected || !returned) return;
        if (returned.account.id !== currentAccountId(store.getState())) {
          setSession(returned);
          window.location.reload();
          return;
        }
        interrupted = false;
        setConnection("connected");
      },
      expire: () => setSession(null),
    });
    const onConnect = () => {
      resumer.connected();
      if (interrupted) accountCheck.dropped();
      else setConnection("connected");
    };
    const onDisconnect = () => {
      interrupted = true;
      accountCheck.connected();
      setConnection("disconnected");
    };
    const onServerDisconnect = (reason: string) => {
      onDisconnect();
      if (reason === SERVER_DISCONNECT_REASON) resumer.dropped();
    };
    const onConnectError = () => {
      onDisconnect();
      if (!socket.active) resumer.refused();
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onServerDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("presence:update", setMembers);
    const pendingTimers = new Map<string, number>();
    const onResult = (roll: IRollResult) => {
      window.clearTimeout(pendingTimers.get(roll.id));
      pendingTimers.delete(roll.id);
      pushRoll(roll);
    };
    socket.on("roll:result", onResult);
    const onPending = (pending: IRollPending) => {
      addPendingRoll(pending);
      window.clearTimeout(pendingTimers.get(pending.id));
      pendingTimers.set(
        pending.id,
        window.setTimeout(() => {
          pendingTimers.delete(pending.id);
          dropPendingRoll(pending.id);
        }, ROLL_REVEAL_DELAY_MS + PENDING_ROLL_GRACE_MS),
      );
    };
    socket.on("roll:pending", onPending);
    socket.on("roll:history", setRolls);
    const onImages = (images: ICharacterImages) => {
      applyLibraryImages(images);
      applySheetImages(images);
    };
    socket.on("character:images", onImages);
    const onFeatures = (event: ICharacterFeaturesEvent) => {
      applyLibraryFeatures(event);
      applySheetFeatures(event);
    };
    socket.on("character:features", onFeatures);
    const connectTimer = window.setTimeout(() => socket.connect(), 0);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onServerDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("presence:update", setMembers);
      socket.off("roll:result", onResult);
      socket.off("roll:pending", onPending);
      for (const timer of pendingTimers.values()) window.clearTimeout(timer);
      socket.off("roll:history", setRolls);
      socket.off("character:images", onImages);
      socket.off("character:features", onFeatures);
      window.clearTimeout(connectTimer);
      resumer.dispose();
      accountCheck.dispose();
      socket.disconnect();
    };
  }, [
    socket,
    store,
    setConnection,
    setMembers,
    pushRoll,
    setRolls,
    addPendingRoll,
    dropPendingRoll,
    setSession,
    applyLibraryImages,
    applySheetImages,
    applyLibraryFeatures,
    applySheetFeatures,
  ]);

  useEffect(() => {
    if (!socket) return;
    let lastSent = Number.NEGATIVE_INFINITY;
    let sequence = 0;
    const measure = () => {
      const started = performance.now();
      if (!socket.connected || started - lastSent < LATENCY_PING_MIN_GAP_MS) return;
      lastSent = started;
      const current = ++sequence;
      socket.timeout(LATENCY_PING_TIMEOUT_MS).emit("presence:ping", (error: Error | null) => {
        if (current !== sequence || !socket.connected) return;
        setLatency(error ? null : Math.round(performance.now() - started));
      });
    };
    socket.on("connect", measure);
    const timer = window.setInterval(measure, LATENCY_PING_INTERVAL_MS);
    return () => {
      socket.off("connect", measure);
      window.clearInterval(timer);
    };
  }, [socket, setLatency]);

  return { socket };
}
