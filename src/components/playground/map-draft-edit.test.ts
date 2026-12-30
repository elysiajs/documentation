import { expect, test } from 'bun:test';
import { editCommand } from './initial-edit';
import { mapDraftEdit } from './map-draft-edit';

function edit(line: number, anchor: number, focus = anchor) {
	return {
		selection: {
			selectionStartLineNumber: line, selectionStartColumn: anchor,
			positionLineNumber: line, positionColumn: focus
		},
		command: editCommand('insertText', 'x')
	};
}

test('earlier line and inline edits shift the caret in the saved file', () => {
	expect(mapDraftEdit('one\nhello', '// preface\none\nsay hello', edit(2, 3))).toEqual(edit(3, 7));
});

test('typing repeatedly at one source position appends to earlier insertions', () => {
	expect(mapDraftEdit('hello', 'hexyllo', edit(1, 3))).toEqual(edit(1, 5));
	expect(mapDraftEdit('hello', 'helloxy', edit(1, 6))).toEqual(edit(1, 8));
});

test('a backwards selection excludes saved insertions at both edges', () => {
	expect(mapDraftEdit('say hello!', 'say (hello)!', edit(1, 10, 5))).toEqual(edit(1, 11, 6));
});

test('focus without replay if the draft removed the target or changed the selection', () => {
	const removed = mapDraftEdit('one\ntwo\nthree', 'one\nthree', edit(2, 2));
	expect(removed.command).toBeUndefined();
	expect(removed.selection).toEqual(edit(2, 1).selection);
	const overlap = mapDraftEdit('hello', 'hexyllo', edit(1, 2, 5));
	expect(overlap.command).toBeUndefined();
	expect(overlap.selection).toEqual(edit(1, 7).selection);
});

test('backspace cannot erase a previous insertion at the mapped caret', () => {
	const change = { ...edit(1, 3), command: editCommand('deleteContentBackward') };
	expect(mapDraftEdit('hello', 'hexyllo', change).command).toBeUndefined();
	expect(mapDraftEdit('hello', 'say hello', change).command).toEqual(change.command);
});
