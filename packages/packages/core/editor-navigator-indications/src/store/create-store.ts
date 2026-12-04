type Listener = () => void;

export function createStore< T >( initial: T ) {
	let state = initial;
	const listeners = new Set< Listener >();

	return {
		get: () => state,
		set: ( next: T ) => {
			state = next;
			listeners.forEach( ( listener ) => listener() );
		},
		subscribe: ( listener: Listener ) => {
			listeners.add( listener );

			return () => {
				listeners.delete( listener );
			};
		},
	};
}
