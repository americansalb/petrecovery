"use client";

/**
 * The lobby: four seats filling up on everybody's phone.
 *
 * Built for one thumb. The one thing to do next is always the button at
 * the bottom of the screen: invite friends while seats are empty, start
 * once there are enough. It used to be the last thing on a page that
 * scrolled, under the players, so with four in the room the host had to
 * go and find Start.
 *
 * The match type is chosen here as well as on the setup page, because
 * how many friends turn up is only known here.
 */

import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  QrCode,
  Send,
  Shuffle,
  UserMinus,
} from "lucide-react";
import { timeLabel, movementLabel } from "@/app/lib/geo/modes";
import {
  MATCH_TYPES,
  TEAMS,
  TEAM_SIZE,
  VARIANTS,
  describeRoomMode,
  matchTypeOf,
  startBlocker,
} from "@/app/lib/geo/rooms";
import Card from "../ui/Card";
import PlayerName from "../PlayerName";
import { nameList, teamMembers } from "../../lib/matchPresentation";
import { canShare, copyText, shareOrCopy } from "../../lib/share";
import { PlayerBadge } from "./PlayersPanel";
import RoomDialog from "./RoomDialog";

/** "Script, 5 rounds, 1 min each": what the room plays. */
export function roomRules(room) {
  const parts = [describeRoomMode(room.config), `${room.roundsTotal} rounds`, `${timeLabel(room.config?.time)} each`];
  const { game, move, pan, zoom } = room.config || {};
  if (game !== "script" && !(move && pan && zoom)) parts.push(movementLabel(room.config));
  return parts.join(" · ");
}

/** One seat: whoever is in it, or room for somebody. */
function Seat({ player, onPick, note }) {
  const status = player.isHost ? "Host" : player.online === false ? "Away" : player.you ? "You" : "Here";
  const inside = (
    <>
      <PlayerBadge player={player} />
      <span className="min-w-0 flex-1 text-left">
        <PlayerName name={player.name} cosmetics={{ color: player.cosmetics?.color }} className="pe-seat-name" />
        <span className="pe-seat-note">
          {player.isHost ? <Crown size={13} aria-hidden="true" className="text-pe-warm" /> : null}
          {note || (player.you && player.isHost ? "You, host" : status)}
        </span>
      </span>
    </>
  );
  return onPick ? (
    <button type="button" className="pe-seat" style={{ "--side": player.color }} onClick={() => onPick(player)} data-you={player.you || undefined}>
      {inside}
    </button>
  ) : (
    <div className="pe-seat" style={{ "--side": player.color }} data-you={player.you || undefined}>
      {inside}
    </div>
  );
}

function OpenSeat({ onTake, busy }) {
  return onTake ? (
    <button type="button" className="pe-seat pe-seat--open" onClick={onTake} disabled={busy}>
      Move here
    </button>
  ) : (
    <div className="pe-seat pe-seat--open">Open seat</div>
  );
}

function Seats({ state, busy, onTeam, onPick, canHost }) {
  const { room, players, me } = state;
  if (room.config?.teams) {
    return (
      <div className="pe-lobby-teams">
        {TEAMS.map((team) => {
          const members = teamMembers(players, team.id);
          return (
            <section key={team.id} style={{ "--side": team.color }} className="pe-lobby-team" aria-label={`${team.name} team`}>
              <h3>{team.name}</h3>
              {members.map((p) => (
                <Seat key={p.id} player={p} onPick={!p.you && (canHost || p.team !== me?.team) ? onPick : undefined} />
              ))}
              {Array.from({ length: Math.max(0, TEAM_SIZE - members.length) }, (_, i) => (
                <OpenSeat key={i} busy={busy} onTake={me && me.team !== team.id ? () => onTeam({ team: team.id }) : undefined} />
              ))}
            </section>
          );
        })}
      </div>
    );
  }
  const ordered = [...players].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  // A room from before rooms had four seats can hold twelve: no wall of
  // empty chairs for those.
  const open = Math.max(0, Math.min(4, room.size || 4) - players.length);
  return (
    <div className="pe-lobby-seats">
      {ordered.map((p) => (
        <Seat key={p.id} player={p} onPick={!p.you && canHost ? onPick : undefined} />
      ))}
      {Array.from({ length: open }, (_, i) => (
        <OpenSeat key={i} />
      ))}
    </div>
  );
}

