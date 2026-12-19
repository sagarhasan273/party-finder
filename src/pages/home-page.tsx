/**
 * home-page.tsx: the whole finder, centered on one page. No login.
 *
 *   1. Enter Riot ID, what you need, and your rank.
 *   2. The server matches you with parties of nearby rank (socket.io /val5th).
 *   3. You land in a LiveKit room: voice, mute, who's talking, chat, party code.
 *
 * Layout: on desktop the lobby is a two-column grid. On phones it becomes
 * three tabs (Squad / Chat / Code) with an unread badge on Chat.
 */
import React, { useState, useEffect, useCallback } from "react";

import { alpha, useTheme } from "@mui/material/styles";
import {
  Box,
  Tab,
  Tabs,
  Badge,
  Alert,
  Button,
  Select,
  MenuItem,
  TextField,
  Typography,
  InputLabel,
  FormControl,
  ToggleButton,
  useMediaQuery,
  CircularProgress,
  ToggleButtonGroup,
} from "@mui/material";

import { CONFIG } from "../config-global";
import { fonts, tokens } from "../theme/theme";
import { Talk2ActiveCard } from "../components/talk2active-card";
import { useSocket, useLiveKitRoom } from "../contexts/socket-context";
import {
  LobbyChat,
  PartyCodeShare,
  ConnectedPlayers,
} from "../sections/lobby-room";
import {
  NEEDS,
  rankColor,
  BrandMark,
  ANY_SERVER,
  nearbyRange,
  detectRegion,
  REGION_LABELS,
  VALORANT_RANKS,
  VALORANT_REGIONS,
} from "../sections/finder-ui";

import type {
  MatchData,
  Telemetry,
  QueueState,
  ChatMessage,
  LobbyUpdate,
  HistoryStats,
  SearchRequest,
  DataChannelPayload,
} from "../contexts/socket-context";

const RIOT_ID = /^.{3,16}#[A-Za-z0-9]{3,5}$/;
const SAVED = "val5th-finder";

interface Form {
  riotId: string;
  need: number;
  rank: string;
  /** Required. Empty until detected from the IP or picked. */
  region: string;
  server: string;
}

/** "AP-Mumbai (India)" -> region and server. */
const splitKey = (key: string) => {
  const dash = key.indexOf("-");
  return dash < 0
    ? { region: key, server: key }
    : { region: key.slice(0, dash), server: key.slice(dash + 1) };
};

const loadForm = (): Form => {
  const fallback: Form = {
    riotId: "",
    need: 1,
    rank: "Gold 2",
    region: "",
    server: ANY_SERVER,
  };
  try {
    const saved = JSON.parse(
      localStorage.getItem(SAVED) ?? "{}",
    ) as Partial<Form>;
    return {
      riotId: typeof saved.riotId === "string" ? saved.riotId : fallback.riotId,
      need: NEEDS.some((n) => n.need === saved.need)
        ? saved.need!
        : fallback.need,
      rank: VALORANT_RANKS.includes(saved.rank ?? "")
        ? saved.rank!
        : fallback.rank,
      ...(saved.region && VALORANT_REGIONS[saved.region]
        ? {
            region: saved.region,
            server: VALORANT_REGIONS[saved.region].includes(saved.server ?? "")
              ? saved.server!
              : ANY_SERVER,
          }
        : { region: "", server: ANY_SERVER }),
    };
  } catch {
    return fallback;
  }
};

const card = {
  position: "relative",
  width: "100%",
  p: { xs: 2.5, sm: 3 },
  bgcolor: alpha(tokens.surface, 0.92),
  border: `1px solid ${tokens.line}`,
  borderRadius: "6px",
  "&::before": {
    content: '""',
    position: "absolute",
    top: -1,
    left: "50%",
    transform: "translateX(-50%)",
    width: 48,
    height: 2,
    bgcolor: tokens.accent,
  },
} as const;

