import { useId, useMemo } from 'react';

const CONFETTI_PIECES = [
  { id: 0, left: '4%', delay: '0s', duration: '3.2s', drift: '28px', color: '#f59e0b', size: 'w-2.5 h-3.5' },
  { id: 1, left: '10%', delay: '0.4s', duration: '3.8s', drift: '-22px', color: '#10b981', size: 'w-2 h-3' },
  { id: 2, left: '16%', delay: '0.15s', duration: '2.9s', drift: '36px', color: '#38bdf8', size: 'w-2.5 h-2.5' },
  { id: 3, left: '22%', delay: '0.8s', duration: '3.5s', drift: '-30px', color: '#f43f5e', size: 'w-2 h-3.5' },
  { id: 4, left: '29%', delay: '0.25s', duration: '3.1s', drift: '24px', color: '#a855f7', size: 'w-2.5 h-3' },
  { id: 5, left: '35%', delay: '1.1s', duration: '3.9s', drift: '-18px', color: '#facc15', size: 'w-2 h-2.5' },
  { id: 6, left: '41%', delay: '0.5s', duration: '3.0s', drift: '40px', color: '#34d399', size: 'w-2.5 h-3.5' },
  { id: 7, left: '48%', delay: '0.1s', duration: '3.4s', drift: '-34px', color: '#fb7185', size: 'w-2 h-3' },
  { id: 8, left: '54%', delay: '0.9s', duration: '3.7s', drift: '20px', color: '#60a5fa', size: 'w-2.5 h-2.5' },
  { id: 9, left: '61%', delay: '0.35s', duration: '2.8s', drift: '-26px', color: '#f59e0b', size: 'w-2 h-3.5' },
  { id: 10, left: '68%', delay: '0.7s', duration: '3.6s', drift: '30px', color: '#2dd4bf', size: 'w-2.5 h-3' },
  { id: 11, left: '74%', delay: '0.2s', duration: '3.3s', drift: '-38px', color: '#c084fc', size: 'w-2 h-2.5' },
  { id: 12, left: '81%', delay: '1.0s', duration: '3.5s', drift: '26px', color: '#fde047', size: 'w-2.5 h-3.5' },
  { id: 13, left: '88%', delay: '0.45s', duration: '3.0s', drift: '-24px', color: '#10b981', size: 'w-2 h-3' },
  { id: 14, left: '94%', delay: '0.65s', duration: '3.8s', drift: '-32px', color: '#fb923c', size: 'w-2.5 h-2.5' },
  { id: 15, left: '13%', delay: '1.4s', duration: '3.4s', drift: '32px', color: '#facc15', size: 'w-2 h-3' },
  { id: 16, left: '26%', delay: '1.6s', duration: '3.1s', drift: '-20px', color: '#38bdf8', size: 'w-2.5 h-3.5' },
  { id: 17, left: '44%', delay: '1.3s', duration: '3.6s', drift: '22px', color: '#10b981', size: 'w-2 h-2.5' },
  { id: 18, left: '58%', delay: '1.5s', duration: '3.2s', drift: '-28px', color: '#f43f5e', size: 'w-2.5 h-3' },
  { id: 19, left: '77%', delay: '1.2s', duration: '3.7s', drift: '34px', color: '#f59e0b', size: 'w-2 h-3.5' },
];

function ConfettiCelebration() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {CONFETTI_PIECES.map((piece) => (
        <span
          key={piece.id}
          className={`absolute -top-4 rounded-xs opacity-90 animate-confetti-fall ${piece.size}`}
          style={{
            left: piece.left,
            backgroundColor: piece.color,
            '--confetti-delay': piece.delay,
            '--confetti-duration': piece.duration,
            '--confetti-drift': piece.drift,
          }}
        />
      ))}
    </div>
  );
}

function isCardWild(card, wildRank) {
  if (!card) return false;
  if (card.isJoker || card.rank === 'JOKER') return true;
  if (wildRank && card.rank === wildRank) return true;
  return false;
}

