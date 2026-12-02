const LEGACY_CUSTOM_CSS_SECTIONS = [ 'section_custom_css', 'section_custom_css_pro' ];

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

const activateLegacyCustomCssSection = () => {
	const editor = elementor.getPanelView()?.currentPageView;

	if ( ! editor?.getControlModel ) {
		return;
	}

	for ( const section of LEGACY_CUSTOM_CSS_SECTIONS ) {
		const control = editor.getControlModel( section );

		if ( ! control ) {
			continue;
		}

		const tab = control.get( 'tab' );

		editor.activateSection( section );
		editor.activateTab( tab );
		editor.render();

		return;
	}
};

export const openInteractionsFromStructure = ( model ) => {
	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'interactions' );

	model.trigger( 'request:edit', {
		scrollIntoView: true,
	} );
};

export const openCustomCssFromStructure = ( model, navigation ) => {
	if ( ! navigation ) {
		return;
	}

	if ( 'legacy' === navigation.source ) {
		model.trigger( 'request:edit', {
			scrollIntoView: true,
		} );

		setTimeout( activateLegacyCustomCssSection );

		return;
	}

	if ( ! navigation.styleId ) {
		return;
	}

	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'style' );
	setEditorElementState( elementId, 'active-style-id', navigation.styleId );

	model.trigger( 'request:edit', {
		scrollIntoView: true,
	} );
};