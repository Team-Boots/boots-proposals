import React from "react";
import { useCurrentFrame } from "remotion";

interface TypewriterTextProps {
  text: string;
  startFrame: number;
  charsPerFrame?: number;
  style?: React.CSSProperties;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  startFrame,
  charsPerFrame = 0.8,
  style = {},
}) => {
  const frame = useCurrentFrame();
  const elapsed = Math.max(0, frame - startFrame);
  const charsToShow = Math.min(
    Math.floor(elapsed * charsPerFrame),
    text.length
  );

  return (
    <span style={style}>
      {text.slice(0, charsToShow)}
      {charsToShow < text.length && (
        <span
          style={{
            borderRight: "3px solid #F5A623",
            paddingRight: 2,
            animation: "none",
          }}
        />
      )}
    </span>
  );
};
