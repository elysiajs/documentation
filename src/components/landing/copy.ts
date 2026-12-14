for (const group of document.querySelectorAll<HTMLElement>(
	'[data-landing-copy-error]'
)) {
	const code = group.querySelector('code')!
	const button = group.querySelector('button')!
	const status = group.querySelector('[role="status"]')!
	let resetTimer: ReturnType<typeof setTimeout> | undefined

	function reset() {
		delete button.dataset.copied
		status.textContent = ''
	}

	button.hidden = false
	button.addEventListener('click', async () => {
		if (button.disabled) return
		clearTimeout(resetTimer)
		reset()
		button.disabled = true

		try {
			await navigator.clipboard.writeText(code.textContent!)
			button.dataset.copied = 'true'
			status.textContent = 'Copied!'
		} catch {
			status.textContent = group.dataset.landingCopyError!
		} finally {
			button.disabled = false
			resetTimer = setTimeout(reset, 4000)
		}
	})
}
