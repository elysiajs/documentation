import { expect, test } from 'bun:test';
import { bufferEdit, editCommand } from './initial-edit';

test('only the temporary editor captures pending keystrokes, in order, until navigation', () => {
	const previous = globalThis.document;
	const input = Object.assign(new EventTarget(), {
		setAttribute() {}, focus() {}, remove() {}
	});
	const document = Object.assign(new EventTarget(), {
		createElement: () => input, body: { append() {} }
	});
	Object.assign(globalThis, { document });
	try {
		const pending = bufferEdit({
			selection: { selectionStartLineNumber: 1, selectionStartColumn: 1, positionLineNumber: 1, positionColumn: 1 },
			command: editCommand('insertText', 'a')
		});
		const send = (target: EventTarget, inputType: string, data = '') =>
			target.dispatchEvent(Object.assign(new Event('beforeinput', { cancelable: true }), { inputType, data }));
		expect(send(document, 'insertText', 'unrelated')).toBe(true);
		expect(send(input, 'insertText', ' ')).toBe(false);
		send(input, 'insertLineBreak');
		send(input, 'deleteContentBackward');
		send(input, 'deleteContentForward');
		send(input, 'insertFromPaste', '(');
		document.dispatchEvent(new Event('astro:before-swap'));
		expect(send(input, 'insertText', 'late')).toBe(true);
		expect(pending.commands).toEqual([
			{ id: 'type', text: ' ' }, { id: 'type', text: '\n' },
			{ id: 'deleteLeft' }, { id: 'deleteRight' }, { id: 'paste', text: '(' }
		]);
	} finally {
		Object.assign(globalThis, { document: previous });
	}
});

test('typing uses Monaco pairing and indentation while pasted or dropped text stays literal', () => {
	expect(editCommand('insertText', '(')).toEqual({ id: 'type', text: '(' });
	for (const type of ['insertParagraph', 'insertLineBreak'])
		expect(editCommand(type)).toEqual({ id: 'type', text: '\n' });
	for (const type of ['insertFromPaste', 'insertFromDrop'])
		expect(editCommand(type, '(')).toEqual({ id: 'paste', text: '(' });
});

test('deleting preserves the direction and unit of the first keystroke', () => {
	expect(editCommand('deleteContentBackward')?.id).toBe('deleteLeft');
	expect(editCommand('deleteContentForward')?.id).toBe('deleteRight');
	expect(editCommand('deleteWordBackward')?.id).toBe('deleteWordLeft');
	expect(editCommand('deleteWordForward')?.id).toBe('deleteWordRight');
	expect(editCommand('deleteByCut')?.id).toBe('cut');
});

test('empty pastes, uncommitted IME text and unsupported edits must not overwrite the selection', () => {
	expect(editCommand('insertFromPaste', '')).toBeUndefined();
	expect(editCommand('insertCompositionText', 'n')).toBeUndefined();
	expect(editCommand('insertFromComposition', 'ん')).toEqual({ id: 'paste', text: 'ん' });
	expect(editCommand('historyUndo')).toBeUndefined();
});
