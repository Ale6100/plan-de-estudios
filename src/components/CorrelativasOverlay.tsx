import { RefObject, useLayoutEffect, useState } from "react";
import { materias } from "../utils/materias";

type NodeKey = "cbc" | number;

interface RawEdge {
  id: string;
  from: NodeKey;
  to: number;
  isBachiller: boolean;
}

type EdgeVariant = "bachiller" | "licenciatura" | "prereq" | "unlock";

interface ComputedEdge extends RawEdge {
  path: string;
  variant: EdgeVariant;
  opacity: number;
  strokeWidth: number;
  highlighted: boolean;
}

interface NodeBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  centerX: number;
  row: number;
}

interface CorrelativasOverlayProps {
  readonly containerRef: RefObject<HTMLDivElement>;
  readonly visibleIds: Set<number>;
  readonly cbcVisible: boolean;
  readonly activeId: number | null;
  readonly mostrarFlechas: boolean;
  readonly layoutKey: string;
}

const STROKE_COLORS: Record<EdgeVariant, string> = {
  bachiller: "#5B9BD5",
  licenciatura: "#B8934A",
  prereq: "#F0B45A",
  unlock: "#6FD09C",
};

function buildRoundedOrthoPath(points: Array<{ x: number; y: number }>): string {
  const cleaned: Array<{ x: number; y: number }> = [];
  for (const pt of points) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      cleaned.push(pt);
    }
  }
  if (cleaned.length < 2) return "";

  const parts: string[] = [`M ${cleaned[0].x.toFixed(1)} ${cleaned[0].y.toFixed(1)}`];

  for (let i = 1; i < cleaned.length - 1; i++) {
    const p0 = cleaned[i - 1];
    const p1 = cleaned[i];
    const p2 = cleaned[i + 1];

    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p1.x;
    const dy2 = p2.y - p1.y;

    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);

    const isCollinear = Math.abs(dx1 * dy2 - dy1 * dx2) < 0.1;
    if (isCollinear || len1 < 1 || len2 < 1) {
      parts.push(`L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`);
      continue;
    }

    const r = Math.min(8, len1 / 2, len2 / 2);
    const beforeX = p1.x - (dx1 / len1) * r;
    const beforeY = p1.y - (dy1 / len1) * r;
    const afterX = p1.x + (dx2 / len2) * r;
    const afterY = p1.y + (dy2 / len2) * r;

    parts.push(`L ${beforeX.toFixed(1)} ${beforeY.toFixed(1)}`);
    parts.push(
      `Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${afterX.toFixed(1)} ${afterY.toFixed(1)}`
    );
  }

  const last = cleaned[cleaned.length - 1];
  parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return parts.join(" ");
}

function getColumnChannels(boxes: NodeBox[], containerWidth: number): number[] {
  const cols: Array<{ left: number; right: number }> = [];
  const sorted = [...boxes].sort((a, b) => a.left - b.left);

  for (const box of sorted) {
    const existing = cols.find((c) => Math.abs(c.left - box.left) < 28);
    if (existing) {
      existing.left = Math.min(existing.left, box.left);
      existing.right = Math.max(existing.right, box.right);
    } else {
      cols.push({ left: box.left, right: box.right });
    }
  }

  if (cols.length === 0) return [12, containerWidth - 12];

  const channels: number[] = [];
  channels.push(Math.max(10, cols[0].left * 0.5));
  for (let i = 0; i < cols.length - 1; i++) {
    channels.push((cols[i].right + cols[i + 1].left) / 2);
  }
  const lastRight = cols[cols.length - 1].right;
  channels.push(Math.min(containerWidth - 10, lastRight + (containerWidth - lastRight) * 0.5));

  return channels;
}

function routeMultiRowEdge(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  outIdx: number,
  inIdx: number,
  channels: number[],
  channelUseCount: Map<number, number>,
  containerWidth: number
): string {
  const avgX = (x1 + x2) / 2;
  let bestChannelIdx = 0;
  let bestDist = Infinity;

  for (let i = 0; i < channels.length; i++) {
    const d = Math.abs(channels[i] - avgX) + Math.abs(channels[i] - x1) * 0.25;
    if (d < bestDist) {
      bestDist = d;
      bestChannelIdx = i;
    }
  }

  const used = channelUseCount.get(bestChannelIdx) ?? 0;
  channelUseCount.set(bestChannelIdx, used + 1);
  const laneShift =
    (used === 0 ? 0 : used % 2 === 1 ? Math.ceil(used / 2) : -used / 2) * 6;
  const channelX = Math.max(
    8,
    Math.min(containerWidth - 8, channels[bestChannelIdx] + laneShift)
  );

  const exitY = y1 + 14 + (outIdx % 3) * 5;
  const entryY = Math.max(exitY + 8, y2 - 34 - (inIdx % 3) * 6);

  return buildRoundedOrthoPath([
    { x: x1, y: y1 },
    { x: x1, y: exitY },
    { x: channelX, y: exitY },
    { x: channelX, y: entryY },
    { x: x2, y: entryY },
    { x: x2, y: y2 },
  ]);
}

