import { useEffect, useState } from 'react';
import { Button } from '../ui/button';

export function ResetButton({ onReset }: { onReset(): void }) {
	const [confirmReset, setConfirmReset] = useState(false);

	useEffect(() => {
		if (!confirmReset) return;
		const timer = setTimeout(() => setConfirmReset(false), 3000);
		return () => clearTimeout(timer);
	}, [confirmReset]);

	return (
		<Button
			variant="ghost"
			size="sm"
			className={confirmReset ? 'bg-danger-soft text-danger-deep hover:bg-danger-soft' : undefined}
			onClick={() => {
				setConfirmReset(!confirmReset);
				if (confirmReset) onReset();
			}}
		>
			{confirmReset ? 'Confirm reset' : 'Reset'}
		</Button>
	);
}
