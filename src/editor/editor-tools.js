/**
 * Pointer handlers for the editor mini canvas — select, add, and drag shapes.
 */

import { getState } from '../state/app-state.js';
import { SHAPE_DEFAULTS } from '../animation/schema.js';
import { mutatePatternSchema } from '../patterns/manager.js';
import { getEditorState, setSelected } from './editor-state.js';
import { hitTestShape } from './editor-preview.js';

export function attachEditorTools(canvasEl, preview) {
  let dragging   = null;
  let drawing    = null;

  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup',   onPointerUp);
  canvasEl.addEventListener('click', onCanvasClick);

  function onCanvasClick(e) {
    const { activeTool } = getEditorState();
    if (activeTool === 'select' && e.target === canvasEl.querySelector('svg')) {
      setSelected(null);
      preview.setSelection(null);
    }
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    const { activeTool, selectedId } = getEditorState();
    const pt   = clientToLocal(e, canvasEl);
    const norm = preview.pixelToNorm(pt.x, pt.y);

    if (activeTool === 'select') {
      const shapes = getState().patternSchema?.shapes ?? [];
      const hitId  = hitTestShape(norm, shapes);
      if (hitId) {
        setSelected(hitId);
        preview.setSelection(hitId);
        const shape = findShape(hitId);
        if (shape) {
          dragging = { id: hitId, start: pt, snapshot: snapshotShape(shape) };
          canvasEl.setPointerCapture(e.pointerId);
        }
      } else {
        setSelected(null);
        preview.setSelection(null);
      }
      e.preventDefault();
      return;
    }

    if (activeTool === 'line') {
      drawing = { type: 'line', start: norm };
      canvasEl.setPointerCapture(e.pointerId);
    } else {
      addShape(activeTool, norm);
    }
  }

  function onPointerMove(e) {
    if (dragging) {
      dragging.current = clientToLocal(e, canvasEl);
      return;
    }

    if (drawing?.type === 'line') {
      const pt   = clientToLocal(e, canvasEl);
      drawing.end = preview.pixelToNorm(pt.x, pt.y);
    }
  }

  function onPointerUp(e) {
    if (dragging?.current) {
      const dx = (dragging.current.x - dragging.start.x) / preview.scale;
      const dy = (dragging.current.y - dragging.start.y) / preview.scale;
      moveShape(dragging.id, dragging.snapshot, dx, dy);
    }

    if (drawing?.type === 'line' && drawing.end) {
      const id = newId('line');
      mutatePatternSchema(schema => {
        schema.shapes ??= [];
        schema.shapes.push({
          id,
          ...SHAPE_DEFAULTS.line,
          x1: drawing.start.x, y1: drawing.start.y,
          x2: drawing.end.x,   y2: drawing.end.y,
        });
        return schema;
      });
      setSelected(id);
    }
    dragging = null;
    drawing  = null;
    canvasEl.releasePointerCapture?.(e.pointerId);
  }

  function addShape(type, norm) {
    const id = newId(type);
    const defaults = SHAPE_DEFAULTS[type];
    if (!defaults) return;

    mutatePatternSchema(schema => {
      schema.shapes ??= [];
      const shape = { id, ...structuredClone(defaults) };
      if (type === 'circle' || type === 'arc') {
        shape.cx = norm.x;
        shape.cy = norm.y;
      } else if (type === 'rect') {
        shape.x = norm.x - defaults.w / 2;
        shape.y = norm.y - defaults.h / 2;
      }
      schema.shapes.push(shape);
      return schema;
    });
    setSelected(id);
  }

  function findShape(id) {
    return getState().patternSchema?.shapes?.find(s => s.id === id) ?? null;
  }

  function snapshotShape(shape) {
    return structuredClone(shape);
  }

  function moveShape(id, snap, dx, dy) {
    mutatePatternSchema(schema => {
      const shape = schema.shapes?.find(s => s.id === id);
      if (!shape) return schema;

      if (shape.type === 'line') {
        shape.x1 = snap.x1 + dx;
        shape.y1 = snap.y1 + dy;
        shape.x2 = snap.x2 + dx;
        shape.y2 = snap.y2 + dy;
      } else if (shape.type === 'circle' || shape.type === 'arc') {
        shape.cx = snap.cx + dx;
        shape.cy = snap.cy + dy;
      } else if (shape.type === 'rect') {
        shape.x = snap.x + dx;
        shape.y = snap.y + dy;
      }
      return schema;
    });
  }

  return {
    onShapeSelected(id) {
      preview.setSelection(id);
    },
  };
}

function clientToLocal(e, el) {
  const rect = el.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function newId(type) {
  return `${type}-${crypto.randomUUID().slice(0, 8)}`;
}
