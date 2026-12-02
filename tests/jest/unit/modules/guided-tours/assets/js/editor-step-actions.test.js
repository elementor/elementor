import {
	captureEditorPanelState,
	restoreEditorPanelState,
	runStepAction,
} from 'elementor/modules/guided-tours/assets/js/editor-step-actions';

const ATOMIC_SWITCH = '[data-guided-tour="atomic-elements-switch"]';
const LEGACY_SWITCH = '[data-guided-tour="legacy-elements-switch"]';
const ELEMENTS_TAB = '[data-guided-tour="elements-tab"]';
const MY_WIDGETS_TAB = '[data-guided-tour="my-widgets-tab"]';

const later = ( callback ) => setTimeout( callback, 0 );
const wait = ( ms ) => new Promise( ( resolve ) => setTimeout( resolve, ms ) );
const ATOMIC_REDIRECT_DELAY_MS = 50;

const createEditor = ( {
	selection = 'atomic',
	route = 'panel/history/actions',
	args = {},
	mountsLegacyBeforeRedirect = false,
} = {} ) => {
	const state = { selection, route, args };
	const clicks = { atomicSwitch: 0, legacySwitch: 0, elementsTab: 0, myWidgetsTab: 0 };

	const createButton = ( guidedTour, attribute, value, onClick ) => {
		const button = document.createElement( 'button' );
		button.setAttribute( 'data-guided-tour', guidedTour );
		button.setAttribute( attribute, value ? 'true' : 'false' );
		button.addEventListener( 'click', onClick );

		return button;
	};

	const createSwitcher = ( value ) => {
		const switcher = document.createElement( 'div' );

		switcher.append(
			createButton( 'atomic-elements-switch', 'aria-pressed', 'atomic' === value, () => {
				clicks.atomicSwitch++;

				if ( 'atomic' !== value ) {
					state.selection = 'atomic';
					later( renderAtomicPanel );
				}
			} ),
			createButton( 'legacy-elements-switch', 'aria-pressed', 'non_atomic' === value, () => {
				clicks.legacySwitch++;

				if ( 'non_atomic' !== value ) {
					state.selection = 'non_atomic';
					later( renderLegacyPanel );
				}
			} ),
		);

		return switcher;
	};

	const selectTab = ( tab ) => {
		later( () => {
			document.querySelectorAll( '[role="tab"]' ).forEach( ( element ) => {
				element.setAttribute( 'aria-selected', element === tab ? 'true' : 'false' );
			} );
		} );
	};

	function renderAtomicPanel( activeTab = 'elements' ) {
		document.body.innerHTML = '';
		state.route = 'panel/v2';
		state.args = {};

		const panel = document.createElement( 'div' );
		const elementsTab = createButton( 'elements-tab', 'aria-selected', 'elements' === activeTab, () => {
			clicks.elementsTab++;
			selectTab( elementsTab );
		} );
		const myWidgetsTab = createButton( 'my-widgets-tab', 'aria-selected', 'my-widgets' === activeTab, () => {
			clicks.myWidgetsTab++;
			selectTab( myWidgetsTab );
		} );

		elementsTab.setAttribute( 'role', 'tab' );
		myWidgetsTab.setAttribute( 'role', 'tab' );
		panel.append( createSwitcher( 'atomic' ), elementsTab, myWidgetsTab );
		document.body.append( panel );
	}

	function renderLegacyPanel() {
		document.body.innerHTML = '';
		state.route = 'panel/elements/categories';
		state.args = {};

		const header = document.createElement( 'div' );
		header.id = 'elementor-panel-header';
		header.append( createSwitcher( 'non_atomic' ) );
		document.body.append( header );
	}

	const renderOtherPanel = () => {
		document.body.innerHTML = '<div id="elementor-panel-page-history"></div>';
	};

	window.$e = {
		route: jest.fn( ( nextRoute, nextArgs = {} ) => {
			state.route = nextRoute;
			state.args = nextArgs;

			if ( nextRoute.startsWith( 'panel/elements' ) && 'atomic' === state.selection && mountsLegacyBeforeRedirect ) {
				later( renderLegacyPanel );
				setTimeout( renderAtomicPanel, ATOMIC_REDIRECT_DELAY_MS );
			} else if ( nextRoute.startsWith( 'panel/elements' ) ) {
				later( 'atomic' === state.selection ? renderAtomicPanel : renderLegacyPanel );
			} else {
				renderOtherPanel();
			}
		} ),
		routes: {
			getCurrent: jest.fn( () => state.route ),
			getCurrentArgs: jest.fn( () => state.args ),
		},
	};

	window.elementorV2 = {
		editorElementsPanel: {
			getElementsPanelSelection: () => state.selection,
		},
	};

	return { clicks, state, renderAtomicPanel, renderLegacyPanel, renderOtherPanel };
};

const isOn = ( selector, attribute ) => 'true' === document.querySelector( selector )?.getAttribute( attribute );

