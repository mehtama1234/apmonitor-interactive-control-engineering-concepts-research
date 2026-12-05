export function relativeGainArray2x2(matrix: number[][]): number[][] {
  if (matrix.length !== 2 || matrix.some((row) => row.length !== 2 || !row.every(Number.isFinite)))
    throw Error("Expected a finite 2×2 gain matrix.");
  const [[a, b], [c, d]] = matrix;
  const determinant = a * d - b * c;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-10)
    throw Error("Gain matrix is singular or ill-conditioned.");
  return [
    [a * d / determinant, -b * c / determinant],
    [-c * b / determinant, a * d / determinant],
  ];
}
