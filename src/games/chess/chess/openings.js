/**
 * ECO Opening Explorer & Book Detection (A00 - E99, 130+ curated openings & variations).
 */

export const OPENINGS = [
  // A00 - A09: Irregular & Flank Openings
  { eco: 'A00', name: 'Hungarian Opening', moves: 'g3' },
  { eco: 'A00', name: 'Polish Opening', moves: 'b4' },
  { eco: 'A00', name: 'Grob Opening', moves: 'g4' },
  { eco: 'A00', name: 'Saragossa Opening', moves: 'c3' },
  { eco: 'A00', name: 'Van Geet Opening', moves: 'Nc3' },
  { eco: 'A01', name: 'Nimzo-Larsen Attack', moves: 'b3' },
  { eco: 'A02', name: "Bird's Opening", moves: 'f4' },
  { eco: 'A03', name: "Bird's Opening: Dutch Variation", moves: 'f4 d5' },
  { eco: 'A04', name: 'Reti Opening', moves: 'Nf3' },
  { eco: 'A05', name: 'Reti Opening: King\'s Indian Attack', moves: 'Nf3 Nf6 g3' },
  { eco: 'A06', name: 'Reti Opening: Tennison / Nimzowitsch-Larsen', moves: 'Nf3 d5' },
  { eco: 'A07', name: "King's Indian Attack", moves: 'Nf3 d5 g3' },
  { eco: 'A09', name: 'Reti Opening: Advance', moves: 'Nf3 d5 c4' },

  // A10 - A39: English Opening
  { eco: 'A10', name: 'English Opening', moves: 'c4' },
  { eco: 'A13', name: 'English Opening: Agincourt Defense', moves: 'c4 e6' },
  { eco: 'A15', name: 'English Opening: Anglo-Indian Defense', moves: 'c4 Nf6' },
  { eco: 'A16', name: 'English Opening: Anglo-Indian', moves: 'c4 Nf6 Nc3' },
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', moves: 'c4 e5' },
  { eco: 'A21', name: 'English Opening: Reversed Sicilian', moves: 'c4 e5 Nc3' },
  { eco: 'A22', name: 'English Opening: Bremen System', moves: 'c4 e5 Nc3 Nf6' },
  { eco: 'A25', name: 'English Opening: Closed Sicilian Reversed', moves: 'c4 e5 Nc3 Nc6' },
  { eco: 'A28', name: 'English Opening: Four Knights System', moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6' },
  { eco: 'A30', name: 'English Opening: Symmetrical Variation', moves: 'c4 c5' },
  { eco: 'A34', name: 'English Opening: Symmetrical, Three Knights', moves: 'c4 c5 Nc3 Nf6' },

  // A40 - A99: 1.d4 sidelines, Benoni, Dutch
  { eco: 'A40', name: "Queen's Pawn Game", moves: 'd4' },
  { eco: 'A40', name: 'Modern Defense', moves: 'd4 g6' },
  { eco: 'A41', name: 'Old Indian Defense', moves: 'd4 d6' },
  { eco: 'A43', name: 'Old Benoni Defense', moves: 'd4 c5' },
  { eco: 'A45', name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5' },
  { eco: 'A45', name: 'Indian Game', moves: 'd4 Nf6' },
  { eco: 'A46', name: 'Torre Attack', moves: 'd4 Nf6 Nf3 e6 Bg5' },
  { eco: 'A48', name: 'London System', moves: 'd4 Nf6 Nf3 g6 Bf4' },
  { eco: 'A51', name: 'Budapest Gambit', moves: 'd4 Nf6 c4 e5' },
  { eco: 'A53', name: 'Old Indian Defense', moves: 'd4 Nf6 c4 d6' },
  { eco: 'A56', name: 'Benoni Defense', moves: 'd4 Nf6 c4 c5' },
  { eco: 'A57', name: 'Benko Gambit', moves: 'd4 Nf6 c4 c5 d5 b5' },
  { eco: 'A60', name: 'Modern Benoni', moves: 'd4 Nf6 c4 c5 d5 e6' },
  { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5' },
  { eco: 'A81', name: 'Dutch Defense: Fianchetto', moves: 'd4 f5 g3' },
  { eco: 'A85', name: 'Dutch Defense: Queen\'s Knight Variation', moves: 'd4 f5 c4 Nf6 Nc3' },
  { eco: 'A87', name: 'Dutch Defense: Leningrad Variation', moves: 'd4 f5 c4 Nf6 g3 g6 Bg2 Bg7' },

  // B00 - B19: 1.e4 Semi-Open (Scandinavian, Alekhine, Pirc, Caro-Kann)
  { eco: 'B00', name: "King's Pawn Game", moves: 'e4' },
  { eco: 'B00', name: 'Nimzowitsch Defense', moves: 'e4 Nc6' },
  { eco: 'B00', name: "Owen's Defense", moves: 'e4 b6' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5' },
  { eco: 'B01', name: 'Scandinavian Defense: Mieses-Kotrc', moves: 'e4 d5 exd5 Qxd5' },
  { eco: 'B01', name: 'Scandinavian Defense: Modern Variation', moves: 'e4 d5 exd5 Nf6' },
  { eco: 'B02', name: "Alekhine's Defense", moves: 'e4 Nf6' },
  { eco: 'B03', name: "Alekhine's Defense: Four Pawns Attack", moves: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4' },
  { eco: 'B06', name: 'Modern Defense', moves: 'e4 g6' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6' },
  { eco: 'B09', name: 'Pirc Defense: Austrian Attack', moves: 'e4 d6 d4 Nf6 Nc3 g6 f4' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6' },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', moves: 'e4 c6 d4 d5 exd5 cxd5' },
  { eco: 'B13', name: 'Caro-Kann Defense: Panov-Botvinnik Attack', moves: 'e4 c6 d4 d5 exd5 cxd5 c4' },
  { eco: 'B14', name: 'Caro-Kann Defense: Classical', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  { eco: 'B15', name: 'Caro-Kann Defense: Main Line', moves: 'e4 c6 d4 d5 Nc3' },
  { eco: 'B17', name: 'Caro-Kann Defense: Karpov Variation', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7' },

  // B20 - B99: Sicilian Defense
  { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5' },
  { eco: 'B21', name: 'Sicilian Defense: Smith-Morra Gambit', moves: 'e4 c5 d4 cxd4 c3' },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: 'e4 c5 c3' },
  { eco: 'B23', name: 'Sicilian Defense: Closed Sicilian', moves: 'e4 c5 Nc3' },
  { eco: 'B23', name: 'Sicilian Defense: Grand Prix Attack', moves: 'e4 c5 Nc3 Nc6 f4' },
  { eco: 'B27', name: 'Sicilian Defense: Hyperaccelerated Dragon', moves: 'e4 c5 Nf3 g6' },
  { eco: 'B30', name: 'Sicilian Defense: Old Sicilian', moves: 'e4 c5 Nf3 Nc6' },
  { eco: 'B30', name: 'Sicilian Defense: Rossolimo Attack', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B32', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4' },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov Variation', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5' },
  { eco: 'B35', name: 'Sicilian Defense: Accelerated Dragon', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6' },
  { eco: 'B40', name: 'Sicilian Defense: French Variation', moves: 'e4 c5 Nf3 e6' },
  { eco: 'B42', name: 'Sicilian Defense: Kan Variation', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6' },
  { eco: 'B45', name: 'Sicilian Defense: Taimanov Variation', moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6' },
  { eco: 'B50', name: 'Sicilian Defense: Modern', moves: 'e4 c5 Nf3 d6' },
  { eco: 'B51', name: 'Sicilian Defense: Moscow Variation', moves: 'e4 c5 Nf3 d6 Bb5+' },
  { eco: 'B54', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4' },
  { eco: 'B56', name: 'Sicilian Defense: Classical', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3' },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6' },
  { eco: 'B76', name: 'Sicilian Defense: Yugoslav Attack', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3' },
  { eco: 'B80', name: 'Sicilian Defense: Scheveningen Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf, English Attack', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3' },
  { eco: 'B96', name: 'Sicilian Defense: Najdorf, Bg5 Main Line', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5' },

  // C00 - C19: French Defense
  { eco: 'C00', name: 'French Defense', moves: 'e4 e6' },
  { eco: 'C01', name: 'French Defense: Exchange Variation', moves: 'e4 e6 d4 d5 exd5 exd5' },
  { eco: 'C02', name: 'French Defense: Advance Variation', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C03', name: 'French Defense: Tarrasch Variation', moves: 'e4 e6 d4 d5 Nd2' },
  { eco: 'C10', name: 'French Defense: Rubinstein Variation', moves: 'e4 e6 d4 d5 Nc3 dxe4' },
  { eco: 'C11', name: 'French Defense: Classical Variation', moves: 'e4 e6 d4 d5 Nc3 Nf6' },
  { eco: 'C15', name: 'French Defense: Winawer Variation', moves: 'e4 e6 d4 d5 Nc3 Bb4' },

  // C20 - C59: Open Games (1.e4 e5)
  { eco: 'C20', name: "King's Pawn Game", moves: 'e4 e5' },
  { eco: 'C20', name: 'Wayward Queen Attack', moves: 'e4 e5 Qh5' },
  { eco: 'C21', name: 'Center Game', moves: 'e4 e5 d4 exd4' },
  { eco: 'C21', name: 'Danish Gambit', moves: 'e4 e5 d4 exd4 c3' },
  { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4' },
  { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3' },
  { eco: 'C26', name: 'Vienna Game: Falkbeer Variation', moves: 'e4 e5 Nc3 Nf6' },
  { eco: 'C29', name: 'Vienna Gambit', moves: 'e4 e5 Nc3 Nf6 f4' },
  { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4' },
  { eco: 'C33', name: "King's Gambit Accepted", moves: 'e4 e5 f4 exf4' },
  { eco: 'C31', name: "King's Gambit Declined: Falkbeer Countergambit", moves: 'e4 e5 f4 d5' },
  { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3' },
  { eco: 'C41', name: 'Philidor Defense', moves: 'e4 e5 Nf3 d6' },
  { eco: 'C42', name: "Petrov's Defense", moves: 'e4 e5 Nf3 Nf6' },
  { eco: 'C42', name: "Petrov's Defense: Stafford Gambit", moves: 'e4 e5 Nf3 Nf6 Nxe5 Nc6' },
  { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4' },
  { eco: 'C45', name: 'Scotch Game: Classical', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C44', name: 'Ponziani Opening', moves: 'e4 e5 Nf3 Nc6 c3' },
  { eco: 'C46', name: 'Three Knights Opening', moves: 'e4 e5 Nf3 Nc6 Nc3' },
  { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C48', name: 'Four Knights Game: Spanish Variation', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5' },
  { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C50', name: 'Italian Game: Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
  { eco: 'C50', name: 'Italian Game: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3' },
  { eco: 'C51', name: 'Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
  { eco: 'C53', name: 'Italian Game: Classical Variation', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C57', name: 'Italian Game: Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7' },
  { eco: 'C57', name: 'Italian Game: Knight Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5' },

  // C60 - C99: Ruy Lopez (Spanish Game)
  { eco: 'C60', name: 'Ruy Lopez', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C67', name: 'Ruy Lopez: Berlin Endgame', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4' },
  { eco: 'C68', name: 'Ruy Lopez: Exchange Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C70', name: 'Ruy Lopez: Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  { eco: 'C78', name: 'Ruy Lopez: Morphy Defense, Arkhangelsk/Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O' },
  { eco: 'C80', name: 'Ruy Lopez: Open Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4' },
  { eco: 'C84', name: 'Ruy Lopez: Closed Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
  { eco: 'C88', name: 'Ruy Lopez: Closed, Anti-Marshall', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O' },
  { eco: 'C89', name: 'Ruy Lopez: Marshall Attack', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5' },

  // D00 - D69: Queen's Pawn, London, Queen's Gambit, Slav
  { eco: 'D00', name: "Queen's Pawn Game", moves: 'd4 d5' },
  { eco: 'D00', name: 'London System', moves: 'd4 d5 Bf4' },
  { eco: 'D00', name: 'Blackmar-Diemer Gambit', moves: 'd4 d5 e4' },
  { eco: 'D02', name: 'London System', moves: 'd4 d5 Nf3 Nf6 Bf4' },
  { eco: 'D04', name: 'Colle System', moves: 'd4 d5 Nf3 Nf6 e3' },
  { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4' },
  { eco: 'D07', name: "Queen's Gambit Declined: Chigorin Defense", moves: 'd4 d5 c4 Nc6' },
  { eco: 'D08', name: 'Albin Countergambit', moves: 'd4 d5 c4 e5' },
  { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6' },
  { eco: 'D11', name: 'Slav Defense: Modern', moves: 'd4 d5 c4 c6 Nf3 Nf6' },
  { eco: 'D15', name: 'Slav Defense: Three Knights', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6' },
  { eco: 'D31', name: "Queen's Gambit Declined: Semi-Slav", moves: 'd4 d5 c4 e6 Nc3 c6' },
  { eco: 'D32', name: 'Tarrasch Defense', moves: 'd4 d5 c4 e6 Nc3 c5' },
  { eco: 'D35', name: "Queen's Gambit Declined: Exchange Variation", moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5' },
  { eco: 'D37', name: "Queen's Gambit Declined: Harrwitz / Classical", moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3' },
  { eco: 'D43', name: 'Semi-Slav Defense', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 c6' },
  { eco: 'D52', name: "Queen's Gambit Declined: Cambridge Springs", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Qa5' },
  { eco: 'D53', name: "Queen's Gambit Declined: Orthodox", moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7' },

  // D70 - D99: Grunfeld Defense
  { eco: 'D80', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'D85', name: 'Grünfeld Defense: Exchange Variation', moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4' },
  { eco: 'D90', name: 'Grünfeld Defense: Three Knights', moves: 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7' },

  // E00 - E99: Indian Defenses (Catalan, Queen's Indian, Bogo, Nimzo, King's Indian)
  { eco: 'E00', name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3' },
  { eco: 'E04', name: 'Catalan Opening: Open Variation', moves: 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4' },
  { eco: 'E06', name: 'Catalan Opening: Closed Variation', moves: 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7' },
  { eco: 'E11', name: 'Bogo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nf3 Bb4+' },
  { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'E15', name: "Queen's Indian Defense: Fianchetto", moves: 'd4 Nf6 c4 e6 Nf3 b6 g3' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E24', name: 'Nimzo-Indian Defense: Sämisch Variation', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 a3' },
  { eco: 'E32', name: 'Nimzo-Indian Defense: Classical Variation', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2' },
  { eco: 'E41', name: 'Nimzo-Indian Defense: Rubinstein System', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3' },
  { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6' },
  { eco: 'E61', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6 Nc3 Bg7' },
  { eco: 'E62', name: "King's Indian Defense: Fianchetto Variation", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 g3' },
  { eco: 'E70', name: "King's Indian Defense: Classical", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6' },
  { eco: 'E76', name: "King's Indian Defense: Four Pawns Attack", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4' },
  { eco: 'E80', name: "King's Indian Defense: Sämisch Variation", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3' },
  { eco: 'E90', name: "King's Indian Defense: Main Line", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5' },
]

function normalizeSan(san) {
  if (typeof san !== 'string') return ''
  return san.replace(/[+#!?]+$/g, '').trim()
}

// Build prefix trie once at module load for O(ply) lookups
const ROOT_TRIE = { children: new Map(), opening: null }

for (const entry of OPENINGS) {
  const tokens = entry.moves.trim().split(/\s+/)
  let node = ROOT_TRIE
  for (const token of tokens) {
    const key = normalizeSan(token)
    if (!node.children.has(key)) {
      node.children.set(key, { children: new Map(), opening: null, rawSan: token })
    }
    node = node.children.get(key)
  }
  node.opening = {
    eco: entry.eco,
    name: entry.name,
    ply: tokens.length,
    moves: entry.moves,
  }
}

/**
 * Extracts normalized SAN array from either a gameState[] history or a string[] of SANs.
 */
function extractSans(historyOrSans) {
  if (!Array.isArray(historyOrSans) || historyOrSans.length === 0) return []
  if (typeof historyOrSans[0] === 'string') {
    return historyOrSans.map(normalizeSan).filter(Boolean)
  }
  const sans = []
  for (let i = 1; i < historyOrSans.length; i++) {
    const san = historyOrSans[i]?.lastMove?.san
    if (san) sans.push(normalizeSan(san))
  }
  return sans
}

/**
 * Detects the deepest known ECO opening matched by the move sequence.
 * Accepts either `history` (engine state[]) or `sans` (string[]).
 * Returns `{ eco, name, ply, isInBook } | null`.
 */
export function detectOpening(historyOrSans) {
  const sans = extractSans(historyOrSans)
  if (sans.length === 0) return null

  let node = ROOT_TRIE
  let bestMatch = null
  let inBook = true

  for (let i = 0; i < sans.length; i++) {
    const next = node.children.get(sans[i])
    if (!next) {
      inBook = false
      break
    }
    node = next
    if (node.opening) {
      bestMatch = node.opening
    }
  }

  if (!bestMatch) return null
  return {
    eco: bestMatch.eco,
    name: bestMatch.name,
    ply: bestMatch.ply,
    isInBook: inBook,
  }
}

/**
 * Checks whether the current exact position (sequence of moves from start) is in the opening book.
 */
export function isBookPosition(historyOrSans) {
  const sans = extractSans(historyOrSans)
  if (sans.length === 0) return true
  let node = ROOT_TRIE
  for (const san of sans) {
    const next = node.children.get(san)
    if (!next) return false
    node = next
  }
  return true
}

/**
 * Returns known opening book continuations from the given position.
 * Returns `[{ san, eco, name }]`.
 */
export function getBookMoves(historyOrSans) {
  const sans = extractSans(historyOrSans)
  let node = ROOT_TRIE
  for (const san of sans) {
    const next = node.children.get(san)
    if (!next) return []
    node = next
  }

  const results = []
  for (const [, child] of node.children.entries()) {
    // Find either the direct opening name or the first descendant opening name
    let openingInfo = child.opening
    if (!openingInfo) {
      const stack = [child]
      while (stack.length > 0 && !openingInfo) {
        const cur = stack.shift()
        if (cur.opening) {
          openingInfo = cur.opening
          break
        }
        for (const sub of cur.children.values()) {
          stack.push(sub)
        }
      }
    }
    results.push({
      san: child.rawSan,
      eco: openingInfo?.eco || '',
      name: openingInfo?.name || 'Book Continuation',
    })
  }

  return results
}
