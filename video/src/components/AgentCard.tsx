import React from "react";
import { interpolate, spring } from "remotion";

interface AgentCardProps {
  name: string;
  color: string;
  description: string;
  frame: number;
  delay: number;
}

export const AgentCard: React.FC<AgentCardProps> = ({
  name,
  color,
  description,
  frame,
  delay,
}) => {
  const localFrame = frame - delay;

  const opacity = interpolate(localFrame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const y = interpolate(localFrame, [0, 20], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const scale = interpolate(localFrame, [0, 20], [0.8, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Active glow when "running"
  const isActive = localFrame > 20 && localFrame < 70;
  const glowOpacity = isActive
    ? interpolate(
        (localFrame - 20) % 30,
        [0, 15, 30],
        [0.3, 0.8, 0.3]
      )
    : 0;

  // Checkmark when done
  const isDone = localFrame >= 70;
  const checkOpacity = interpolate(localFrame, [70, 80], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${y}px) scale(${scale})`,
        width: 260,
        padding: 28,
        borderRadius: 20,
        backgroundColor: `${color}15`,
        border: `2px solid ${color}${isDone ? "60" : isActive ? "80" : "30"}`,
        boxShadow: isActive
          ? `0 0 30px ${color}${Math.round(glowOpacity * 40)
              .toString(16)
              .padStart(2, "0")}`
          : "none",
        transition: "border-color 0.3s",
      }}
    >
      {/* Status indicator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            backgroundColor: isDone ? "#10B981" : isActive ? color : `${color}60`,
            boxShadow: isActive ? `0 0 8px ${color}80` : "none",
          }}
        />
        {isDone && (
          <span
            style={{
              opacity: checkOpacity,
              fontSize: 14,
              fontWeight: 700,
              color: "#10B981",
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            Done
          </span>
        )}
        {isActive && (
          <span
            style={{
              fontSize: 14,
              fontWeight: 700,
              color,
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            Running...
          </span>
        )}
      </div>

      {/* Agent name */}
      <div
        style={{
          fontSize: 22,
          fontWeight: 800,
          color,
          letterSpacing: 1,
          textTransform: "uppercase",
          fontFamily: "system-ui, -apple-system, sans-serif",
          marginBottom: 8,
        }}
      >
        {name}
      </div>

      {/* Description */}
      <div
        style={{
          fontSize: 15,
          color: "rgba(255,255,255,0.5)",
          lineHeight: 1.4,
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {description}
      </div>
    </div>
  );
};
