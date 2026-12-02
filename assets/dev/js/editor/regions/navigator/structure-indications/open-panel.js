const EDITOR_STATE_PREFIX = 'elementor/editor-state';
const CUSTOM_CSS_SECTION_TITLE = __( 'Custom CSS', 'elementor' );
const PANEL_FOCUS_TIMEOUT_MS = 3000;
const PANEL_FOCUS_POLL_MS = 50;

const setEditorElementState = ( elementId, key, value ) => {
	const storageKey = `${ EDITOR_STATE_PREFIX }/${ elementId }/${ key }`;

	try {
		sessionStorage.setItem( storageKey, JSON.stringify( { item: value } ) );
	} catch {
		return;
	}

	window.dispatchEvent(
		new StorageEvent( 'storage', {
			key: storageKey,
			storageArea: sessionStorage,
		} ),
	);
};

const isCurrentEditorElement = ( elementId ) => {
	const selected = window.elementorV2?.editorElements?.getSelectedElements?.() ?? [];

	return 1 === selected.length && selected[ 0 ].id === elementId;
};

const ensureElementEditorPanel = ( model ) => {
	const panel = elementor.getPanelView();
	const isSameEditorOpen =
		$e.routes.isPartOf( 'panel/editor' ) &&
		panel.getCurrentPageView()?.model === model;

	if ( isSameEditorOpen ) {
		return;
	}

	model.trigger( 'request:edit', {
		scrollIntoView: true,
	} );
};

const focusEditorTab = ( tabName ) => {
	const tab = document.querySelector( `[role="tab"][id^="tab-"][id$="-${ tabName }"]` );

	if ( ! tab || tab.disabled ) {
		return false;
	}

	if ( 'true' !== tab.getAttribute( 'aria-selected' ) ) {
		tab.click();
	}

	return true;
};

const isStyleTabVisible = () => {
	const styleTab = document.querySelector( '[role="tab"][id$="-style"]' );

	if ( ! styleTab || 'true' !== styleTab.getAttribute( 'aria-selected' ) ) {
		return false;
	}

	const tabPanels = Array.from( document.querySelectorAll( '[role="tabpanel"]' ) );

	return tabPanels.some( ( panel ) => {
		if ( panel.hasAttribute( 'hidden' ) ) {
			return false;
		}

		return panel.offsetParent !== null;
	} );
};

const ensureStyleSelectorReady = ( navigation ) => {
	const selectorRoot = document.getElementById( 'elementor-css-class-selector' );

	if ( ! selectorRoot ) {
		return false;
	}

	const activeChip = selectorRoot.querySelector( '.MuiChip-root[aria-pressed="true"]' );

	if ( activeChip ) {
		return true;
	}

	if ( 'local' === navigation.source ) {
		const localChip = selectorRoot.querySelector( '.MuiChip-root' );

		localChip?.click();

		return Boolean( localChip );
	}

	return true;
};

const focusCustomCssSection = () => {
	const sectionLabels = document.querySelectorAll( '[aria-label$="Custom CSS section"]' );
	const sectionLabel = Array.from( sectionLabels ).find( ( node ) =>
		node.getAttribute( 'aria-label' )?.includes( CUSTOM_CSS_SECTION_TITLE ),
	);

	if ( ! sectionLabel ) {
		return false;
	}

	const contentId = sectionLabel.getAttribute( 'aria-controls' );
	const content = contentId ? document.getElementById( contentId ) : null;

	if ( ! content || ! content.offsetParent ) {
		sectionLabel.click();
	}

	sectionLabel.scrollIntoView( { block: 'start' } );

	return true;
};

const runWhen = ( predicate, action, timeoutMs = PANEL_FOCUS_TIMEOUT_MS ) => {
	const deadline = Date.now() + timeoutMs;
	const pollId = window.setInterval( () => {
		if ( predicate() ) {
			window.clearInterval( pollId );
			action();
			return;
		}

		if ( Date.now() >= deadline ) {
			window.clearInterval( pollId );
		}
	}, PANEL_FOCUS_POLL_MS );

	window.setTimeout( () => window.clearInterval( pollId ), timeoutMs );
};

const scheduleWhenElementIsCurrent = ( elementId, action ) => {
	runWhen( () => isCurrentEditorElement( elementId ), action );
};

export const openInteractionsFromStructure = ( model ) => {
	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'interactions' );
	ensureElementEditorPanel( model );
	scheduleWhenElementIsCurrent( elementId, () => {
		runWhen( () => focusEditorTab( 'interactions' ), () => focusEditorTab( 'interactions' ) );
	} );
};

export const openCustomCssFromStructure = ( model, navigation ) => {
	if ( ! navigation?.styleId ) {
		return;
	}

	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'style' );
	setEditorElementState( elementId, 'active-style-id', navigation.styleId );
	setEditorElementState( elementId, CUSTOM_CSS_SECTION_TITLE, true );

	ensureElementEditorPanel( model );

	scheduleWhenElementIsCurrent( elementId, () => {
		focusEditorTab( 'style' );

		runWhen(
			() => isStyleTabVisible(),
			() => {
				ensureStyleSelectorReady( navigation );
				runWhen( () => focusCustomCssSection(), () => focusCustomCssSection() );
			},
		);
	} );
};
