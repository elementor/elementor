const getLoadedEditorAngie = () => {
	return window.elementorV2?.editorAngie?.openAngie;
};

export const hasLoadedEditorAngie = (): boolean => Boolean( getLoadedEditorAngie() );

export const openLoadedEditorAngie = ( prompt: string | undefined ): boolean => {
	const openAngie = getLoadedEditorAngie();

	if ( ! openAngie ) {
		return false;
	}

	Promise.resolve( openAngie( { prompt: prompt ?? '' } ) ).catch( ( error ) => {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie:', error );
	} );

	return true;
};
