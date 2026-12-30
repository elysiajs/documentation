import type { TraceStep } from './model'

export function stageBranches(trace: readonly TraceStep[], cursor: number) {
	const branches: {
		stage: TraceStep
		events: TraceStep[]
		played: boolean
		connected: boolean
	}[] = []
	for (const step of trace) {
		if (step.kind === 'stage') {
			const reached = step.index <= cursor && step.skippedBy === null
			branches.push({
				stage: step,
				events: [],
				played: reached && !step.inactive,
				// The request passes an inactive error branch without visiting it.
				connected: reached && branches.at(-1)?.stage.skippedBy === null
			})
		} else {
			branches.at(-1)!.events.push(step)
		}
	}
	return branches
}
