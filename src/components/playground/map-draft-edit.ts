import { DIFF_EQUAL, DIFF_INSERT, diffCleanupSemanticLossless, diffMain, diffXIndex } from 'diff-match-patch-es';
import type { InitialEdit } from './initial-edit';

export function mapDraftEdit(source: string, draft: string, edit: InitialEdit): InitialEdit {
	if (source === draft) return edit;
	const { selection, command } = edit;
	const lines = source.split('\n');
	function offset(line: number, column: number) {
		if (line > lines.length) return source.length;
		return lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0)
			+ Math.min(column - 1, lines[line - 1].length);
	}
	function position(index: number) {
		const prefix = draft.slice(0, index);
		return { line: prefix.split('\n').length, column: index - prefix.lastIndexOf('\n') };
	}

	const anchor = offset(selection.selectionStartLineNumber, selection.selectionStartColumn);
	const focus = offset(selection.positionLineNumber, selection.positionColumn);
	const start = Math.min(anchor, focus);
	const end = Math.max(anchor, focus);
	const diffs = diffMain(source, draft, { diffTimeout: 0.05 });
	// Keep a deleted line together when the following line shares its prefix.
	diffCleanupSemanticLossless(diffs);
	// Map the start after any prior insertions, but exclude insertions at the selection's end.
	const mapped = diffXIndex(diffs, start);
	let cursor = 0;
	const unchanged = diffs.some(([op, text]) => {
		if (op === DIFF_INSERT) return false;
		const from = cursor;
		cursor += text.length;
		if (op !== DIFF_EQUAL || from > start || end > cursor) return false;
		if (start !== end) return true;
		if (start === cursor && start !== source.length) return false;
		// Backspace and word deletion can reach beyond the caret into a saved change.
		if (command?.id === 'deleteLeft' || command?.id === 'deleteWordLeft') {
			if (start === from || diffXIndex(diffs, start - 1) + 1 !== mapped) return false;
			if (command.id === 'deleteWordLeft') return from <= source.lastIndexOf('\n', start - 1) + 1;
		}
		if (command?.id === 'deleteWordRight') return cursor === source.length || source.slice(start, cursor).includes('\n');
		return true;
	});
	// If a draft changed the target, focus nearby without replacing the user's work.
	const b = position(unchanged ? mapped + focus - start : diffXIndex(diffs, focus));
	const a = unchanged ? position(mapped + anchor - start) : b;
	return {
		selection: {
			selectionStartLineNumber: a.line, selectionStartColumn: a.column,
			positionLineNumber: b.line, positionColumn: b.column
		},
		command: unchanged ? command : undefined
	};
}
