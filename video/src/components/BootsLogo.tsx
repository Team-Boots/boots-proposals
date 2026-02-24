import React from "react";

const NAVY = "#0B1D3A";
const GOLD = "#F5A623";

export const BootsLogo: React.FC<{ size?: number }> = ({ size = 80 }) => {
  return (
    <span
      style={{
        fontSize: size,
        fontWeight: 900,
        fontFamily: "system-ui, -apple-system, sans-serif",
        color: "white",
        letterSpacing: -2,
        userSelect: "none",
      }}
    >
      B<span style={{ color: GOLD }}>.</span>
    </span>
  );
};
