export const createLogger = () => ( {
	info: () => {},
	warn: ( message, context ) => {
		// eslint-disable-next-line no-console
		console.warn( message, context ?? '' );
	},
	error: ( message, context ) => {
		// eslint-disable-next-line no-console
		console.error( message, context ?? '' );
	},
	debug: () => {},
} );
