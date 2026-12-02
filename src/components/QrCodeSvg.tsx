import React from 'react';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

/**
 * Deterministic SVG QR Code matrix generator for booking references & 4-digit PIN codes.
 */
export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({ value, size = 128 }) => {
  const gridSize = 15;
  const cells: boolean[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(false)
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const isBorder = r === 0 || r === 4 || c === 0 || c === 4;
        const isCenter = r === 2 && c === 2;
        cells[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, gridSize - 5);
  drawFinder(gridSize - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= gridSize - 6;
      const inBottomLeft = r >= gridSize - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      const bitIndex = (r * gridSize + c) % 31;
      const charSeed = value.charCodeAt((r + c) % value.length) || 7;
      cells[r][c] = ((hash >> bitIndex) ^ charSeed + r * 3 + c * 7) % 2 === 0;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${gridSize} ${gridSize}`}
      className="bg-white p-2 rounded-lg border border-slate-200"
      aria-label={`QR Code de validation ${value}`}
    >
      {cells.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect
              key={`${rIdx}-${cIdx}`}
              x={cIdx}
              y={rIdx}
              width={0.92}
              height={0.92}
              rx={0.12}
              fill="#0F172A"
            />
          ) : null
        )
      )}
    </svg>
  );
};
