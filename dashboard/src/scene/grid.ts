/** The counting table's shape, kept apart from three.js so the page can draw over it. */

export type Grid = { columns: number; rows: number };

const SHAPES: Grid[] = [
  { columns: 20, rows: 5 },
  { columns: 25, rows: 4 },
  { columns: 10, rows: 10 },
];

/** A leaf is about 2.25 times as long as its cell is wide. */
export function leafLength(width: number, height: number, grid: Grid) {
  return Math.min((height / grid.rows) * 0.93, (width / grid.columns) * 2.25);
}

/** Whichever arrangement draws the hundred leaves larger. */
export function gridFor(width: number, height: number): Grid {
  return SHAPES.reduce((best, shape) =>
    leafLength(width, height, shape) > leafLength(width, height, best) ? shape : best,
  );
}
