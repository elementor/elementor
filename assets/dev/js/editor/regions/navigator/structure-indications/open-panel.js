const EDITOR_STATE_PREFIX = 'elementor/editor-state';
const CUSTOM_CSS_SECTION_TITLE = __( 'Custom CSS', 'elementor' );
const PANEL_FOCUS_TIMEOUT_MS = 1500;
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
		} )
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

const focusCustomCssSection = () => {
	const deadline = Date.now() + PANEL_FOCUS_TIMEOUT_MS;

	const tryFocus = () => {
		const sectionLabels = document.querySelectorAll( '[aria-label$="Custom CSS section"]' );

		const sectionLabel = Array.from( sectionLabels ).find( ( node ) =>
			node.getAttribute( 'aria-label' )?.includes( CUSTOM_CSS_SECTION_TITLE )
		);

		if ( ! sectionLabel ) {
			return Date.now() < deadline;
		}

		const contentId = sectionLabel.getAttribute( 'aria-controls' );
		const content = contentId ? document.getElementById( contentId ) : null;

		if ( content && 'hidden' === getComputedStyle( content ).visibility ) {
			sectionLabel.click();
		}

		sectionLabel.scrollIntoView( { block: 'start' } );

		return false;
	};

	const pollId = window.setInterval( () => {
		if ( ! tryFocus() ) {
			window.clearInterval( pollId );
		}
	}, PANEL_FOCUS_POLL_MS );

	window.setTimeout( () => window.clearInterval( pollId ), PANEL_FOCUS_TIMEOUT_MS );
};

const focusInteractionsTab = () => {
	const deadline = Date.now() + PANEL_FOCUS_TIMEOUT_MS;

	const tryFocus = () => {
		const tab = document.querySelector( '[role="tab"][id^="tab-"][id$="-interactions"]' );

		if ( ! tab || tab.disabled ) {
			return Date.now() < deadline;
		}

		if ( 'true' !== tab.getAttribute( 'aria-selected' ) ) {
			tab.click();
		}

		return false;
	};

	const pollId = window.setInterval( () => {
		if ( ! tryFocus() ) {
			window.clearInterval( pollId );
		}
	}, PANEL_FOCUS_POLL_MS );

	window.setTimeout( () => window.clearInterval( pollId ), PANEL_FOCUS_TIMEOUT_MS );
};

const scheduleWhenElementIsCurrent = ( elementId, focus ) => {
	const deadline = Date.now() + PANEL_FOCUS_TIMEOUT_MS;
	const pollId = window.setInterval( () => {
		if ( ! isCurrentEditorElement( elementId ) ) {
			if ( Date.now() >= deadline ) {
				window.clearInterval( pollId );
			}

			return;
		}

		focus();
		window.clearInterval( pollId );
	}, PANEL_FOCUS_POLL_MS );

	window.setTimeout( () => window.clearInterval( pollId ), PANEL_FOCUS_TIMEOUT_MS );
};

export const openInteractionsFromStructure = ( model ) => {
	const elementId = model.get( 'id' );

	setEditorElementState( elementId, 'tab', 'interactions' );
	ensureElementEditorPanel( model );
	scheduleWhenElementIsCurrent( elementId, focusInteractionsTab );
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
	scheduleWhenElementIsCurrent( elementId, focusCustomCssSection );
};