const StatsCard: React.FC<{ telemetry: Telemetry; history: HistoryStats }> = ({
  telemetry,
  history,
}) => {
  // Servers people search on: live searchers first, then all-time searches.
  const live = telemetry.queueByServer ?? {};
  const allTime = history.searches ?? {};
  const rows = Array.from(
    new Set([...Object.keys(live), ...Object.keys(allTime)]),
  )
    .map((key) => ({
      key,
      ...splitKey(key),
      live: live[key] ?? 0,
      total: allTime[key] ?? 0,
    }))
    .filter((r) => r.region in VALORANT_REGIONS)
    .sort((a, b) => b.live - a.live || b.total - a.total)
    .slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const stats = [
    { label: "Online now", value: telemetry.onlinePlayers, color: tokens.live },
    {
      label: "Searching",
      value: telemetry.playersInQueue ?? telemetry.inQueueCount,
      color: tokens.accent,
    },
    {
      label: "Connected so far",
      value: history.totalVisits,
      color: tokens.text,
    },
  ];
  return (
    <Box component="section" aria-label="Stats" sx={card}>
      <Box
        sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1 }}
      >
        {stats.map((s) => (
          <Box key={s.label}>
            <Typography
              sx={{
                fontFamily: fonts.display,
                fontWeight: 800,
                fontSize: { xs: "1.6rem", sm: "1.9rem" },
                lineHeight: 1,
                color: s.color,
              }}
            >
              {s.value.toLocaleString()}
            </Typography>
            <Typography
              sx={{ mt: 0.6, fontSize: "0.74rem", color: tokens.muted }}
            >
              {s.label}
            </Typography>
          </Box>
        ))}
      </Box>

      <Typography
        variant="subtitle2"
        sx={{ mt: 2.5, mb: 1.25, textAlign: "left" }}
      >
        Where players search
      </Typography>
      {rows.length === 0 ? (
        <Typography
          sx={{ color: tokens.muted, fontSize: "0.85rem", textAlign: "left" }}
        >
          No searches yet. Yours will be the first.
        </Typography>
      ) : (
        <Box
          component="ol"
          sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.25 }}
        >
          {rows.map((r) => (
            <Box
              component="li"
              key={r.key}
              sx={{ display: "grid", gap: 0.5, textAlign: "left" }}
            >
              <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                <Typography
                  noWrap
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    fontWeight: 600,
                    fontSize: "0.85rem",
                  }}
                >
                  {r.server === ANY_SERVER ? "Any server" : r.server}{" "}
                  <Box
                    component="span"
                    sx={{ fontSize: "0.7rem", color: tokens.faint, ml: 0.5 }}
                  >
                    {r.region}
                  </Box>
                </Typography>
                <Typography
                  sx={{
                    fontSize: "0.74rem",
                    fontWeight: 600,
                    color: r.live ? tokens.live : tokens.faint,
                    whiteSpace: "nowrap",
                  }}
                >
                  {r.live} searching
                </Typography>
                <Typography
                  sx={{
                    width: 64,
                    textAlign: "right",
                    fontFamily: fonts.mono,
                    fontSize: "0.74rem",
                    color: tokens.muted,
                  }}
                >
                  {r.total.toLocaleString()} total
                </Typography>
              </Box>
              <Box
                sx={{
                  height: 4,
                  borderRadius: 1,
                  bgcolor: tokens.inset,
                  overflow: "hidden",
                }}
              >
                <Box
                  sx={{
                    height: "100%",
                    width: `${(r.total / max) * 100}%`,
                    borderRadius: 1,
                    bgcolor: alpha(tokens.accent, 0.7),
                  }}
                />
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
};

type LobbyTab = "squad" | "chat" | "code";

