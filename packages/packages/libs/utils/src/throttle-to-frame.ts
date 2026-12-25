// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function throttleToFrame< TArgs extends any[] >( fn: ( ...args: TArgs ) => void ) {
	let frame: number | null = null;
	let lastArgs: TArgs;

	const cancel = () => {
		if ( frame === null ) {
			return;
		}

		cancelAnimationFrame( frame );
		frame = null;
	};

	const flush = ( ...args: TArgs ) => {
		cancel();

		fn( ...args );
	};

	const run = ( ...args: TArgs ) => {
		lastArgs = args;

		if ( frame !== null ) {
			return;
		}

		frame = requestAnimationFrame( () => {
			frame = null;

			fn( ...lastArgs );
		} );
	};

	const pending = () => frame !== null;

	run.flush = flush;
	run.cancel = cancel;
	run.pending = pending;

	return run;
}
