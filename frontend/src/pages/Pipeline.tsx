import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { ApiError } from "../api/client";
import { useMoveDeal, usePipeline } from "../api/queries";
import type { Deal, StageColumn } from "../api/types";
import { DealForm } from "../components/DealForm";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { LateBadge } from "../ui/LateBadge";
import { Money } from "../ui/Money";
import { PageHeader } from "../ui/PageHeader";
import { Panel } from "../ui/Panel";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/Toast";
import { boardTotals, locate, moveCard } from "../lib/board";
import { STAGE_LABELS, shortDate } from "../lib/format";

const CLOSED = new Set(["won", "lost"]);

const cardId = (deal: Deal) => `deal-${deal.id}`;

function columnOf(columns: StageColumn[], id: string): string | null {
  if (columns.some((column) => column.stage === id)) return id;
  const owner = columns.find((column) =>
    column.cards.some((card) => cardId(card) === id),
  );
  return owner?.stage ?? null;
}

export function Pipeline() {
  const query = usePipeline();
  const move = useMoveDeal();
  const { notify } = useToast();

  const [columns, setColumns] = useState<StageColumn[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [form, setForm] = useState<{ open: boolean; stage: string }>({
    open: false,
    stage: "new",
  });

  /** The last board the server gave us: the rollback target. */
  const server = useRef<StageColumn[]>([]);

  useEffect(() => {
    if (!query.data) return;
    server.current = query.data.columns;
    setColumns(query.data.columns);
  }, [query.data]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeDeal = useMemo(() => {
    const id = activeId?.replace("deal-", "");
    return columns.flatMap((column) => column.cards).find((card) => String(card.id) === id);
  }, [activeId, columns]);

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const onDragOver = useCallback(
    (event: DragOverEvent) => {
      const overId = event.over?.id;
      if (!overId) return;
      const active = String(event.active.id);
      const over = String(overId);

      setColumns((current) => {
        const from = columnOf(current, active);
        const to = columnOf(current, over);
        if (!from || !to || from === to) return current;
        const target = current.find((column) => column.stage === to);
        if (!target) return current;
        const index = over === to ? target.cards.length : target.cards.findIndex((card) => cardId(card) === over);
        return moveCard(current, Number(active.replace("deal-", "")), to, index);
      });
    },
    [],
  );

  const onDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setActiveId(null);
      const overId = event.over?.id;
      if (!overId) {
        setColumns(server.current);
        return;
      }

      const active = String(event.active.id);
      const over = String(overId);
      const dealId = Number(active.replace("deal-", ""));
      const to = columnOf(columns, over);
      if (!to) {
        setColumns(server.current);
        return;
      }

      const target = columns.find((column) => column.stage === to);
      if (!target) return;
      const index =
        over === to
          ? Math.max(0, target.cards.length - 1)
          : target.cards.findIndex((card) => cardId(card) === over);

      const before = locate(server.current, dealId);
      const next = moveCard(columns, dealId, to, index);
      setColumns(next);
      const after = locate(next, dealId);

      // Dropped back where it started: no request, no toast.
      if (!after || (before && before.stage === after.stage && before.index === after.index)) {
        return;
      }

      try {
        await move.mutateAsync({ id: dealId, stage: after.stage as Deal["stage"], index: after.index });
      } catch (error) {
        setColumns(server.current);
        notify(
          error instanceof ApiError
            ? `Move was not saved: ${error.message}`
            : "Move was not saved. The board has been restored.",
          "error",
        );
      }
    },
    [columns, move, notify],
  );

  if (query.isLoading) {
    return (
      <Panel>
        <Skeleton rows={8} />
      </Panel>
    );
  }

  if (query.isError) {
    return (
      <Panel>
        <EmptyState
          title="The pipeline could not be loaded"
          body={query.error instanceof ApiError ? query.error.message : "Try refreshing the page."}
        />
      </Panel>
    );
  }

  const totals = boardTotals(columns);

  return (
    <>
      <PageHeader
        title="Pipeline"
        subtitle="Every open deal, by stage."
        actions={
          <Button variant="primary" onClick={() => setForm({ open: true, stage: "new" })}>
            + New deal
          </Button>
        }
      />

      <div className="board-totals" aria-label="Open pipeline totals">
        <div>
          <span>Open pipeline</span>
          <b>
            <Money cents={totals.open_pipeline_cents} />
          </b>
        </div>
        <div>
          <span>Expected revenue</span>
          <b>
            <Money cents={totals.open_expected_cents} />
          </b>
        </div>
        <div>
          <span>Open deals</span>
          <b className="mono">{totals.open_count}</b>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={(event) => void onDragEnd(event)}
        onDragCancel={() => {
          setActiveId(null);
          setColumns(server.current);
        }}
      >
        <div className="board">
          {columns.map((column) => (
            <BoardColumn
              key={column.stage}
              column={column}
              onAdd={() => setForm({ open: true, stage: column.stage })}
            />
          ))}
        </div>
        <DragOverlay>
          {activeDeal ? (
            <div className="deal-card" style={{ cursor: "grabbing" }}>
              <CardBody deal={activeDeal} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <DealForm
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        stage={form.stage}
      />
    </>
  );
}

function BoardColumn({ column, onAdd }: { column: StageColumn; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.stage });
  const closed = CLOSED.has(column.stage);

  return (
    <section
      ref={setNodeRef}
      className={["column", closed ? "closed" : "", isOver ? "over" : ""]
        .filter(Boolean)
        .join(" ")}
      data-stage={column.stage}
      aria-label={`${STAGE_LABELS[column.stage]} column`}
    >
      <header className="column-head">
        <span className="column-title">
          {STAGE_LABELS[column.stage]}
          <span className="count">{column.count}</span>
        </span>
        <span className="column-money">
          <Money cents={column.value_cents} />
          {closed ? null : (
            <span className="expected">exp. <Money cents={column.expected_cents} /></span>
          )}
        </span>
      </header>

      <SortableContext
        items={column.cards.map(cardId)}
        strategy={verticalListSortingStrategy}
      >
        <button type="button" className="add-deal" onClick={onAdd}>
          + Add deal
        </button>
        {column.cards.map((deal) => (
          <SortableCard key={deal.id} deal={deal} />
        ))}
      </SortableContext>
    </section>
  );
}

function SortableCard({ deal }: { deal: Deal }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardId(deal),
  });

  return (
    <div
      ref={setNodeRef}
      className={["deal-card", isDragging ? "dragging" : ""].filter(Boolean).join(" ")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={`Deal ${deal.name}`}
      {...attributes}
      {...listeners}
    >
      <CardBody deal={deal} />
    </div>
  );
}

function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="name">
        <Link to={`/deals/${deal.id}`} tabIndex={-1} draggable={false}>
          {deal.name}
        </Link>
      </div>
      <div className="org">{deal.organization_name ?? "No organization"}</div>
      <div className="contact">{deal.main_contact_name}</div>
      <div className="foot">
        <span className="money">
          <Money cents={deal.value_cents} />
        </span>
        <span className="prob">{deal.probability}%</span>
        <span className={deal.late ? "due late" : "due"}>
          {shortDate(deal.close_date)}
          {deal.late ? <LateBadge /> : null}
        </span>
      </div>
    </>
  );
}
