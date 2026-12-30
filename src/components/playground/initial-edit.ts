import type { ISelection } from 'monaco-editor';

export type InitialEdit = { selection: ISelection; command?: ReturnType<typeof editCommand> };
export type EditCommand = NonNullable<InitialEdit['command']>;

export function bufferEdit(edit: InitialEdit) {
	const input = document.createElement('textarea');
	input.className = 'sr-only';
	input.tabIndex = -1;
	input.setAttribute('aria-label', 'Code editor loading');
	input.spellcheck = false;
	input.autocapitalize = 'off';
	const commands: EditCommand[] = [];
	const capture = (event: InputEvent) => {
		if (event.isComposing) return;
		event.preventDefault();
		const command = editCommand(event.inputType, event.data);
		if (command) commands.push(command);
	};
	const dispose = () => {
		document.removeEventListener('astro:before-swap', dispose);
		input.removeEventListener('beforeinput', capture);
		input.remove();
	};
	document.addEventListener('astro:before-swap', dispose);
	input.addEventListener('beforeinput', capture);
	document.body.append(input);
	input.focus({ preventScroll: true });
	return { ...edit, commands, input, dispose };
}

export type BufferedEdit = ReturnType<typeof bufferEdit>;

export function editCommand(inputType: string, text?: string | null) {
	switch (inputType) {
		case 'insertText':
			return text ? { id: 'type', text } : undefined;
		case 'insertLineBreak':
		case 'insertParagraph':
			return { id: 'type', text: '\n' };
		case 'insertFromPaste':
		case 'insertFromDrop':
		case 'insertReplacementText':
		case 'insertFromComposition':
			return text ? { id: 'paste', text } : undefined;
		case 'deleteContentBackward': return { id: 'deleteLeft' };
		case 'deleteContentForward': return { id: 'deleteRight' };
		case 'deleteWordBackward': return { id: 'deleteWordLeft' };
		case 'deleteWordForward': return { id: 'deleteWordRight' };
		case 'deleteByCut': return { id: 'cut' };
	}
}