const clock = (): string =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function HomePage(): React.JSX.Element {
  const { emit, on, isConnected } = useSocket();

  const [form, setForm] = useState<Form>(loadForm);
  const [queueState, setQueueState] = useState<QueueState>("idle");
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const [lobby, setLobby] = useState<MatchData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [partyCode, setPartyCode] = useState("");

  // Mobile lobby tabs + unread counter for the Chat tab.
  const [tab, setTab] = useState<LobbyTab>("squad");
  const [seenIncoming, setSeenIncoming] = useState(0);
  const incoming = messages.filter((m) => !m.self).length;
  useEffect(() => {
    if (isDesktop || tab === "chat") setSeenIncoming(incoming);
  }, [isDesktop, tab, incoming]);
  const unread = Math.max(0, incoming - seenIncoming);

  // ── Voice + data channel (LiveKit) ─────────────────────────────────────────
  const handleData = (payload: DataChannelPayload, senderName: string) => {
    if (payload.type === "CHAT") {
      setMessages((m) => [
        ...m,
        {
          sender: senderName,
          message: payload.message,
          timestamp: payload.timestamp,
        },
      ]);
    } else if (payload.type === "PARTY_CODE") {
      setPartyCode(payload.partyCode);
    }
  };
  const voice = useLiveKitRoom({ onData: handleData });
  const { connect, disconnect } = voice;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [telemetry, setTelemetry] = useState<Telemetry>({
    onlinePlayers: 0,
    inQueueCount: 0,
  });
  const [history, setHistory] = useState<HistoryStats>({ totalVisits: 0 });

  useEffect(() => {
    localStorage.setItem(SAVED, JSON.stringify(form));
  }, [form]);

  // Region is required: pre-fill it from the visitor's IP when none is saved.
  const [detecting, setDetecting] = useState(false);
  useEffect(() => {
    if (form.region) return undefined;
    let cancelled = false;
    setDetecting(true);
    detectRegion().then((region) => {
      if (cancelled) return;
      setDetecting(false);
      if (region)
        setForm((f) => (f.region ? f : { ...f, region, server: ANY_SERVER }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const liveOn = (region: string, server: string) =>
    telemetry.queueByServer?.[`${region}-${server}`] ?? 0;

  const reset = useCallback(() => {
    setLobby(null);
    setQueueState("idle");
    setMessages([]);
    setPartyCode("");
    setTab("squad");
    setSeenIncoming(0);
  }, []);

  useEffect(() => {
    const offs = [
      on<Telemetry>("telemetry-update", setTelemetry),
      on<HistoryStats>("history-stats", setHistory),
      on<{ status: QueueState }>("queue-status", (d) =>
        setQueueState(d.status),
      ),
      on<{ message: string }>("error-msg", (d) => {
        setError(d.message);
        setQueueState("idle");
      }),
      on<MatchData>("match-found", async (d) => {
        setLobby(d);
        setQueueState("matched");
        setError("");
        setMessages([]);
        setPartyCode("");
        setTab("squad");
        setSeenIncoming(0);
        window.scrollTo({ top: 0, behavior: "smooth" });
        connect(d.livekit.url || CONFIG.livekitUrl, d.livekit.token).catch(() =>
          setError("Voice couldn't connect. Leave the room and search again."),
        );
        setNotice(
          d.openSeats
            ? `Matched with who's around. ${d.openSeats} seat${d.openSeats > 1 ? "s" : ""} still open, new players join automatically.`
            : "",
        );
      }),
      on<LobbyUpdate>("lobby-update", (d) => {
        setLobby((l) =>
          l && l.roomId === d.roomId ? { ...l, ...d, livekit: l.livekit } : l,
        );
        if (d.left) setNotice(`${d.left} left. We'll fill the seat.`);
        else if (d.joined?.length) setNotice(`${d.joined.join(", ")} joined.`);
      }),
      on("peer-left", () => {
        disconnect();
        reset();
        setNotice("Everyone else left. Search again to find new players.");
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [on, reset, connect, disconnect]);

  const search = () => {
    const riotId = form.riotId.trim();
    if (!RIOT_ID.test(riotId)) {
      setError("Enter your Riot ID as Name#TAG, for example Sova#1234.");
      return;
    }
    if (!form.region) {
      setError("Pick your region.");
      return;
    }
    setError("");
    setNotice("");
    setQueueState("searching");
    const req: SearchRequest = {
      username: riotId,
      region: form.region,
      server: form.server,
      rank: form.rank,
      currentGroupSize: 5 - form.need,
    };
    emit("start-search", req);
  };

  const cancel = () => {
    emit("cancel-search");
    setQueueState("idle");
  };

  const leave = async () => {
    emit("leave-room");
    await disconnect();
    reset();
    setNotice("");
  };

  const sendChat = (text: string) => {
    const timestamp = clock();
    if (voice.sendData({ type: "CHAT", message: text, timestamp })) {
      setMessages((m) => [
        ...m,
        { sender: form.riotId.trim(), message: text, timestamp, self: true },
      ]);
    } else {
      setError("Message not sent. Voice is still connecting.");
    }
  };

  const sendPartyCode = (code: string) => {
    if (voice.sendData({ type: "PARTY_CODE", partyCode: code }))
      setPartyCode(code);
    else setError("Code not sent. Voice is still connecting.");
  };

  const inLobby = queueState === "matched" && lobby;
  const voiceReady = voice.status === "connected";
  const width = inLobby ? 1040 : 460;

  const [low, high] = nearbyRange(form.rank);

  const players = inLobby ? (
    <ConnectedPlayers
      matchData={lobby}
      region={lobby.region ?? form.region}
      server={
        lobby.server && lobby.server !== ANY_SERVER
          ? lobby.server
          : "Any server"
      }
      localIdentity={voice.localIdentity}
      speakingIds={voice.speakingIds}
      voiceStatus={voice.status}
      isMuted={voice.isMuted}
      micDenied={voice.micDenied}
      audioBlocked={voice.audioBlocked}
      onToggleMic={voice.toggleMic}
      onEnableAudio={voice.enableAudio}
      onLeave={leave}
      playerMeta={voice.playerMeta}
    />
  ) : null;
  const code = (
    <PartyCodeShare
      receivedPartyCode={partyCode}
      onSendPartyCode={sendPartyCode}
      disabled={!voiceReady}
    />
  );
  const chat = (
    <LobbyChat
      messages={messages}
      onSendMessage={sendChat}
      disabled={!voiceReady}
    />
  );

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100svh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        px: 2,
        py: { xs: 4, sm: 6 },
        textAlign: "center",
      }}
    >
      <Box sx={{ width: "100%", maxWidth: width, display: "grid", gap: 2.5 }}>
        <BrandMark />
        <Box sx={{ display: inLobby ? "none" : "block" }}>
          <Typography
            variant="h1"
            sx={{
              fontSize: { xs: "2.2rem", sm: "2.8rem" },
              color: tokens.text,
            }}
          >
            Find your{" "}
            <Box component="span" sx={{ color: tokens.accent }}>
              5th
            </Box>
          </Typography>
          <Typography sx={{ mt: 1, color: tokens.muted, fontSize: "0.95rem" }}>
            No sign-up. Enter your Riot ID and rank, and we connect you with
            players near your rank.
          </Typography>
        </Box>

        {error && (
          <Alert severity="error" role="alert" onClose={() => setError("")}>
            {error}
          </Alert>
        )}
        {notice && (
          <Alert severity="info" role="status" onClose={() => setNotice("")}>
            {notice}
          </Alert>
        )}

        {!inLobby && (
          <Box
            component="form"
            onSubmit={(e: React.FormEvent) => {
              e.preventDefault();
              if (queueState === "idle") search();
            }}
            sx={{ ...card, display: "grid", gap: 2.25 }}
          >
            <TextField
              label="Riot ID"
              placeholder="Name#TAG"
              value={form.riotId}
              onChange={(e) =>
                setForm((f) => ({ ...f, riotId: e.target.value }))
              }
              disabled={queueState === "searching"}
              autoComplete="off"
              fullWidth
            />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 2,
              }}
            >
              <FormControl
                fullWidth
                required
                disabled={queueState === "searching"}
              >
                <InputLabel id="region-label">Region</InputLabel>
                <Select
                  labelId="region-label"
                  label="Region"
                  value={form.region}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      region: e.target.value,
                      server: ANY_SERVER,
                    }))
                  }
                  displayEmpty={false}
                  sx={{ textAlign: "left" }}
                >
                  {Object.keys(VALORANT_REGIONS).map((r) => (
                    <MenuItem key={r} value={r}>
                      {r}
                      <Box
                        component="span"
                        sx={{ ml: 1, fontSize: "0.75rem", color: tokens.faint }}
                      >
                        {REGION_LABELS[r]}
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl
                fullWidth
                disabled={queueState === "searching" || !form.region}
              >
                <InputLabel id="server-label">Server</InputLabel>
                <Select
                  labelId="server-label"
                  label="Server"
                  value={form.server}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, server: e.target.value }))
                  }
                  renderValue={(v) => (v === ANY_SERVER ? "Any server" : v)}
                  sx={{ textAlign: "left" }}
                  MenuProps={{ PaperProps: { sx: { maxHeight: 360 } } }}
                >
                  {[ANY_SERVER, ...(VALORANT_REGIONS[form.region] ?? [])].map(
                    (sv) => {
                      const n = liveOn(form.region, sv);
                      return (
                        <MenuItem
                          key={sv}
                          value={sv}
                          sx={{ justifyContent: "space-between", gap: 2 }}
                        >
                          {sv === ANY_SERVER ? "Any server" : sv}
                          <Box
                            component="span"
                            sx={{
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              color: n ? tokens.live : tokens.faint,
                            }}
                          >
                            {n} searching
                          </Box>
                        </MenuItem>
                      );
                    },
                  )}
                </Select>
              </FormControl>
            </Box>
            {!form.region && (
              <Typography
                sx={{ mt: -1.25, fontSize: "0.76rem", color: tokens.faint }}
              >
                {detecting
                  ? "Detecting your region…"
                  : "Pick your region to search."}
              </Typography>
            )}

            <Box>
              <Typography
                sx={{ mb: 1, fontSize: "0.8rem", color: tokens.muted }}
              >
                What do you need?
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                value={form.need}
                disabled={queueState === "searching"}
                onChange={(_, v: number | null) =>
                  v && setForm((f) => ({ ...f, need: v }))
                }
                aria-label="What do you need"
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, 1fr)",
                    sm: "repeat(4, 1fr)",
                  },
                }}
              >
                {NEEDS.map((n) => (
                  <ToggleButton
                    key={n.need}
                    value={n.need}
                    sx={{ flexDirection: "column", py: 1, lineHeight: 1.2 }}
                  >
                    <Box
                      component="span"
                      sx={{ fontWeight: 700, fontSize: "0.8rem" }}
                    >
                      {n.label}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        fontSize: "0.68rem",
                        opacity: 0.7,
                        textTransform: "none",
                      }}
                    >
                      {n.hint}
                    </Box>
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <FormControl fullWidth disabled={queueState === "searching"}>
              <InputLabel id="rank-label">Your rank</InputLabel>
              <Select
                labelId="rank-label"
                label="Your rank"
                value={form.rank}
                onChange={(e) =>
                  setForm((f) => ({ ...f, rank: e.target.value }))
                }
                sx={{
                  color: rankColor(form.rank),
                  fontWeight: 700,
                  textAlign: "left",
                }}
                MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
              >
                {VALORANT_RANKS.map((r) => (
                  <MenuItem
                    key={r}
                    value={r}
                    sx={{ color: rankColor(r), fontWeight: 600 }}
                  >
                    {r}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Typography
              sx={{ mt: -1.25, fontSize: "0.76rem", color: tokens.faint }}
            >
              Matches players from {low} to {high}.
            </Typography>

            {queueState === "searching" ? (
              <Box sx={{ display: "grid", gap: 1.5, justifyItems: "center" }}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    color: tokens.muted,
                  }}
                >
                  <CircularProgress size={18} />
                  Looking for players near {form.rank}…
                </Box>
                <Button fullWidth variant="outlined" onClick={cancel}>
                  Cancel
                </Button>
              </Box>
            ) : (
              <Button
                type="submit"
                fullWidth
                size="large"
                variant="contained"
                disabled={!isConnected}
              >
                {isConnected ? "Find players" : "Connecting…"}
              </Button>
            )}
          </Box>
        )}
      </Box>

      {inLobby && (
        <Box sx={{ width: "100%", maxWidth: width, textAlign: "left" }}>
          {isDesktop ? (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "7fr 5fr",
                gap: 2.5,
                alignItems: "stretch",
              }}
            >
              <Box
                sx={{
                  display: "grid",
                  gap: 2.5,
                  alignContent: "start",
                  minWidth: 0,
                }}
              >
                {players}
                {code}
              </Box>
              {chat}
            </Box>
          ) : (
            <Box>
              <Tabs
                value={tab}
                onChange={(_, v: LobbyTab) => setTab(v)}
                variant="fullWidth"
                aria-label="Lobby sections"
                sx={{
                  mb: 2,
                  minHeight: 44,
                  bgcolor: tokens.surface,
                  border: `1px solid ${tokens.line}`,
                  borderRadius: "4px",
                  "& .MuiTabs-indicator": { height: 3, bgcolor: tokens.accent },
                }}
              >
                <Tab value="squad" label="Squad" />
                <Tab
                  value="chat"
                  label={
                    <Badge
                      color="primary"
                      badgeContent={unread}
                      max={9}
                      sx={{ "& .MuiBadge-badge": { right: -12 } }}
                    >
                      Chat
                    </Badge>
                  }
                />
                <Tab
                  value="code"
                  label={
                    <Badge
                      color="success"
                      variant="dot"
                      invisible={!partyCode}
                      sx={{ "& .MuiBadge-badge": { right: -8 } }}
                    >
                      Code
                    </Badge>
                  }
                />
              </Tabs>
              {/* All three stay mounted so drafts survive switching tabs. */}
              <Box sx={{ display: tab === "squad" ? "block" : "none" }}>
                {players}
              </Box>
              <Box sx={{ display: tab === "chat" ? "block" : "none" }}>
                {chat}
              </Box>
              <Box sx={{ display: tab === "code" ? "block" : "none" }}>
                {code}
              </Box>
            </Box>
          )}
        </Box>
      )}

      <Box sx={{ width: "100%", maxWidth: width, display: "grid", gap: 3 }}>
        <StatsCard telemetry={telemetry} history={history} />
        <Talk2ActiveCard stacked={!inLobby} />
      </Box>

      <Typography sx={{ fontSize: "0.72rem", color: tokens.faint }}>
        Fan-made. Not affiliated with Riot Games.
      </Typography>
    </Box>
  );
}
