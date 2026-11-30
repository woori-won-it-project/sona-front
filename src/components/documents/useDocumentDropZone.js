import { useState } from 'react';

export default function useDocumentDropZone({ locked, onDrop }) {
  const [dragging, setDragging] = useState(false);

  return {
    'data-dragging': dragging && !locked,
    onDragOver(event) {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = locked ? 'none' : 'copy';
      if (!locked) setDragging(true);
    },
    onDragLeave(event) {
      if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop(event) {
      event.preventDefault();
      setDragging(false);
      if (!locked) void onDrop(Array.from(event.dataTransfer.files));
    },
  };
}
