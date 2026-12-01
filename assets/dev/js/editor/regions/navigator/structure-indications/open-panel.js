const setEditorElementState = ( elementId, key, value ) => {
	const storageKey = `elementor/editor-state/${ elementId }/${ key }`;

	sessionStorage.setItem( storageKey, JSON.stringify( { item: value } ) );

	window.dispatchEvent(
		new StorageEvent( 'storage', {
			key: storageKey,
			storageArea: sessionStorage,
		} )
	);
};

export const openInteractionsFromStructure = ( model ) => {
	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'interactions' );

	model.trigger( 'request:edit', {
		scrollIntoView: true,
	} );
};

export const openCustomCssFromStructure = ( model, navigation ) => {
	if ( ! navigation?.styleId ) {
		return;
	}

	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'style' );
	setEditorElementState( elementId, 'active-style-id', navigation.styleId );

	model.trigger( 'request:edit', {
		scrollIntoView: true,
	} );
};