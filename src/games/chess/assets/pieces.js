import bishopBlack from './black/bishop_black.svg'
import kingBlack from './black/king_black.svg'
import knightBlack from './black/knight_black.svg'
import pawnBlack from './black/pawn_black.svg'
import queenBlack from './black/queen_black.svg'
import rookBlack from './black/rook_black.svg'

import bishopWhite from './white/bishop_white.svg'
import kingWhite from './white/king_white.svg'
import knightWhite from './white/knight_white.svg'
import pawnWhite from './white/pawn_white.svg'
import queenWhite from './white/queen_white.svg'
import rookWhite from './white/rook_white.svg'

export const PIECE_SVGS = {
  w: {
    p: pawnWhite,
    n: knightWhite,
    b: bishopWhite,
    r: rookWhite,
    q: queenWhite,
    k: kingWhite,
  },
  b: {
    p: pawnBlack,
    n: knightBlack,
    b: bishopBlack,
    r: rookBlack,
    q: queenBlack,
    k: kingBlack,
  },
}

export const PIECE_NAMES = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
}

export const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

export const PIECE_VISUAL_STYLES = {
  classic: {
    id: 'classic',
    name: 'Classic',
    filter: '',
    whiteFilter: '',
    blackFilter: '',
  },
  neo: {
    id: 'neo',
    name: 'Neo Crisp',
    filter: 'contrast(1.16) saturate(1.14)',
    whiteFilter: 'contrast(1.16) brightness(1.04)',
    blackFilter: 'contrast(1.22) saturate(1.1)',
  },
  wooden: {
    id: 'wooden',
    name: 'Carved Wood',
    filter: 'sepia(0.42) saturate(1.3) contrast(1.06)',
    whiteFilter: 'sepia(0.32) saturate(1.25) brightness(0.98)',
    blackFilter: 'sepia(0.55) hue-rotate(-14deg) saturate(1.5) brightness(0.95)',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal Mono',
    filter: 'grayscale(1) contrast(1.25)',
    whiteFilter: 'grayscale(1) contrast(1.25) brightness(1.06)',
    blackFilter: 'grayscale(1) contrast(1.3) brightness(0.92)',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Steel',
    filter: 'sepia(0.28) hue-rotate(185deg) saturate(1.45) contrast(1.12)',
    whiteFilter: 'sepia(0.18) hue-rotate(175deg) saturate(1.3) brightness(1.03)',
    blackFilter: 'sepia(0.35) hue-rotate(195deg) saturate(1.6) contrast(1.15)',
  },
}

/**
 * Returns the CSS filter string for a given piece style ID and optional piece color.
 */
export function getPieceVisualFilter(styleId = 'classic', color = null) {
  const style = PIECE_VISUAL_STYLES[styleId] || PIECE_VISUAL_STYLES.classic
  if (color === 'w' && style.whiteFilter !== undefined) return style.whiteFilter
  if (color === 'b' && style.blackFilter !== undefined) return style.blackFilter
  return style.filter || ''
}

/**
 * Returns the SVG asset path for a given chess piece.
 * Accepts optional styleId for forward compatibility with multi-set rendering.
 */
export function getPieceSvg(piece, _styleId = 'classic') {
  void _styleId
  if (!piece) return null
  return PIECE_SVGS[piece.color]?.[piece.type] || null
}
