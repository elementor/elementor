export type AngieSessionRefusal =
	| 'out-of-credits'
	| 'subscription-required'
	| 'not-connected'
	| 'reconnect'
	| 'unavailable';

const REFUSAL_EVENT = 'elementor/angie/session-refusal-changed';
const REFUSAL_KEY = '__elementorAngieSessionRefusal';

type RefusalHost = Window & { [ REFUSAL_KEY ]?: AngieSessionRefusal | null };

const setRefusal = ( refusal: AngieSessionRefusal | null ) => {
	( window as RefusalHost )[ REFUSAL_KEY ] = refusal;
	window.dispatchEvent( new Event( REFUSAL_EVENT ) );
};

export const setAngieSessionRefusal = ( refusal: AngieSessionRefusal ): void => setRefusal( refusal );

export const clearAngieSessionRefusal = (): void => {
	if ( getAngieSessionRefusal() ) {
		setRefusal( null );
	}
};

export const getAngieSessionRefusal = (): AngieSessionRefusal | null =>
	( window as RefusalHost )[ REFUSAL_KEY ] ?? null;

export const onAngieSessionRefusalChange = ( listener: () => void ): ( () => void ) => {
	window.addEventListener( REFUSAL_EVENT, listener );

	return () => window.removeEventListener( REFUSAL_EVENT, listener );
};