export default function CorrelativasOverlay({
  containerRef,
  visibleIds,
  cbcVisible,
  activeId,
  mostrarFlechas,
  layoutKey,
}: CorrelativasOverlayProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [edges, setEdges] = useState<ComputedEdge[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;

    const compute = () => {
      const containerRect = container.getBoundingClientRect();
      if (containerRect.width === 0 || containerRect.height === 0) return;

      const nodeMap = new Map<NodeKey, NodeBox>();
      const carreraBoxes: NodeBox[] = [];

      const elements = container.querySelectorAll<HTMLElement>("[data-node-id]");
      elements.forEach((el) => {
        const rawId = el.dataset.nodeId;
        const row = Number(el.dataset.rowIndex ?? "0");
        if (!rawId) return;

        const rect = el.getBoundingClientRect();
        const box: NodeBox = {
          left: rect.left - containerRect.left,
          right: rect.right - containerRect.left,
          top: rect.top - containerRect.top,
          bottom: rect.bottom - containerRect.top,
          width: rect.width,
          centerX: rect.left - containerRect.left + rect.width / 2,
          row,
        };

        if (rawId === "cbc") {
          nodeMap.set("cbc", box);
        } else {
          const numId = Number(rawId);
          nodeMap.set(numId, box);
          if (numId >= 2 && row < 8) carreraBoxes.push(box);
        }
      });

      const byId = new Map(materias.map((m) => [m.id, m]));
      const rawEdges: RawEdge[] = [];

      if (cbcVisible && nodeMap.has("cbc")) {
        for (const targetId of [2, 3, 4]) {
          if (visibleIds.has(targetId) && nodeMap.has(targetId)) {
            rawEdges.push({
              id: `cbc-${targetId}`,
              from: "cbc",
              to: targetId,
              isBachiller: targetId !== 4,
            });
          }
        }
      }

      for (const materia of materias) {
        if (materia.id < 2 || !visibleIds.has(materia.id) || !nodeMap.has(materia.id)) {
          continue;
        }
        for (const reqId of materia.correlativaCon) {
          if (reqId < 2 || !visibleIds.has(reqId) || !nodeMap.has(reqId)) {
            continue;
          }
          const src = byId.get(reqId);
          rawEdges.push({
            id: `${reqId}-${materia.id}`,
            from: reqId,
            to: materia.id,
            isBachiller: Boolean(src?.esBachiller && materia.esBachiller),
          });
        }
      }

      const outgoingByNode = new Map<NodeKey, RawEdge[]>();
      const incomingByNode = new Map<number, RawEdge[]>();

      for (const edge of rawEdges) {
        const outList = outgoingByNode.get(edge.from) ?? [];
        outList.push(edge);
        outgoingByNode.set(edge.from, outList);

        const inList = incomingByNode.get(edge.to) ?? [];
        inList.push(edge);
        incomingByNode.set(edge.to, inList);
      }

      outgoingByNode.forEach((list) => {
        list.sort((a, b) => {
          const ax = nodeMap.get(a.to)?.centerX ?? 0;
          const bx = nodeMap.get(b.to)?.centerX ?? 0;
          return ax - bx;
        });
      });

      incomingByNode.forEach((list) => {
        list.sort((a, b) => {
          const ax = nodeMap.get(a.from)?.centerX ?? 0;
          const bx = nodeMap.get(b.from)?.centerX ?? 0;
          return ax - bx;
        });
      });

      const channels = getColumnChannels(carreraBoxes, containerRect.width);
      const channelUseCount = new Map<number, number>();
      const rowSpanUseCount = new Map<string, number>();

      const computed: ComputedEdge[] = [];

      for (const edge of rawEdges) {
        const src = nodeMap.get(edge.from);
        const dst = nodeMap.get(edge.to);
        if (!src || !dst) continue;

        const outList = outgoingByNode.get(edge.from) ?? [edge];
        const outIdx = outList.indexOf(edge);
        const outSpread = Math.min(src.width * 0.45, Math.max(0, (outList.length - 1) * 18));
        const x1 =
          outList.length === 1
            ? src.centerX
            : src.centerX - outSpread / 2 + (outSpread * outIdx) / (outList.length - 1);

        const inList = incomingByNode.get(edge.to) ?? [edge];
        const inIdx = inList.indexOf(edge);
        const inSpread = Math.min(dst.width * 0.45, Math.max(0, (inList.length - 1) * 18));
        const x2 =
          inList.length === 1
            ? dst.centerX
            : dst.centerX - inSpread / 2 + (inSpread * inIdx) / (inList.length - 1);

        const y1 = src.bottom + 2;
        const y2 = dst.top - 5;

        let path = "";
        const rowDiff = dst.row - src.row;

        if (rowDiff <= 1) {
          if (Math.abs(x2 - x1) < 2) {
            path = buildRoundedOrthoPath([
              { x: x1, y: y1 },
              { x: x2, y: y2 },
            ]);
          } else {
            const spanKey = `${src.row}-${dst.row}`;
            const laneIdx = rowSpanUseCount.get(spanKey) ?? 0;
            rowSpanUseCount.set(spanKey, laneIdx + 1);

            const midBase = (y1 + y2) / 2;
            const offset = ((laneIdx % 3) - 1) * 7;
            const midY = Math.max(y1 + 10, Math.min(y2 - 10, midBase + offset));

            path = buildRoundedOrthoPath([
              { x: x1, y: y1 },
              { x: x1, y: midY },
              { x: x2, y: midY },
              { x: x2, y: y2 },
            ]);
          }
        } else {
          path = routeMultiRowEdge(
            x1,
            y1,
            x2,
            y2,
            outIdx,
            inIdx,
            channels,
            channelUseCount,
            containerRect.width
          );
        }

        const isIncoming = activeId !== null && edge.to === activeId;
        const isOutgoing = activeId !== null && edge.from === activeId;

        let variant: EdgeVariant = edge.isBachiller ? "bachiller" : "licenciatura";
        let opacity = !mostrarFlechas ? 0 : edge.isBachiller ? 0.38 : 0.30;
        let strokeWidth = edge.isBachiller ? 1.4 : 1.25;
        let highlighted = false;

        if (activeId !== null) {
          if (isIncoming) {
            variant = "prereq";
            opacity = 1;
            strokeWidth = 2;
            highlighted = true;
          } else if (isOutgoing) {
            variant = "unlock";
            opacity = 1;
            strokeWidth = 2;
            highlighted = true;
          } else {
            opacity = mostrarFlechas ? 0.06 : 0;
          }
        }

        computed.push({
          ...edge,
          path,
          variant,
          opacity,
          strokeWidth,
          highlighted,
        });
      }

      computed.sort((a, b) => Number(a.highlighted) - Number(b.highlighted));

      setSize({
        width: containerRect.width,
        height: containerRect.height,
      });
      setEdges(computed);
    };

    const scheduleCompute = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(compute);
    };

    scheduleCompute();

    const resizeObserver = new ResizeObserver(scheduleCompute);
    resizeObserver.observe(container);
    window.addEventListener("resize", scheduleCompute);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", scheduleCompute);
    };
  }, [containerRef, visibleIds, cbcVisible, activeId, mostrarFlechas, layoutKey]);

  if (size.width === 0 || size.height === 0) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${size.width} ${size.height}`}
      className="pointer-events-none hidden md:block absolute inset-0 z-0 overflow-visible"
    >
      <defs>
        {(Object.keys(STROKE_COLORS) as EdgeVariant[]).map((variant) => (
          <marker
            key={variant}
            id={`arrow-${variant}`}
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 7 4 L 0 7 z" fill={STROKE_COLORS[variant]} />
          </marker>
        ))}
      </defs>

      {edges.map((edge) =>
        edge.opacity === 0 || !edge.path ? null : (
          <path
            key={edge.id}
            d={edge.path}
            fill="none"
            stroke={STROKE_COLORS[edge.variant]}
            strokeWidth={edge.strokeWidth}
            opacity={edge.opacity}
            strokeLinecap="round"
            strokeLinejoin="round"
            markerEnd={`url(#arrow-${edge.variant})`}
            className="transition-[opacity,stroke-width] duration-150"
          />
        )
      )}
    </svg>
  );
}
