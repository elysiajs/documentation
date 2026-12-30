import { createGlassScene, type GlassScene } from '@moerat/liquid-glass'

// Navigation and search can share a capture, but Astro replaces the root on each page.
const scenes = new WeakMap<HTMLElement, { scene: GlassScene; owners: number }>()

export function activePageGlass(element: HTMLElement | null) {
	const root = element?.closest<HTMLElement>('.main-frame')
	const scene = root && scenes.get(root)?.scene
	return scene && !scene.error ? scene : undefined
}

export function acquirePageGlass(root: HTMLElement) {
	const appearance = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
	const entry = scenes.get(root)
	if (entry) {
		entry.owners++
		if (entry.scene.appearance !== appearance) entry.scene.configure({ appearance })
		return entry.scene
	}
	const scene = createGlassScene({ root, material: 'regular', appearance, adaptive: false })
	scenes.set(root, { scene, owners: 1 })
	return scene
}

export function releasePageGlass(scene: GlassScene) {
	const entry = scenes.get(scene.root)
	if (!entry || entry.scene !== scene) return
	entry.owners--
	if (entry.owners > 0) return
	scenes.delete(scene.root)
	scene.destroy()
}
