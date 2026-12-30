const MS_IN_SECOND = 1000;

/**
 * A clock for widgets that move by themselves. It keeps the time already waited while paused, and runs only when no
 * reason to pause is left, so hovering, focusing or scrolling away holds it wherever it is.
 *
 * @param {Object}      options
 * @param {string[]}    options.pauseReasons Reasons that already hold when it's created.
 * @param {AbortSignal} options.signal       Stops the clock.
 * @return {{wait: Function, pause: Function, resume: Function, isPaused: Function, stop: Function}} The clock's controls.
 */
export const createClock = ( { pauseReasons = [], signal } = {} ) => {
	const reasons = new Set( pauseReasons );

	let pending = null;

	const halt = () => {
		if ( ! pending || null === pending.startedAt ) {
			return;
		}

		clearTimeout( pending.timer );
		pending.remainingMs = Math.max( 0, pending.remainingMs - ( performance.now() - pending.startedAt ) );
		pending.startedAt = null;
	};

	const settle = ( isDone ) => {
		const current = pending;

		halt();
		pending = null;
		current?.resolve( isDone );
	};

	const run = () => {
		if ( ! pending || null !== pending.startedAt || reasons.size ) {
			return;
		}

		pending.startedAt = performance.now();
		pending.timer = setTimeout( () => settle( true ), pending.remainingMs );
	};

	const stop = () => settle( false );

	signal?.addEventListener( 'abort', stop );

	return {
		/**
		 * Waits for the clock to run this long. Starting a new wait ends the one before it.
		 *
		 * @param {number} seconds
		 * @return {Promise<boolean>} True once the time ran, false if the clock stopped first.
		 */
		wait: ( seconds ) => {
			stop();

			if ( signal?.aborted ) {
				return Promise.resolve( false );
			}

			return new Promise( ( resolve ) => {
				pending = { remainingMs: Math.max( 0, seconds * MS_IN_SECOND ), startedAt: null, timer: null, resolve };
				run();
			} );
		},
		pause: ( reason ) => {
			reasons.add( reason );
			halt();
		},
		resume: ( reason ) => {
			if ( reasons.delete( reason ) ) {
				run();
			}
		},
		isPaused: ( reason ) => ( reason ? reasons.has( reason ) : reasons.size > 0 ),
		stop,
	};
};