/** A square to point a friend's camera at, for the people in the same room. */
function InviteCode({ link }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((mod) => (mod.default || mod).toDataURL(link, { margin: 2, width: 560, errorCorrectionLevel: "M" }))
      .then((out) => live && setSrc(out))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [link]);
  if (failed) return <p className="mt-4 text-sm text-pe-muted">The code could not be drawn. Copy the link instead.</p>;
  return (
    <>
      <div className="pe-invite-qr">
        {src ? <img src={src} alt="QR code that opens this room" className="pe-fade-in" /> : null}
      </div>
      <p className="mt-3 text-center text-sm text-pe-muted">Point a phone camera at it to open this room.</p>
    </>
  );
}

export default function LobbyPanel({
  state,
  onStart,
  onLeave,
  onSetup,
  onTeam,
  onShuffle,
  onRemove,
  busy,
  error,
}) {
  const { room, players, me } = state;
  const [copied, setCopied] = useState("");
  const [picked, setPicked] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const [wanted, setWanted] = useState(null);
  const teams = room.config?.teams === true;
  const duel = room.variant === "duel";
  const type = MATCH_TYPES[matchTypeOf(room.config)];
  const host = players.find((p) => p.isHost);
  // Anyone may press the host's buttons once the host has been gone a while.
  const canHost = Boolean(me?.isHost || (me && room.hostAway));
  const seatsLeft = Math.max(0, (room.size || 4) - players.length);
  const blocker = startBlocker(players, room.config);
  const ready = !blocker;
  const short = Math.max(0, (teams ? TEAMS.length * TEAM_SIZE : 2) - players.length);
  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/geo/room/${room.code}`
      : `/geo/room/${room.code}`;

  // The choice shows as pressed at once; the server has the last word.
  useEffect(() => setWanted(null), [teams, error]);
  const shownTeams = wanted ?? teams;
  const choose = (next) => {
    if (next === shownTeams || busy) return;
    setWanted(next);
    onSetup?.({ teams: next });
  };

  const flash = (key) => {
    setCopied(key);
    setTimeout(() => setCopied((now) => (now === key ? "" : now)), 2000);
  };
  const invite = async () => {
    const result = await shareOrCopy({
      title: "Probably Earth",
      text: `Play Probably Earth with me: ${duel ? type.label : VARIANTS.classic.label}.`,
      url: link,
    });
    if (result === "copied") flash("invite");
  };
  const inviteLabel = copied === "invite" ? "Invite link copied" : canShare() ? "Invite friends" : "Copy invite link";

  const title = ready ? "Ready to play" : players.length < 2 ? "Invite your friends" : `Waiting for ${short} more`;
  const lead = ready
    ? canHost && !me?.isHost
      ? `${host?.name || "The host"} is away, so you can start the game.`
      : canHost
      ? seatsLeft
        ? `Start now, or wait for ${seatsLeft} more.`
        : "Everyone is here."
      : `${host?.name || "The host"} starts the game.`
    : teams
      ? "2v2 needs four players, two on each team."
      : "Two can play. There is room for four.";

  const person = picked ? players.find((p) => p.id === picked) : null;

  return (
    <div className="pe-room-stage pe-lobby absolute inset-0 z-40 bg-pe-canvas">
      <div className="pe-lobby-page">
        <header className="pe-lobby-top">
          <p className="min-w-0 truncate text-sm font-medium text-pe-muted">{room.name}</p>
          <button type="button" onClick={onLeave} className="ui-btn ui-btn--ghost ui-btn--sm shrink-0">
            <LogOut size={16} aria-hidden="true" />
            Leave
          </button>
        </header>

        <h1 className="ui-h1">{title}</h1>
        <p className="mt-1 text-pe-muted" aria-live="polite">{lead}</p>

        {duel && !room.config?.matchmaking ? (
          <section className="mt-5" aria-label="Match type">
            {canHost ? (
              <div className="ui-seg ui-seg--block pe-lobby-types" role="group" aria-label="Match type">
                {[false, true].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    aria-pressed={shownTeams === value}
                    disabled={value && players.length > TEAMS.length * TEAM_SIZE}
                    onClick={() => choose(value)}
                  >
                    {MATCH_TYPES[value ? "teams" : "ffa"].label}
                  </button>
                ))}
              </div>
            ) : (
              <h2 className="ui-h2">{type.label}</h2>
            )}
            <p className="mt-2 text-sm leading-relaxed text-pe-muted">{type.description}</p>
          </section>
        ) : null}

        <section className="mt-5" aria-label="Players">
          <Seats state={state} busy={busy} onTeam={onTeam} onPick={(p) => setPicked(p.id)} canHost={canHost} />
          {teams && canHost && players.length > 2 ? (
            <button type="button" onClick={onShuffle} disabled={busy} className="ui-btn ui-btn--secondary ui-btn--sm mt-3">
              <Shuffle size={16} aria-hidden="true" />
              Shuffle teams
            </button>
          ) : null}
        </section>

        <p className="mt-5 text-sm text-pe-muted">{roomRules(room)}</p>

        {seatsLeft && !room.config?.matchmaking ? (
          <Card pad="sm" className="mt-5 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-pe-muted">Room code</p>
              <strong className="pe-room-code">{room.code}</strong>
            </div>
            <button type="button" className="ui-btn ui-btn--secondary" aria-label="Copy invite link" title="Copy invite link" onClick={async () => { if (await copyText(link)) flash("link"); }}>
              {copied === "link" ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
              {copied === "link" ? "Copied" : "Link"}
            </button>
            <button type="button" className="ui-btn ui-btn--secondary" aria-label="Show a QR code" title="Show a QR code" onClick={() => setShowQr(true)}>
              <QrCode size={18} aria-hidden="true" />
            </button>
          </Card>
        ) : null}

        {error || room.lastError ? (
          <p role="alert" className="ui-error mt-4">{error || room.lastError}</p>
        ) : null}
      </div>

      <div className="pe-lobby-bar">
        <div className="pe-lobby-bar-inner">
          {ready && canHost ? (
            <>
              <button type="button" disabled={busy} onClick={onStart} className="ui-btn ui-btn--primary ui-btn--lg flex-1">
                <Play size={18} fill="currentColor" aria-hidden="true" />
                {busy ? "One moment…" : "Start game"}
              </button>
              {seatsLeft ? (
                <button type="button" onClick={invite} className="ui-btn ui-btn--secondary ui-btn--lg" aria-label={inviteLabel} title={inviteLabel}>
                  {copied === "invite" ? <Check size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                </button>
              ) : null}
            </>
          ) : ready ? (
            <p className="flex-1 py-3 text-center text-pe-muted">
              Waiting for {host?.name || "the host"} to start.
            </p>
          ) : (
            <>
              <button type="button" onClick={invite} className="ui-btn ui-btn--primary ui-btn--lg flex-1">
                {copied === "invite" ? <Check size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                {inviteLabel}
              </button>
            </>
          )}
        </div>
      </div>

      {showQr ? (
        <RoomDialog title={`Room ${room.code}`} onClose={() => setShowQr(false)}>
          {(close) => (
            <>
              <InviteCode link={link} />
              <button type="button" onClick={close} className="ui-btn ui-btn--secondary ui-btn--lg ui-btn--block mt-5">Done</button>
            </>
          )}
        </RoomDialog>
      ) : null}

      {person ? (
        <RoomDialog title={person.name} onClose={() => setPicked(null)}>
          {(close) => (
            <div className="mt-5 grid gap-3">
              {teams && person.team !== me?.team ? (
                <button type="button" disabled={busy} onClick={() => { onTeam({ with: person.id }); close(); }} className="ui-btn ui-btn--primary ui-btn--lg ui-btn--block">
                  <ArrowLeftRight size={18} aria-hidden="true" />
                  Swap teams
                </button>
              ) : null}
              {canHost && !person.isHost ? (
                <button type="button" disabled={busy} onClick={() => { onRemove(person.id); close(); }} className="ui-btn ui-btn--danger ui-btn--lg ui-btn--block">
                  <UserMinus size={18} aria-hidden="true" />
                  Remove from the room
                </button>
              ) : null}
              <button type="button" onClick={close} className="ui-btn ui-btn--secondary ui-btn--lg ui-btn--block">Cancel</button>
            </div>
          )}
        </RoomDialog>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {players.length} in the room: {nameList(players)}
      </span>
    </div>
  );
}
