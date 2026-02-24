import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { BootsLogo } from "./components/BootsLogo";

const NAVY = "#0B1D3A";
const GOLD = "#F5A623";

/* ─── Pipeline data (mirrors landing page LandingDemoOrchestration) ─── */

const AGENTS = [
  {
    name: "Researcher",
    color: "#2563EB",
    desc: "Pulls client & org context",
    messages: [
      "Analyzing client background...",
      "Pulling industry benchmarks...",
      "Context gathered.",
    ],
  },
  {
    name: "Strategist",
    color: "#7C3AED",
    desc: "Builds positioning & angle",
    messages: [
      "Mapping value propositions...",
      "Pricing model selected.",
    ],
  },
  {
    name: "Writer",
    color: "#059669",
    desc: "Drafts the full proposal",
    messages: [
      "Drafting executive summary...",
      "Writing scope of work...",
      "Building timeline & pricing...",
      "First draft complete.",
    ],
  },
  {
    name: "Reviewer",
    color: "#D97706",
    desc: "Quality check before delivery",
    messages: [
      "Checking consistency...",
      "Polishing language...",
      "Proposal approved.",
    ],
  },
];

const ALL_MESSAGES = AGENTS.flatMap((a) =>
  a.messages.map((text) => ({ agent: a.name, color: a.color, text }))
);

/* ─── Main Composition ─── */

export const BootsLaunchVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: NAVY }}>
      <Sequence from={0} durationInFrames={90}>
        <LogoReveal />
      </Sequence>
      <Sequence from={90} durationInFrames={150}>
        <PainPoint />
      </Sequence>
      <Sequence from={240} durationInFrames={120}>
        <Solution />
      </Sequence>
      <Sequence from={360} durationInFrames={360}>
        <AgentShowcase />
      </Sequence>
      <Sequence from={720} durationInFrames={180}>
        <CallToAction />
      </Sequence>
    </AbsoluteFill>
  );
};

/* ─── SCENE 1: Logo Reveal ─── */

const LogoReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame, fps, config: { damping: 12, stiffness: 80 } });
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const glowOpacity = interpolate(frame, [40, 60, 80], [0, 0.6, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", backgroundColor: NAVY }}>
      <div
        style={{
          position: "absolute",
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${GOLD}40 0%, transparent 70%)`,
          opacity: glowOpacity,
        }}
      />
      <div style={{ opacity, transform: `scale(${scale})` }}>
        <BootsLogo size={160} />
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 2: Pain Point ─── */

const PainPoint: React.FC = () => {
  const frame = useCurrentFrame();
  const line1Opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const line1Y = interpolate(frame, [0, 20], [30, 0], { extrapolateRight: "clamp" });
  const line2Opacity = interpolate(frame, [40, 60], [0, 1], { extrapolateRight: "clamp" });
  const line2Y = interpolate(frame, [40, 60], [30, 0], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", backgroundColor: NAVY, padding: 80 }}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            opacity: line1Opacity,
            transform: `translateY(${line1Y}px)`,
            fontSize: 64,
            fontWeight: 800,
            color: "white",
            lineHeight: 1.3,
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          You spend <span style={{ color: GOLD }}>hours</span> writing proposals.
        </div>
        <div
          style={{
            opacity: line2Opacity,
            transform: `translateY(${line2Y}px)`,
            fontSize: 36,
            fontWeight: 400,
            color: "rgba(255,255,255,0.5)",
            marginTop: 24,
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          And still leave money on the table.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 3: Solution ─── */

const Solution: React.FC = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const y = interpolate(frame, [0, 20], [40, 0], { extrapolateRight: "clamp" });
  const numberScale = spring({ frame: frame - 30, fps: 30, config: { damping: 8, stiffness: 100 } });

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", backgroundColor: NAVY, padding: 80 }}>
      <div style={{ textAlign: "center", opacity, transform: `translateY(${y}px)` }}>
        <div
          style={{
            fontSize: 52,
            fontWeight: 800,
            color: "white",
            lineHeight: 1.4,
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          What if <span style={{ color: GOLD }}>4 AI agents</span>
          <br />
          did it in{" "}
          <span
            style={{
              display: "inline-block",
              transform: `scale(${Math.max(0, numberScale)})`,
              color: GOLD,
              fontSize: 72,
            }}
          >
            60 seconds
          </span>
          ?
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 4: Agent Showcase (WHITE background + conversation feed) ─── */

const AgentShowcase: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isSquare = width === height;

  // Each message appears every ~25 frames (staggered reveal)
  const FRAMES_PER_MSG = 25;
  const totalMsgs = ALL_MESSAGES.length; // 11 messages

  // How many messages are visible
  const visibleMsgCount = Math.min(
    Math.floor(frame / FRAMES_PER_MSG),
    totalMsgs
  );

  // Figure out which agent is currently active based on visible messages
  const getAgentState = (agentIndex: number) => {
    const msgsBeforeThisAgent = AGENTS.slice(0, agentIndex).reduce(
      (sum, a) => sum + a.messages.length,
      0
    );
    const msgsIncludingThisAgent = msgsBeforeThisAgent + AGENTS[agentIndex].messages.length;

    if (visibleMsgCount >= msgsIncludingThisAgent) return "done";
    if (visibleMsgCount > msgsBeforeThisAgent) return "active";
    return "pending";
  };

  const allDone = visibleMsgCount >= totalMsgs;
  const completeOpacity = interpolate(
    frame,
    [totalMsgs * FRAMES_PER_MSG, totalMsgs * FRAMES_PER_MSG + 20],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const titleOpacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "white" }}>
      {/* Title */}
      <div
        style={{
          position: "absolute",
          top: isSquare ? 40 : 50,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: titleOpacity,
        }}
      >
        <span
          style={{
            fontSize: isSquare ? 36 : 42,
            fontWeight: 800,
            color: NAVY,
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          Four agents. One pipeline.
        </span>
      </div>

      {/* Main content area */}
      <div
        style={{
          display: "flex",
          flexDirection: isSquare ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: isSquare ? 24 : 48,
          padding: isSquare ? "100px 40px 80px" : "120px 60px 80px",
          height: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* Left side: Agent pipeline pills (2x2 grid) */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: isSquare ? 12 : 16,
            justifyContent: "center",
            width: isSquare ? "100%" : "45%",
            maxWidth: isSquare ? 600 : undefined,
          }}
        >
          {AGENTS.map((agent, i) => {
            const state = getAgentState(i);
            const cardDelay = i * 15;
            const cardOpacity = interpolate(frame, [cardDelay, cardDelay + 15], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const cardY = interpolate(frame, [cardDelay, cardDelay + 15], [20, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });

            return (
              <div
                key={agent.name}
                style={{
                  opacity: cardOpacity,
                  transform: `translateY(${cardY}px)`,
                  width: isSquare ? "calc(50% - 6px)" : "calc(50% - 8px)",
                  padding: isSquare ? 16 : 20,
                  borderRadius: 16,
                  backgroundColor:
                    state === "active"
                      ? `${agent.color}10`
                      : state === "done"
                      ? "#F0FDF4"
                      : "#F9FAFB",
                  border: `2px solid ${
                    state === "active"
                      ? agent.color
                      : state === "done"
                      ? "#10B981"
                      : "#E5E7EB"
                  }`,
                  boxShadow:
                    state === "active"
                      ? `0 0 20px ${agent.color}20`
                      : "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      backgroundColor:
                        state === "done"
                          ? "#10B981"
                          : state === "active"
                          ? agent.color
                          : "#D1D5DB",
                    }}
                  />
                  <span
                    style={{
                      fontSize: isSquare ? 13 : 15,
                      fontWeight: 800,
                      color: state === "done" ? "#10B981" : agent.color,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      fontFamily: "system-ui, -apple-system, sans-serif",
                    }}
                  >
                    {agent.name}
                  </span>
                  {state === "done" && (
                    <span
                      style={{
                        marginLeft: "auto",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#10B981",
                        fontFamily: "system-ui, -apple-system, sans-serif",
                      }}
                    >
                      Done
                    </span>
                  )}
                  {state === "active" && (
                    <span
                      style={{
                        marginLeft: "auto",
                        fontSize: 11,
                        fontWeight: 700,
                        color: agent.color,
                        fontFamily: "system-ui, -apple-system, sans-serif",
                      }}
                    >
                      Running...
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: isSquare ? 12 : 14,
                    color: "#6B7280",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                  }}
                >
                  {agent.desc}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right side: Live conversation feed (browser chrome) */}
        <div
          style={{
            width: isSquare ? "100%" : "50%",
            maxWidth: isSquare ? 600 : undefined,
          }}
        >
          <div
            style={{
              backgroundColor: "#0d1117",
              borderRadius: 16,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.1)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
            }}
          >
            {/* Browser title bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 16px",
                borderBottom: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <div style={{ display: "flex", gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "rgba(248,113,113,0.6)" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "rgba(251,191,36,0.6)" }} />
                <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "rgba(52,211,153,0.6)" }} />
              </div>
              <span
                style={{
                  fontSize: 11,
                  color: "rgba(255,255,255,0.3)",
                  fontFamily: "monospace",
                  marginLeft: 8,
                }}
              >
                boots-orchestrator
              </span>
            </div>

            {/* Pipeline status pills */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "8px 16px",
                borderBottom: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              {AGENTS.map((agent, i) => {
                const state = getAgentState(i);
                return (
                  <div key={agent.name} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    {i > 0 && (
                      <div style={{ width: 16, height: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
                    )}
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 100,
                        fontFamily: "system-ui, -apple-system, sans-serif",
                        backgroundColor:
                          state === "active" ? `${agent.color}25` : "transparent",
                        color:
                          state === "active"
                            ? agent.color
                            : state === "done"
                            ? `${agent.color}99`
                            : "rgba(255,255,255,0.2)",
                        border:
                          state === "active"
                            ? `1px solid ${agent.color}50`
                            : "1px solid transparent",
                      }}
                    >
                      {agent.name}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Message feed */}
            <div
              style={{
                padding: 16,
                minHeight: isSquare ? 180 : 240,
                fontFamily: "monospace",
                fontSize: isSquare ? 13 : 14,
              }}
            >
              {ALL_MESSAGES.slice(0, visibleMsgCount).map((msg, i) => {
                const msgFrame = i * FRAMES_PER_MSG;
                const msgOpacity = interpolate(
                  frame,
                  [msgFrame, msgFrame + 10],
                  [0, 1],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );
                const msgY = interpolate(
                  frame,
                  [msgFrame, msgFrame + 10],
                  [8, 0],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );

                return (
                  <div
                    key={i}
                    style={{
                      opacity: msgOpacity,
                      transform: `translateY(${msgY}px)`,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ color: msg.color, flexShrink: 0, marginTop: 1 }}>
                      ›
                    </span>
                    <span style={{ color: "rgba(255,255,255,0.7)" }}>
                      <span style={{ fontWeight: 700, color: msg.color }}>
                        [{msg.agent}]
                      </span>{" "}
                      {msg.text}
                    </span>
                  </div>
                );
              })}

              {/* Completion message */}
              {allDone && (
                <div
                  style={{
                    opacity: completeOpacity,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 12,
                    paddingTop: 10,
                    borderTop: "1px solid rgba(255,255,255,0.1)",
                  }}
                >
                  <span style={{ color: "#10B981", fontSize: 16 }}>✓</span>
                  <span style={{ color: "#10B981", fontWeight: 700, fontSize: isSquare ? 14 : 16 }}>
                    Proposal ready — 47 seconds
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom badge */}
      {allDone && (
        <div
          style={{
            position: "absolute",
            bottom: isSquare ? 30 : 40,
            left: 0,
            right: 0,
            textAlign: "center",
            opacity: completeOpacity,
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 20px",
              borderRadius: 100,
              backgroundColor: "#F0FDF4",
              border: "1px solid #BBF7D0",
              fontSize: isSquare ? 14 : 16,
              fontWeight: 700,
              color: "#059669",
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: "50%", backgroundColor: "#10B981" }} />
            Proposal ready in 60 seconds
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ─── SCENE 5: CTA ─── */

const CallToAction: React.FC = () => {
  const frame = useCurrentFrame();
  const badgeOpacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const headlineOpacity = interpolate(frame, [20, 40], [0, 1], { extrapolateRight: "clamp" });
  const headlineY = interpolate(frame, [20, 40], [30, 0], { extrapolateRight: "clamp" });
  const urlOpacity = interpolate(frame, [60, 80], [0, 1], { extrapolateRight: "clamp" });
  const scarcityOpacity = interpolate(frame, [100, 120], [0, 1], { extrapolateRight: "clamp" });
  const pulse = interpolate(frame % 30, [0, 15, 30], [1, 1.05, 1]);

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", backgroundColor: NAVY, padding: 80 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at 50% 100%, ${GOLD}15 0%, transparent 50%)`,
        }}
      />
      <div style={{ textAlign: "center", position: "relative" }}>
        <div style={{ opacity: badgeOpacity, marginBottom: 24 }}>
          <span
            style={{
              display: "inline-block",
              padding: "8px 20px",
              borderRadius: 100,
              backgroundColor: `${GOLD}20`,
              border: `1px solid ${GOLD}40`,
              fontSize: 16,
              fontWeight: 700,
              color: GOLD,
              letterSpacing: 2,
              textTransform: "uppercase",
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            Now Live
          </span>
        </div>
        <div
          style={{
            opacity: headlineOpacity,
            transform: `translateY(${headlineY}px)`,
            fontSize: 56,
            fontWeight: 800,
            color: "white",
            lineHeight: 1.3,
            fontFamily: "system-ui, -apple-system, sans-serif",
            marginBottom: 32,
          }}
        >
          Stop filling templates.
          <br />
          <span style={{ color: GOLD }}>Start closing deals.</span>
        </div>
        <div
          style={{
            opacity: urlOpacity,
            fontSize: 32,
            fontWeight: 600,
            color: "rgba(255,255,255,0.7)",
            fontFamily: "system-ui, -apple-system, monospace",
            marginBottom: 40,
          }}
        >
          portal.bootsagentai.com
        </div>
        <div style={{ opacity: scarcityOpacity, transform: `scale(${pulse})` }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 28px",
              borderRadius: 100,
              backgroundColor: "rgba(239, 68, 68, 0.15)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              fontSize: 20,
              fontWeight: 800,
              color: "#FCA5A5",
              letterSpacing: 1,
              textTransform: "uppercase",
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: "50%", backgroundColor: "#EF4444" }} />
            Launch pricing — first 15 signups only
          </span>
        </div>
        <div
          style={{
            marginTop: 48,
            opacity: interpolate(frame, [140, 160], [0, 1], { extrapolateRight: "clamp" }),
          }}
        >
          <BootsLogo size={48} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
