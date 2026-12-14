/**
 * Favicon IPHI — monogram kubah emas di atas hijau tua (konvensi Next 16).
 */
import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
        <rect width="32" height="32" rx="7" fill="#0b5138" />
        <path
          d="M16 6.5c-3.4 2.1-5.9 6-5.9 9.7 0 4.4 2.6 7.9 5.9 9.5 3.3-1.6 5.9-5.1 5.9-9.5 0-3.7-2.5-7.6-5.9-9.7Z"
          fill="none"
          stroke="#c6a327"
          strokeWidth="1.8"
        />
        <path d="M16 10.5v11M12.4 14h7.2" stroke="#c6a327" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
    { ...size }
  );
}