describe( 'editor step actions', () => {
	let originalE;

	beforeEach( () => {
		originalE = window.$e;
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		jest.useRealTimers();
		window.$e = originalE;
		delete window.elementorV2;
		document.body.innerHTML = '';
	} );

	it( 'open-atomic-elements routes to elements when no panel is open', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderOtherPanel();

		// Act.
		await runStepAction( 'open-atomic-elements' );

		// Assert.
		expect( window.$e.route ).toHaveBeenCalledTimes( 1 );
		expect( window.$e.route ).toHaveBeenCalledWith( 'panel/elements/categories' );
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( true );
		expect( editor.clicks.atomicSwitch ).toBe( 0 );
	} );

	it( 'open-atomic-elements switches from legacy and selects the Elements tab', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'non_atomic' } );
		editor.renderOtherPanel();

		// Act.
		await runStepAction( 'open-atomic-elements' );

		// Assert.
		expect( window.$e.route ).toHaveBeenCalledWith( 'panel/elements/categories' );
		expect( editor.clicks.atomicSwitch ).toBe( 1 );
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( true );
		expect( isOn( MY_WIDGETS_TAB, 'aria-selected' ) ).toBe( false );
	} );

	it( 'open-atomic-elements selects the Elements tab when My Widgets is active', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderAtomicPanel( 'my-widgets' );

		// Act.
		await runStepAction( 'open-atomic-elements' );

		// Assert.
		expect( window.$e.route ).not.toHaveBeenCalled();
		expect( editor.clicks.atomicSwitch ).toBe( 0 );
		expect( editor.clicks.elementsTab ).toBe( 1 );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( true );
	} );

	it( 'open-my-widgets switches from legacy and then selects the tab', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'non_atomic' } );
		editor.renderLegacyPanel();

		// Act.
		await runStepAction( 'open-my-widgets' );

		// Assert.
		expect( window.$e.route ).not.toHaveBeenCalled();
		expect( editor.clicks.atomicSwitch ).toBe( 1 );
		expect( editor.clicks.myWidgetsTab ).toBe( 1 );
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( isOn( MY_WIDGETS_TAB, 'aria-selected' ) ).toBe( true );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( false );
	} );

	it( 'open-my-widgets ends on My Widgets when it was already selected', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderAtomicPanel( 'my-widgets' );

		// Act.
		await runStepAction( 'open-my-widgets' );
		await wait( 20 );

		// Assert.
		expect( editor.clicks.elementsTab ).toBe( 0 );
		expect( editor.clicks.myWidgetsTab ).toBe( 0 );
		expect( isOn( MY_WIDGETS_TAB, 'aria-selected' ) ).toBe( true );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( false );
	} );

	it( 'open-legacy-elements clicks the legacy switch only when atomic is open', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderAtomicPanel();

		// Act.
		await runStepAction( 'open-legacy-elements' );

		// Assert.
		expect( editor.clicks.legacySwitch ).toBe( 1 );
		expect( isOn( LEGACY_SWITCH, 'aria-pressed' ) ).toBe( true );

		// Act.
		await runStepAction( 'open-legacy-elements' );

		// Assert.
		expect( editor.clicks.legacySwitch ).toBe( 1 );
		expect( window.$e.route ).not.toHaveBeenCalled();
	} );

	it( 'open-legacy-elements routes to elements when no panel is open', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'non_atomic' } );
		editor.renderOtherPanel();

		// Act.
		await runStepAction( 'open-legacy-elements' );

		// Assert.
		expect( window.$e.route ).toHaveBeenCalledWith( 'panel/elements/categories' );
		expect( editor.clicks.legacySwitch ).toBe( 0 );
		expect( isOn( LEGACY_SWITCH, 'aria-pressed' ) ).toBe( true );
	} );

	it( 'open-legacy-elements waits for the persisted atomic panel before switching to legacy', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic', mountsLegacyBeforeRedirect: true } );
		editor.renderOtherPanel();

		// Act.
		await runStepAction( 'open-legacy-elements' );
		await wait( ATOMIC_REDIRECT_DELAY_MS * 2 );

		// Assert.
		expect( window.$e.route ).toHaveBeenCalledWith( 'panel/elements/categories' );
		expect( editor.clicks.legacySwitch ).toBe( 1 );
		expect( editor.state.selection ).toBe( 'non_atomic' );
		expect( isOn( LEGACY_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( false );
	} );

	it( 'unknown action resolves without touching the DOM', async () => {
		// Arrange.
		createEditor();
		const querySelector = jest.spyOn( document, 'querySelector' );
		const querySelectorAll = jest.spyOn( document, 'querySelectorAll' );

		// Act.
		await runStepAction( 'open-something-else' );
		await runStepAction( undefined );
		await runStepAction( '' );
		await runStepAction( { action: 'open-my-widgets' } );

		// Assert.
		expect( querySelector ).not.toHaveBeenCalled();
		expect( querySelectorAll ).not.toHaveBeenCalled();
		expect( window.$e.route ).not.toHaveBeenCalled();

		querySelector.mockRestore();
		querySelectorAll.mockRestore();
	} );

	it( 'resolves instead of rejecting when $e.route throws', async () => {
		// Arrange.
		createEditor();
		window.$e.route.mockImplementation( () => {
			throw new Error( 'route failed' );
		} );
		jest.useFakeTimers();

		// Act.
		const result = runStepAction( 'open-atomic-elements' );
		await jest.advanceTimersByTimeAsync( 3000 );

		// Assert.
		await expect( result ).resolves.toBeUndefined();
	} );

	it( 'keeps waiting for the panel while the readiness check throws', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderOtherPanel();
		const route = window.$e.route.getMockImplementation();
		const originalQuerySelectorAll = document.querySelectorAll.bind( document );
		let throwsLeft = 0;
		jest.spyOn( document, 'querySelectorAll' ).mockImplementation( ( selector ) => {
			if ( throwsLeft > 0 ) {
				throwsLeft--;
				throw new Error( 'not ready' );
			}

			return originalQuerySelectorAll( selector );
		} );
		window.$e.route.mockImplementation( ( ...args ) => {
			throwsLeft = 2;
			route( ...args );
		} );

		// Act.
		await runStepAction( 'open-atomic-elements' );

		// Assert.
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( isOn( ELEMENTS_TAB, 'aria-selected' ) ).toBe( true );
	} );

	it( 'resolves after the timeout when the panel never opens', async () => {
		// Arrange.
		createEditor();
		window.$e.route.mockImplementation( () => {} );
		jest.useFakeTimers();
		const onResolve = jest.fn();

		// Act.
		runStepAction( 'open-legacy-elements' ).then( onResolve );
		await jest.advanceTimersByTimeAsync( 2900 );

		// Assert.
		expect( onResolve ).not.toHaveBeenCalled();

		// Act.
		await jest.advanceTimersByTimeAsync( 200 );

		// Assert.
		expect( onResolve ).toHaveBeenCalled();
	} );

	it( 'captures selection, route and args', () => {
		// Arrange.
		const args = { model: 'history' };
		createEditor( { selection: 'non_atomic', route: 'panel/history/actions', args } );

		// Act.
		const snapshot = captureEditorPanelState();

		// Assert.
		expect( snapshot ).toEqual( { selection: 'non_atomic', route: 'panel/history/actions', args } );
	} );

	it( 'captures a null selection and route when the editor APIs are missing', () => {
		// Arrange.
		window.$e = undefined;

		// Act.
		const snapshot = captureEditorPanelState();

		// Assert.
		expect( snapshot ).toEqual( { selection: null, route: null, args: {} } );
	} );

	it( 'restore returns to the captured route with args when it was not an elements route', async () => {
		// Arrange.
		const args = { model: 'history' };
		const editor = createEditor( { selection: 'non_atomic', route: 'panel/history/actions', args } );
		const snapshot = captureEditorPanelState();
		editor.state.selection = 'atomic';
		editor.renderAtomicPanel( 'my-widgets' );

		// Act.
		await restoreEditorPanelState( snapshot );

		// Assert.
		expect( editor.clicks.legacySwitch ).toBe( 1 );
		expect( editor.state.selection ).toBe( 'non_atomic' );
		expect( window.$e.route ).toHaveBeenCalledTimes( 1 );
		expect( window.$e.route ).toHaveBeenLastCalledWith( 'panel/history/actions', args );
	} );

	it( 'restore does not call $e.route when the captured route was panel/v2', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'atomic' } );
		editor.renderAtomicPanel();
		const snapshot = captureEditorPanelState();
		editor.state.selection = 'non_atomic';
		editor.renderLegacyPanel();

		// Act.
		await restoreEditorPanelState( snapshot );

		// Assert.
		expect( snapshot.route ).toBe( 'panel/v2' );
		expect( editor.clicks.atomicSwitch ).toBe( 1 );
		expect( isOn( ATOMIC_SWITCH, 'aria-pressed' ) ).toBe( true );
		expect( window.$e.route ).not.toHaveBeenCalled();
	} );

	it( 'restore does not call $e.route when the captured route was an elements route', async () => {
		// Arrange.
		const editor = createEditor( { selection: 'non_atomic' } );
		editor.renderLegacyPanel();
		const snapshot = captureEditorPanelState();
		editor.state.selection = 'atomic';
		editor.renderAtomicPanel();

		// Act.
		await restoreEditorPanelState( snapshot );

		// Assert.
		expect( snapshot.route ).toBe( 'panel/elements/categories' );
		expect( editor.clicks.legacySwitch ).toBe( 1 );
		expect( window.$e.route ).not.toHaveBeenCalled();
	} );

	it( 'restore resolves for a missing snapshot', async () => {
		// Arrange.
		createEditor();

		// Act & Assert.
		await expect( restoreEditorPanelState( undefined ) ).resolves.toBeUndefined();
		expect( window.$e.route ).not.toHaveBeenCalled();
	} );
} );