function MiniCardFace({ card, wildRank, zIndex = 1 }) {
  const wild = isCardWild(card, wildRank);
  return (
    <div
      className={`w-[52px] h-[78px] sm:w-[60px] sm:h-[90px] lg:w-[68px] lg:h-[102px] shrink-0 rounded-lg overflow-hidden bg-white shadow-md relative select-none border ${
        wild ? 'border-amber-400 ring-2 ring-amber-400/50 card-wild-glow' : 'border-slate-300'
      }`}
      style={{ zIndex }}
      title={card.name || `${card.rank ?? ''}${card.suit ?? ''}`}
    >
      {card.svg ? (
        <img
          src={card.svg}
          alt={card.name || `${card.rank} of ${card.suit}`}
          className="w-full h-full object-contain pointer-events-none"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-900 font-black text-xs">
          <span>{card.rank || '🃏'}</span>
          {card.suit && <span>{card.suit}</span>}
        </div>
      )}
      {wild && (
        <span
          className="absolute top-0.5 right-0.5 px-1 rounded bg-amber-400 text-slate-950 text-[11px] font-black leading-tight"
          aria-label="Wildcard"
        >
          ★
        </span>
      )}
    </div>
  );
}

function MeldGroupDisplay({ melds, deadwood, wildRank }) {
  const nonEmptyMelds = (Array.isArray(melds) ? melds : [])
    .map((group, idx) => ({
      label: idx === 0 ? 'Meld 1 (4)' : `Meld ${idx + 1} (3)`,
      cards: Array.isArray(group) ? group : [],
    }))
    .filter((entry) => entry.cards.length > 0);

  const remainingCards = Array.isArray(deadwood) ? deadwood : [];

  if (nonEmptyMelds.length === 0 && remainingCards.length === 0) {
    return (
      <p className="text-xs text-slate-400 italic py-2">No cards to display.</p>
    );
  }

  return (
    <div className="flex flex-wrap items-start justify-center gap-3 pt-1">
      {nonEmptyMelds.map((meld) => (
        <div
          key={meld.label}
          className="bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-2 space-y-1.5"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 text-left px-0.5">
            {meld.label}
          </div>
          <div className="flex items-center -space-x-4 sm:-space-x-3 pr-1">
            {meld.cards.map((card, idx) => (
              <MiniCardFace
                key={card.id || `${meld.label}-${idx}`}
                card={card}
                wildRank={wildRank}
                zIndex={idx + 1}
              />
            ))}
          </div>
        </div>
      ))}

      {remainingCards.length > 0 && (
        <div className="bg-rose-950/25 border border-rose-500/30 rounded-xl p-2 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 text-left px-0.5">
            Deadwood ({remainingCards.length})
          </div>
          <div className="flex items-center -space-x-4 sm:-space-x-3 pr-1">
            {remainingCards.map((card, idx) => (
              <MiniCardFace
                key={card.id || `dw-${idx}`}
                card={card}
                wildRank={wildRank}
                zIndex={idx + 1}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StackedHand({ ruleset, hand, melds, wildRank }) {
  if (ruleset === 'rummy_lite') {
    return <MeldGroupDisplay melds={melds} deadwood={hand} wildRank={wildRank} />;
  }

  const cards = Array.isArray(hand) ? hand : [];
  if (cards.length === 0) {
    return <p className="text-xs text-slate-400 italic py-2">No cards to display.</p>;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-y-2 pt-1">
      <div className="flex items-center justify-center flex-wrap -space-x-4 sm:-space-x-3 px-2">
        {cards.map((card, idx) => (
          <MiniCardFace
            key={card.id || `seq-${idx}`}
            card={card}
            wildRank={wildRank}
            zIndex={idx + 1}
          />
        ))}
      </div>
    </div>
  );
}

function PlayerHandCard({
  playerId,
  name,
  isMe,
  isBot,
  isRoundWinner,
  isDropped,
  roundDelta,
  totalScore,
  showCumulative,
  ruleset,
  hand,
  melds,
  wildRank,
}) {
  return (
    <div
      className={`rounded-2xl border p-3.5 space-y-2.5 text-left ${
        isRoundWinner
          ? 'bg-amber-950/25 border-amber-500/45 shadow-lg shadow-amber-950/30'
          : isMe
            ? 'bg-sky-950/20 border-sky-500/35'
            : 'bg-slate-950/60 border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 border ${
              isRoundWinner
                ? 'bg-amber-500/20 border-amber-400/50'
                : isBot
                  ? 'bg-slate-800 border-slate-600'
                  : 'bg-sky-500/20 border-sky-400/40'
            }`}
            aria-hidden="true"
          >
            {isRoundWinner ? '👑' : isBot ? '🤖' : '🧑'}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-black text-sm text-slate-100 truncate">
                {name}
              </span>
              {isMe && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40">
                  You
                </span>
              )}
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  isBot
                    ? 'bg-slate-800 text-slate-300 border-slate-600'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                }`}
              >
                {isBot ? 'AI Bot' : 'Human'}
              </span>
              {isRoundWinner && (
                <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/50">
                  Winner
                </span>
              )}
              {isDropped && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                  Dropped
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {roundDelta !== null && roundDelta !== undefined && (
            <span
              className={`font-mono text-xs font-black px-2.5 py-1 rounded-lg border ${
                roundDelta === 0
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
              }`}
              title={`Round score for ${playerId}`}
            >
              {roundDelta === 0 ? '+0 pts' : `+${roundDelta} pts`}
            </span>
          )}
          {showCumulative && totalScore !== null && totalScore !== undefined && (
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 text-amber-300 border border-slate-700">
              Total: {totalScore}
            </span>
          )}
        </div>
      </div>

      <StackedHand ruleset={ruleset} hand={hand} melds={melds} wildRank={wildRank} />
    </div>
  );
}

function MatchLeaderboard({ standings, myPlayerId, targetScore }) {
  if (!Array.isArray(standings) || standings.length === 0) return null;

  return (
    <section
      aria-label="Match Standings"
      className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-left"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
          Match Leaderboard
        </h3>
        {targetScore && (
          <span className="text-[11px] font-mono text-slate-300">
            Elimination at {targetScore} pts
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs md:text-sm border-collapse">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <th className="py-1.5 pr-2 text-left font-bold">Rank</th>
              <th className="py-1.5 px-2 text-left font-bold">Player</th>
              <th className="py-1.5 px-2 text-right font-bold">Round</th>
              <th className="py-1.5 pl-2 text-right font-bold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {standings.map((row, index) => {
              const isMe = row.playerId === myPlayerId;
              const isEliminated = Boolean(
                row.eliminated || (targetScore && row.totalScore >= targetScore)
              );
              return (
                <tr
                  key={row.playerId}
                  className={isMe ? 'bg-sky-500/10' : ''}
                >
                  <td className="py-2 pr-2 font-mono font-black text-amber-300">
                    #{row.rank ?? index + 1}
                  </td>
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span aria-hidden="true">{row.isBot ? '🤖' : '🧑'}</span>
                      <span className="font-bold text-slate-100">{row.name}</span>
                      {isMe && (
                        <span className="text-[11px] font-bold text-sky-300">(You)</span>
                      )}
                      {isEliminated && (
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35">
                          Out
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                    {row.roundScore !== undefined && row.roundScore !== null
                      ? `+${row.roundScore}`
                      : '—'}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono font-black text-slate-100">
                    {row.totalScore ?? 0} pts
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function GameOverScreen({
  gameState = 'game_over',
  isRoundOver = false,
  winner = null,
  matchWinner = null,
  myPlayerId = 'p1',
  playerNames = {},
  playerHands = {},
  playerMelds = {},
  botIds = null,
  isPvp = false,
  isHost = true,
  ruleset = 'sequence',
  wildRank = null,
  roundNumber = 1,
  maxRounds = 1,
  targetScore = null,
  roundScores = null,
  matchScores = null,
  standings = null,
  droppedPlayers = [],
  winReason = '',
  onNextRound,
  onRestart,
  onMainMenu,
  onBackToHub,
}) {
  const titleId = useId();
  const isIntermediateRound = isRoundOver || gameState === 'round_over';
  const rawWinnerId = isIntermediateRound ? winner : (matchWinner || winner);
  const isDraw = !rawWinnerId || rawWinnerId === 'draw';
  const effectiveWinnerId = isDraw ? null : rawWinnerId;
  const isLocalWinner = Boolean(!isDraw && effectiveWinnerId === myPlayerId);

  const botSet = useMemo(() => {
    if (botIds instanceof Set) return botIds;
    if (Array.isArray(botIds)) return new Set(botIds);
    return null;
  }, [botIds]);

  const droppedSet = useMemo(() => {
    if (droppedPlayers instanceof Set) return droppedPlayers;
    if (Array.isArray(droppedPlayers)) return new Set(droppedPlayers);
    return new Set();
  }, [droppedPlayers]);

  const isPlayerBot = (pId) => {
    if (botSet) return botSet.has(pId);
    if (isPvp) return false;
    return pId !== myPlayerId;
  };

  const getPlayerDisplayName = (pId) => {
    if (!pId || pId === 'draw') return 'Draw';
    if (playerNames?.[pId]) return playerNames[pId];
    if (pId === myPlayerId) return 'You';
    return isPlayerBot(pId)
      ? `Bot ${pId.replace('p', '')}`
      : `Player ${pId.replace('p', '')}`;
  };

  // Collect ALL active players (2 to 4 players — never hide p3/p4!)
  const activePlayerIds = useMemo(() => {
    const idSet = new Set();
    Object.keys(playerHands || {}).forEach((id) => {
      const hasHand = Array.isArray(playerHands[id]) && playerHands[id].length > 0;
      const hasMelds =
        Array.isArray(playerMelds?.[id]) &&
        playerMelds[id].some((m) => Array.isArray(m) && m.length > 0);
      if (hasHand || hasMelds) idSet.add(id);
    });
    Object.keys(roundScores || {}).forEach((id) => idSet.add(id));
    Object.keys(matchScores || {}).forEach((id) => idSet.add(id));
    if (Array.isArray(standings)) {
      standings.forEach((row) => {
        if (row?.playerId) idSet.add(row.playerId);
      });
    }
    if (idSet.size === 0 && myPlayerId) idSet.add(myPlayerId);

    const ordered = Array.from(idSet).sort((a, b) => {
      if (a === effectiveWinnerId) return -1;
      if (b === effectiveWinnerId) return 1;
      if (a === myPlayerId) return -1;
      if (b === myPlayerId) return 1;
      return a.localeCompare(b);
    });
    return ordered;
  }, [playerHands, playerMelds, roundScores, matchScores, standings, myPlayerId, effectiveWinnerId]);

  const computedStandings = useMemo(() => {
    if (Array.isArray(standings) && standings.length > 0) {
      return standings.map((row, idx) => ({
        ...row,
        name: row.name || (playerNames?.[row.playerId] ?? row.playerId),
        isBot:
          row.isBot !== undefined
            ? row.isBot
            : botSet
              ? botSet.has(row.playerId)
              : isPvp
                ? false
                : row.playerId !== myPlayerId,
        roundScore: row.roundScore ?? roundScores?.[row.playerId] ?? null,
        totalScore: row.totalScore ?? row.score ?? matchScores?.[row.playerId] ?? 0,
        rank: row.rank ?? idx + 1,
      }));
    }

    if (!matchScores && !roundScores) return [];

    const rows = activePlayerIds.map((pId) => ({
      playerId: pId,
      name: playerNames?.[pId] || (pId === myPlayerId ? 'You' : `Player ${pId.replace('p', '')}`),
      isBot: botSet ? botSet.has(pId) : isPvp ? false : pId !== myPlayerId,
      roundScore: roundScores?.[pId] ?? 0,
      totalScore: matchScores?.[pId] ?? roundScores?.[pId] ?? 0,
      eliminated: Boolean(targetScore && (matchScores?.[pId] ?? 0) >= targetScore),
    }));

    rows.sort((a, b) => a.totalScore - b.totalScore);
    return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
  }, [standings, matchScores, roundScores, activePlayerIds, playerNames, myPlayerId, botSet, isPvp, targetScore]);

  const winnerName = !isDraw ? getPlayerDisplayName(effectiveWinnerId) : null;
  const winnerIsBot = !isDraw ? isPlayerBot(effectiveWinnerId) : false;
  const isMultiRound = Boolean(
    isIntermediateRound || targetScore || (maxRounds && maxRounds > 1) || roundNumber > 1
  );

  const defaultSubtitle = isDraw
    ? 'Deck exhausted — round ended in a draw.'
    : isLocalWinner
      ? ruleset === 'rummy_lite'
        ? 'You formed the winning 4:3:3 melds with a Pure Run!'
        : 'You completed the Ace-to-King Royal Sequence first!'
      : ruleset === 'rummy_lite'
        ? `${winnerName} completed valid 4:3:3 melds first!`
        : `${winnerName} completed the Ace-to-King sequence first!`;

  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center p-2 sm:p-4 z-50 bg-slate-950/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="z-10 max-w-4xl w-full max-h-[94vh] flex flex-col text-center luxury-glass p-4 sm:p-6 md:p-8 rounded-3xl relative overflow-hidden animate-fade-in">
        {!isIntermediateRound && isLocalWinner && <ConfettiCelebration />}

        {/* Banner */}
        <div className="flex flex-col items-center gap-1.5 shrink-0 relative z-10 pb-3">
          {isMultiRound && (
            <span className="text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-slate-800 text-amber-300 border border-slate-700">
              {isIntermediateRound
                ? `Round ${roundNumber}${maxRounds && maxRounds > 1 ? ` of ${maxRounds}` : ''} Complete`
                : `Final Match Result · ${roundNumber} ${roundNumber === 1 ? 'Round' : 'Rounds'}`}
            </span>
          )}

          {isDraw ? (
            <>
              <span className="text-5xl" aria-hidden="true">🤝</span>
              <h1
                id={titleId}
                className="font-display text-3xl md:text-4xl font-black bg-gradient-to-r from-sky-300 to-indigo-300 bg-clip-text text-transparent"
              >
                {isIntermediateRound ? 'ROUND DRAWN' : 'MATCH DRAWN'}
              </h1>
            </>
          ) : isLocalWinner ? (
            <>
              <span className="text-5xl md:text-6xl animate-bounce" aria-hidden="true">🏆</span>
              <h1
                id={titleId}
                className="font-regal text-3xl md:text-5xl font-extrabold tracking-[0.06em] text-gold-metallic"
              >
                {isIntermediateRound ? 'YOU WON THE ROUND!' : 'VICTORY IS YOURS!'}
              </h1>
            </>
          ) : (
            <>
              <span className="text-5xl md:text-6xl" aria-hidden="true">
                {winnerIsBot ? '🤖' : '🏆'}
              </span>
              <h1
                id={titleId}
                className="font-regal text-3xl md:text-5xl font-extrabold tracking-[0.05em] bg-gradient-to-r from-rose-300 via-amber-200 to-amber-400 bg-clip-text text-transparent"
              >
                {winnerName.toUpperCase()} {isIntermediateRound ? 'WINS THE ROUND!' : 'WINS!'}
              </h1>
            </>
          )}

          <p className={`text-xs md:text-sm font-semibold ${isLocalWinner ? 'text-emerald-300' : 'text-slate-300'}`}>
            {winReason || defaultSubtitle}
          </p>
        </div>

        {/* Scrollable Leaderboard + All Player Hands */}
        <div className="flex-1 overflow-y-auto min-h-0 space-y-4 py-3 border-y border-slate-800 my-2 pr-1 custom-scroll relative z-10">
          {computedStandings.length > 0 && (
            <MatchLeaderboard
              standings={computedStandings}
              myPlayerId={myPlayerId}
              targetScore={targetScore}
            />
          )}

          <div className="space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 text-left px-1">
              All Player Hands ({activePlayerIds.length})
            </h2>
            <div className="grid grid-cols-1 gap-3">
              {activePlayerIds.map((pId) => (
                <PlayerHandCard
                  key={pId}
                  playerId={pId}
                  name={getPlayerDisplayName(pId)}
                  isMe={pId === myPlayerId}
                  isBot={isPlayerBot(pId)}
                  isRoundWinner={Boolean(winner && winner !== 'draw' && pId === winner)}
                  isDropped={droppedSet.has(pId)}
                  roundDelta={roundScores ? roundScores[pId] : null}
                  totalScore={matchScores ? matchScores[pId] : null}
                  showCumulative={isMultiRound && Boolean(matchScores)}
                  ruleset={ruleset}
                  hand={playerHands?.[pId]}
                  melds={playerMelds?.[pId]}
                  wildRank={wildRank}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-3 shrink-0 relative z-10">
          {(!isPvp || isHost) ? (
            isIntermediateRound ? (
              <button
                type="button"
                onClick={onNextRound || onRestart}
                className="min-h-[48px] px-8 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black rounded-xl transition cursor-pointer text-sm md:text-base shadow-lg shadow-amber-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Next Round (Round {roundNumber + 1}) →
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestart}
                className="min-h-[48px] px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black rounded-xl transition cursor-pointer text-sm md:text-base shadow-lg shadow-emerald-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                Play Again
              </button>
            )
          ) : (
            <div className="min-h-[48px] px-6 py-3 bg-slate-800/80 border border-slate-700 text-slate-200 font-bold rounded-xl text-sm flex items-center justify-center gap-2.5">
              <svg
                className="animate-spin h-5 w-5 text-emerald-400"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span>
                {isIntermediateRound
                  ? `Waiting for Host to start Round ${roundNumber + 1}...`
                  : 'Waiting for Host...'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="min-h-[48px] px-6 sm:px-8 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer text-sm md:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Card Lobby
          </button>

          {onBackToHub && (
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[48px] px-6 py-3 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold rounded-xl border border-white/15 transition cursor-pointer text-sm md:text-base flex items-center justify-center gap-1.5"
            >
              <span>← Back to Hub</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
