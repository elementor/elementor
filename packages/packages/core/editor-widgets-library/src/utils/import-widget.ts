const SIMULATED_IMPORT_MS = 1500;

// Placeholder until the import route exists in Pro: nothing is saved to the site.
export const importWidget: ( id: string ) => Promise< void > = () =>
	new Promise( ( resolve ) => setTimeout( resolve, SIMULATED_IMPORT_MS ) );
