import { GuidedTours } from 'elementor/modules/guided-tours/assets/js/guided-tours';
import { clickStepTarget, isDestructiveControl, isEditorChromeElement } from 'elementor/modules/guided-tours/assets/js/editor-step-actions';

const CONFIG = {
	adminUrl: 'https://example.test/wp-admin/',
	ajax: { action: 'update', restartAction: 'restart', nonce: 'nonce', url: '/wp-admin/admin-ajax.php' },
	context: 'editor',
	i18n: { next: 'Next', progress: '%1$s of %2$s' },
	menuTours: [],
	progress: [],
	resumeStepId: '',
	screenId: 'elementor-editor',
	shouldInvite: '',
	tour: [],
};

const flush = () => new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

describe( 'generated tours', () => {
	let drivers;
	let driverConfig;
	let driverFactory;
	let request;

	const createTour = ( overrides = {} ) => ( {
		id: 'generated-1',
		intro: 'Welcome.',
		title: 'Loop',
		steps: [
			{ id: 's0', title: 'Insert', description: 'Adds a loop.', clickBeforeNext: true, resolveTarget: () => document.getElementById( 'loop' ) },
			{ id: 's1', title: 'Source', description: 'Pick.', resolveTarget: () => document.getElementById( 'source' ) },
		],
		...overrides,
	} );

	beforeEach( () => {
		drivers = [];
		driverFactory = jest.fn( ( config ) => {
			const instance = {
				config,
				destroy: jest.fn(),
				drive: jest.fn(),
				getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
				getState: jest.fn(),
				highlight: jest.fn(),
				isActive: jest.fn( () => true ),
				moveNext: jest.fn(),
				movePrevious: jest.fn(),
				moveTo: jest.fn(),
			};
			driverConfig = config;
			drivers.push( instance );

			return instance;
		} );
		request = jest.fn().mockResolvedValue( {} );
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside><main id="elementor-preview"><button id="canvas">Canvas</button></main>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => setTimeout( callback, 0 ) );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	const start = ( tour = createTour() ) => {
		const guidedTours = new GuidedTours( CONFIG, driverFactory, request );
		guidedTours.init();
		const started = guidedTours.startGeneratedTour( tour );

		return { guidedTours, started };
	};

	it( 'drives an intro and every step, resolving targets lazily', async () => {
		// Act.
		const { started } = start();
		await flush();

		// Assert.
		expect( started ).toBe( true );
		expect( drivers[ 0 ].drive ).toHaveBeenCalledWith( 0 );
		expect( driverConfig.steps.map( ( step ) => step.data.id ) ).toEqual( [ 'generated-1-intro', 's0', 's1' ] );
		expect( driverConfig.steps[ 0 ].element ).toBeUndefined();
		expect( driverConfig.steps[ 0 ].popover ).toMatchObject( { title: 'Loop', description: 'Welcome.' } );
		expect( driverConfig.steps[ 1 ].element() ).toBe( document.getElementById( 'loop' ) );
		expect( driverConfig.steps[ 2 ].element() ).toBeNull();
	} );

	it( 'keeps steps whose target is not on screen yet', () => {
		// Act.
		start( createTour( { intro: undefined } ) );

		// Assert.
		expect( driverConfig.steps ).toHaveLength( 2 );
	} );

	it( 'never posts progress for a generated tour', async () => {
		// Arrange.
		const { guidedTours } = start();
		await flush();

		// Act.
		driverConfig.onHighlighted( null, driverConfig.steps[ 1 ] );
		driverConfig.onDestroyed( null, driverConfig.steps[ 1 ], { reason: 'close' } );
		await guidedTours.progressRequest;

		// Assert.
		expect( request ).not.toHaveBeenCalled();
	} );

	it( 'clicks the current target on next, waits for the next target, then moves', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		const loop = document.getElementById( 'loop' );
		loop.addEventListener( 'click', () => {
			setTimeout( () => document.getElementById( 'elementor-panel' ).insertAdjacentHTML( 'beforeend', '<label id="source">Source</label>' ), 0 );
		} );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		expect( drivers[ 0 ].moveNext ).not.toHaveBeenCalled();
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( document.getElementById( 'source' ) ).not.toBeNull();
		expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'opens the collapsed section a step target hides in before moving to it', async () => {
		// Arrange: "Direction" sits in a section body that is hidden until its header is clicked.
		document.getElementById( 'elementor-panel' ).insertAdjacentHTML( 'beforeend',
			'<div id="layout-header" role="button" aria-controls="layout-body">Layout</div>' +
			'<div id="layout-body" hidden><label id="direction">Direction</label></div>' );
		const header = document.getElementById( 'layout-header' );
		header.addEventListener( 'click', () => document.getElementById( 'layout-body' ).removeAttribute( 'hidden' ) );
		const revealTarget = jest.fn( async ( target ) => {
			if ( 'Direction' !== target ) {
				return false;
			}

			header.click();

			return true;
		} );
		window.elementorV2 = { editorGuidedTours: { revealTarget } };
		const isShown = () => ! document.getElementById( 'layout-body' ).hidden;
		const { guidedTours } = start( createTour( {
			intro: undefined,
			steps: [
				{ id: 's0', title: 'Insert', description: 'Adds a loop.', resolveTarget: () => document.getElementById( 'loop' ) },
				{ id: 's1', target: 'Direction', opener: 'panel:Layout section#0', title: 'Direction', description: 'Row or column.', resolveTarget: () => ( isShown() ? document.getElementById( 'direction' ) : null ) },
			],
		} ) );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( revealTarget ).toHaveBeenCalledWith( 'Direction', 'panel:Layout section#0' );
		expect( isShown() ).toBe( true );
		expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 1 );
		expect( driverConfig.steps[ 1 ].element() ).toBe( document.getElementById( 'direction' ) );
		delete window.elementorV2;
	} );

	it( 'shows a step whose target is missing at the canvas corner with a note instead of skipping it', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( {
			intro: undefined,
			steps: [
				{ id: 's0', title: 'A', description: 'a', resolveTarget: () => document.getElementById( 'loop' ) },
				{ id: 's1', target: 'panel:Items per page#0', title: 'B', description: 'b', clickBeforeNext: true, resolveTarget: () => null },
				{ id: 's2', title: 'C', description: 'c', resolveTarget: () => document.getElementById( 'loop' ) },
			],
		} ) );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert: the missing step became a centered one and is moved to, not jumped over.
		expect( drivers[ 0 ].moveNext ).toHaveBeenCalled();
		expect( drivers[ 0 ].moveTo ).not.toHaveBeenCalled();
		expect( driverConfig.steps[ 1 ].element ).toBeUndefined();
		expect( driverConfig.steps[ 1 ].popover.description ).toBe( 'b<br><em>Could not find "Items per page" on this screen.</em>' );
		expect( guidedTours.getTourStepById( 's1' ) ).toMatchObject( { centered: true, clickBeforeNext: false } );

		// Act: Next on the missing step clicks nothing and moves on.
		driverConfig.onNextClick( null, driverConfig.steps[ 1 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert.
		expect( drivers[ 0 ].moveNext ).toHaveBeenCalledTimes( 2 );
		expect( drivers[ 0 ].destroy ).not.toHaveBeenCalled();
	} );

	it( 'does not pause for an open menu or popover', async () => {
		// Arrange.
		start( createTour( { intro: undefined } ) );

		// Act: a menu (MUI popover) opens, as after a right-click or a walk of the path.
		const menu = document.createElement( 'div' );
		menu.className = 'MuiPopover-root MuiModal-root';
		menu.innerHTML = '<div role="presentation"><ul role="menu"><li role="menuitem">Page</li></ul></div>';
		document.body.appendChild( menu );
		await flush();
		await flush();

		// Assert.
		expect( document.body.classList.contains( 'elementor-guided-tour-paused' ) ).toBe( false );
		menu.remove();
	} );

	it( 'hides the tour while an editor dialog is open and brings it back when it closes', async () => {
		// Arrange.
		start( createTour( { intro: undefined } ) );
		const waitForObserver = async () => {
			await flush();
			await flush();
		};

		// Act: a dialog opens.
		const dialog = document.createElement( 'div' );
		dialog.setAttribute( 'role', 'dialog' );
		dialog.textContent = 'You have unsaved changes';
		document.body.appendChild( dialog );
		await waitForObserver();

		// Assert.
		expect( document.body.classList.contains( 'elementor-guided-tour-paused' ) ).toBe( true );

		// Act: it closes.
		dialog.remove();
		await waitForObserver();

		// Assert.
		expect( document.body.classList.contains( 'elementor-guided-tour-paused' ) ).toBe( false );
	} );

	it( 'moves without clicking when the step has no clickBeforeNext', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		const onClick = jest.fn();
		document.getElementById( 'loop' ).addEventListener( 'click', onClick );

		// Act.
		driverConfig.onPrevClick( null, driverConfig.steps[ 1 ], { driver: drivers[ 0 ] } );
		await guidedTours.pendingAction;

		// Assert.
		expect( onClick ).not.toHaveBeenCalled();
		expect( drivers[ 0 ].movePrevious ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'completes on done without a completion modal or restore', async () => {
		// Arrange.
		const { guidedTours } = start( createTour( { intro: undefined } ) );
		drivers[ 0 ].getActiveStep = () => driverConfig.steps[ 1 ];

		// Act.
		driverConfig.onDoneClick();
		await flush();

		// Assert.
		expect( drivers[ 0 ].destroy ).toHaveBeenCalled();
		expect( request ).not.toHaveBeenCalled();
		expect( guidedTours.panelSnapshot ).toBeNull();
	} );

	it( 'refuses tours without resolvable steps or outside the editor', () => {
		expect( start( createTour( { steps: [], intro: undefined } ) ).started ).toBe( false );
		expect( start( createTour( { steps: [ { id: 'x', title: 'x', description: 'x' } ], intro: undefined } ) ).started ).toBe( false );

		const admin = new GuidedTours( { ...CONFIG, context: 'admin' }, driverFactory, request );
		admin.init();
		expect( admin.startGeneratedTour( createTour() ) ).toBe( false );
	} );
} );

describe( 'clickStepTarget', () => {
	beforeEach( () => {
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside><main id="elementor-preview"><button id="canvas">Canvas</button></main>';
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => setTimeout( callback, 0 ) );
	} );

	afterEach( () => jest.restoreAllMocks() );

	it( 'clicks editor chrome only', async () => {
		const onClick = jest.fn();
		document.getElementById( 'loop' ).addEventListener( 'click', onClick );
		document.getElementById( 'canvas' ).addEventListener( 'click', onClick );

		expect( await clickStepTarget( document.getElementById( 'loop' ) ) ).toBe( true );
		expect( await clickStepTarget( document.getElementById( 'canvas' ) ) ).toBe( false );
		expect( await clickStepTarget( null ) ).toBe( false );
		expect( await clickStepTarget( document.createElement( 'button' ) ) ).toBe( false );
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'never clicks Publish, Update, Delete, Discard or Trash for the user', async () => {
		document.body.innerHTML = '<aside id="elementor-panel"><button id="publish">Publish</button><button id="update" aria-label="Update post">\u2713</button><button id="menu">Delete menu</button><button id="loop">Loop</button></aside>';
		const onClick = jest.fn();
		document.querySelectorAll( 'button' ).forEach( ( button ) => button.addEventListener( 'click', onClick ) );

		expect( await clickStepTarget( document.getElementById( 'publish' ) ) ).toBe( false );
		expect( await clickStepTarget( document.getElementById( 'update' ) ) ).toBe( false );
		expect( await clickStepTarget( document.getElementById( 'menu' ) ) ).toBe( false );
		expect( await clickStepTarget( document.getElementById( 'loop' ) ) ).toBe( true );
		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( isDestructiveControl( document.getElementById( 'publish' ) ) ).toBe( true );
		expect( isDestructiveControl( document.getElementById( 'loop' ) ) ).toBe( false );
	} );

	it( 'tells preview elements from chrome', () => {
		expect( isEditorChromeElement( document.getElementById( 'loop' ) ) ).toBe( true );
		expect( isEditorChromeElement( document.getElementById( 'canvas' ) ) ).toBe( false );
	} );
} );

describe( 'saved tours', () => {
	const SPEC = {
		title: 'Loop',
		intro: 'Hi',
		steps: [ { target: 'panel:Loop#0', title: 'Insert', text: 'Adds.', clickBeforeNext: true } ],
	};

	let driverFactory;
	let request;
	let popover;

	const jsonResponse = ( payload ) => ( { json: () => Promise.resolve( payload ) } );

	beforeEach( () => {
		popover = { footer: document.createElement( 'div' ), progress: { textContent: '' }, nextButton: { textContent: '' } };
		driverFactory = jest.fn( ( config ) => ( {
			config,
			destroy: jest.fn(),
			drive: jest.fn(),
			getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
			getState: jest.fn( ( key ) => ( 'popover' === key ? popover : undefined ) ),
			highlight: jest.fn(),
			isActive: jest.fn( () => true ),
			moveNext: jest.fn(),
			movePrevious: jest.fn(),
		} ) );
		request = jest.fn().mockResolvedValue( jsonResponse( { success: true } ) );
		document.body.innerHTML = '<aside id="elementor-panel"><button id="loop">Loop</button></aside>';
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockReturnValue( { width: 10, height: 10 } );
		window.elementorV2 = { editorGuidedTours: { resolveTarget: ( target ) => ( 'panel:Loop#0' === target ? { element: document.getElementById( 'loop' ) } : null ) } };
	} );

	afterEach( () => {
		jest.restoreAllMocks();
		delete window.elementorV2;
	} );

	const createConfig = ( savedTours = [] ) => ( {
		...CONFIG,
		ajax: { ...CONFIG.ajax, saveAction: 'save', deleteAction: 'delete' },
		i18n: { ...CONFIG.i18n, saveTour: 'Save tour', tourSaved: 'Saved' },
		savedTours,
	} );

	const startGenerated = ( guidedTours, id = 'generated-9' ) => guidedTours.startGeneratedTour( {
		id,
		title: SPEC.title,
		intro: SPEC.intro,
		spec: SPEC,
		steps: [ { id: 's0', title: 'Insert', description: 'Adds.', resolveTarget: () => document.getElementById( 'loop' ) } ],
	} );

	it( 'saves the last generated tour and announces the change', async () => {
		// Arrange.
		const saved = { id: 'generated-9', ...SPEC };
		request.mockResolvedValue( jsonResponse( { success: true, data: { tour: saved } } ) );
		const guidedTours = new GuidedTours( createConfig(), driverFactory, request );
		guidedTours.init();
		startGenerated( guidedTours );
		const listener = jest.fn();
		window.addEventListener( 'elementor/guided-tours/saved-tours-changed', listener );

		// Act.
		const result = await guidedTours.saveGeneratedTour( 'My loop tour' );
		window.removeEventListener( 'elementor/guided-tours/saved-tours-changed', listener );

		// Assert.
		const body = request.mock.calls[ 0 ][ 1 ].body;
		expect( body.get( 'action' ) ).toBe( 'save' );
		expect( JSON.parse( body.get( 'tour' ) ) ).toMatchObject( { id: 'generated-9', title: 'My loop tour', steps: SPEC.steps } );
		expect( result ).toEqual( saved );
		expect( guidedTours.getSavedTours() ).toEqual( [ saved ] );
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'resolves null when nothing was generated', async () => {
		const guidedTours = new GuidedTours( createConfig(), driverFactory, request );

		expect( await guidedTours.saveGeneratedTour() ).toBeNull();
		expect( request ).not.toHaveBeenCalled();
	} );

	it( 'deletes a saved tour', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( createConfig( [ { id: 'generated-1', ...SPEC } ] ), driverFactory, request );

		// Act.
		const deleted = await guidedTours.deleteSavedTour( 'generated-1' );

		// Assert.
		expect( deleted ).toBe( true );
		expect( request.mock.calls[ 0 ][ 1 ].body.get( 'tourId' ) ).toBe( 'generated-1' );
		expect( guidedTours.getSavedTours() ).toEqual( [] );
		expect( await guidedTours.deleteSavedTour( 'unknown' ) ).toBe( false );
	} );

	it( 'replays a saved tour from the start event, resolving targets by label', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( createConfig( [ { id: 'generated-1', ...SPEC } ] ), driverFactory, request );
		guidedTours.init();

		// Act.
		window.dispatchEvent( new CustomEvent( 'elementor/guided-tours/start', { detail: { tourId: 'generated-1' } } ) );
		await flush();

		// Assert.
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		expect( driverConfig.steps.map( ( step ) => step.data.id ) ).toEqual( [ 'generated-1-intro', 'generated-1-step-0' ] );
		expect( driverConfig.steps[ 1 ].element() ).toBe( document.getElementById( 'loop' ) );
		expect( guidedTours.getTourStepById( 'generated-1-step-0' ).clickBeforeNext ).toBe( true );
	} );
} );

describe( 'generated tour UX', () => {
	let driverFactory;
	let popover;

	beforeEach( () => {
		popover = { wrapper: document.createElement( 'div' ), progress: { textContent: '' }, nextButton: { textContent: '' } };
		driverFactory = jest.fn( ( config ) => ( {
			config,
			destroy: jest.fn(),
			drive: jest.fn(),
			getConfig: jest.fn( ( key ) => ( 'steps' === key ? config.steps : undefined ) ),
			getState: jest.fn( ( key ) => ( 'popover' === key ? popover : undefined ) ),
			highlight: jest.fn(),
			isActive: jest.fn( () => true ),
			moveNext: jest.fn(),
			movePrevious: jest.fn(),
			moveTo: jest.fn(),
		} ) );
		document.body.innerHTML = [
			'<aside id="elementor-panel"><button id="loop">Loop</button><div id="typography" role="button" aria-expanded="true">Typography</div></aside>',
			'<main id="elementor-preview"></main>',
		].join( '' );
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function() {
			return 'elementor-preview' === this.id
				? { width: 800, height: 600, left: 320, top: 48, right: 1120 }
				: { width: 10, height: 10, left: 0, top: 0 };
		} );
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback ) => setTimeout( callback, 0 ) );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	const config = { ...CONFIG, i18n: { ...CONFIG.i18n, startTour: 'Start tour', dismiss: 'Dismiss' } };

	const tour = ( steps ) => ( {
		id: 'generated-2',
		title: 'Typography',
		intro: 'Hi.',
		steps: steps ?? [
			{ id: 's0', title: 'Open', description: 'Opens.', clickBeforeNext: true, resolveTarget: () => document.getElementById( 'typography' ) },
			{ id: 's1', title: 'Font', description: 'Font.', resolveTarget: () => document.getElementById( 'loop' ) },
		],
	} );

	it( 'offers the tour in the Start tour invitation pinned to the canvas and starts it from there', () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();

		// Act.
		const offered = guidedTours.offerGeneratedTour( tour() );

		// Assert.
		expect( offered ).toBe( true );
		expect( driverFactory ).toHaveBeenCalledTimes( 1 );
		const invitation = driverFactory.mock.results[ 0 ].value;
		expect( invitation.config.popoverClass ).toContain( 'elementor-guided-tour--invitation' );
		expect( invitation.highlight ).toHaveBeenCalledTimes( 1 );
		const highlighted = invitation.highlight.mock.calls[ 0 ][ 0 ];
		expect( highlighted.element ).toBeUndefined();
		expect( highlighted.popover ).toMatchObject( { title: 'Typography', description: 'Hi.', nextBtnText: 'Start tour', prevBtnText: 'Dismiss' } );
		expect( guidedTours.getLastGeneratedTour() ).toBeNull();

		// Act: driver renders the popover.
		invitation.config.onPopoverRender( popover );

		// Assert.
		expect( popover.wrapper.classList.contains( 'elementor-guided-tour--intro' ) ).toBe( true );
		expect( popover.wrapper.style.getPropertyValue( '--e-tour-canvas-left' ) ).toBe( '336px' );
		expect( popover.wrapper.style.getPropertyValue( '--e-tour-canvas-top' ) ).toBe( '64px' );

		// Act: Start tour.
		invitation.config.onNextClick();

		// Assert: the tour starts on its first target; the invitation already showed the intro.
		expect( invitation.destroy ).toHaveBeenCalled();
		expect( driverFactory ).toHaveBeenCalledTimes( 2 );
		expect( driverFactory.mock.calls[ 1 ][ 0 ].steps.map( ( step ) => step.data.id ) ).toEqual( [ 's0', 's1' ] );
		expect( guidedTours.getOfferedTour() ).toBeNull();
	} );

	it( 'dismisses an offered tour and replaces an earlier offer', () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();

		// Act.
		guidedTours.offerGeneratedTour( tour() );
		guidedTours.offerGeneratedTour( { ...tour(), id: 'generated-3' } );

		// Assert.
		const [ first, second ] = driverFactory.mock.results.map( ( result ) => result.value );
		expect( first.destroy ).toHaveBeenCalled();
		expect( guidedTours.getOfferedTour().id ).toBe( 'generated-3' );

		// Act: Dismiss.
		second.config.onPrevClick();
		second.config.onDestroyed();

		// Assert.
		expect( second.destroy ).toHaveBeenCalled();
		expect( guidedTours.getOfferedTour() ).toBeNull();
		expect( driverFactory ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'lights an open section together with its body', () => {
		// Arrange.
		document.body.innerHTML = [
			'<aside id="elementor-panel"><div id="list">',
			'<div id="background" role="button" aria-controls="background-body">Background</div>',
			'<div id="background-body"><label>Color</label></div>',
			'<div id="border" role="button" aria-controls="border-body">Border</div>',
			'</div></aside><main id="elementor-preview"></main>',
		].join( '' );
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( tour( [
			{ id: 's0', title: 'Background', description: 'B.', resolveTarget: () => document.getElementById( 'background' ), resolveClickTarget: () => document.getElementById( 'background' ) },
			{ id: 's1', title: 'Border', description: 'B.', resolveTarget: () => document.getElementById( 'border' ), resolveClickTarget: () => document.getElementById( 'border' ) },
		] ) );

		// Act.
		const steps = driverFactory.mock.calls[ 0 ][ 0 ].steps;
		const open = steps[ 1 ].element();
		const closed = steps[ 2 ].element();

		// Assert.
		expect( open.classList.contains( 'elementor-guided-tour-target' ) ).toBe( true );
		expect( closed ).toBe( document.getElementById( 'border' ) );
	} );

	it( 'opens a tab or section as soon as its step appears and does not click it again on Next', async () => {
		// Arrange.
		document.body.innerHTML = [
			'<aside id="elementor-panel">',
			'<button id="style" role="tab" aria-selected="false" aria-controls="style-panel">Style</button>',
			'<div id="style-panel" style="display:none"></div>',
			'<div id="background" role="button" aria-controls="background-body">Background</div>',
			'<div id="background-body" style="display:none"><label>Color</label></div>',
			'<button id="insert">Button</button>',
			'</aside><main id="elementor-preview"></main>',
		].join( '' );
		const clicks = jest.fn();
		document.getElementById( 'style' ).addEventListener( 'click', ( event ) => {
			clicks( 'style' );
			event.currentTarget.setAttribute( 'aria-selected', 'true' );
			document.getElementById( 'style-panel' ).style.display = 'block';
		} );
		document.getElementById( 'background' ).addEventListener( 'click', () => {
			clicks( 'background' );
			document.getElementById( 'background-body' ).style.display = 'block';
		} );
		document.getElementById( 'insert' ).addEventListener( 'click', () => clicks( 'insert' ) );
		jest.spyOn( Element.prototype, 'getBoundingClientRect' ).mockImplementation( function() {
			return 'none' === this.style?.display ? { width: 0, height: 0 } : { width: 10, height: 10, left: 0, top: 0 };
		} );
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		const byId = ( id ) => document.getElementById( id );
		guidedTours.startGeneratedTour( tour( [
			{ id: 's0', title: 'Style', description: 'S.', clickBeforeNext: true, resolveTarget: () => byId( 'style' ), resolveClickTarget: () => byId( 'style' ) },
			{ id: 's1', title: 'Background', description: 'B.', clickBeforeNext: true, resolveTarget: () => byId( 'background' ), resolveClickTarget: () => byId( 'background' ) },
			{ id: 's2', title: 'Insert', description: 'I.', clickBeforeNext: true, resolveTarget: () => byId( 'insert' ), resolveClickTarget: () => byId( 'insert' ) },
			{ id: 's3', title: 'End', description: 'E.', resolveTarget: () => byId( 'insert' ) },
		] ) );
		const driver = driverFactory.mock.results[ 0 ].value;
		const steps = driver.config.steps;
		driver.getActiveIndex = jest.fn( () => 1 );
		driver.getActiveStep = jest.fn( () => steps[ 1 ] );

		// Act: the tab step appears.
		steps[ 1 ].element();
		driver.config.onHighlighted( byId( 'style' ), steps[ 1 ] );
		await flush();
		await flush();

		// Assert: opened on arrival and re-highlighted; the box covers the tab and its panel even though driver.js has
		// replaced the tab's aria-controls meanwhile.
		expect( clicks ).toHaveBeenCalledWith( 'style' );
		expect( driver.moveTo ).toHaveBeenCalledWith( 1 );
		byId( 'style' ).setAttribute( 'aria-controls', 'driver-popover-content' );
		expect( steps[ 1 ].element().classList.contains( 'elementor-guided-tour-target' ) ).toBe( true );

		// Act: Next on the tab step.
		clicks.mockClear();
		driver.config.onNextClick( null, steps[ 1 ], {} );
		await flush();
		await flush();

		// Assert: not clicked again.
		expect( clicks ).not.toHaveBeenCalled();

		// Act: the section step appears, then the insert step appears.
		driver.getActiveIndex = jest.fn( () => 2 );
		driver.getActiveStep = jest.fn( () => steps[ 2 ] );
		steps[ 2 ].element();
		driver.config.onHighlighted( byId( 'background' ), steps[ 2 ] );
		await flush();
		await flush();
		driver.getActiveStep = jest.fn( () => steps[ 3 ] );
		steps[ 3 ].element();
		driver.config.onHighlighted( byId( 'insert' ), steps[ 3 ] );
		await flush();

		// Assert: the section opened on arrival (and is now lit with its body), the insert button waits for Next.
		expect( clicks.mock.calls.map( ( call ) => call[ 0 ] ) ).toEqual( [ 'background' ] );
		expect( steps[ 2 ].element().classList.contains( 'elementor-guided-tour-target' ) ).toBe( true );
		clicks.mockClear();
		driver.config.onNextClick( null, steps[ 3 ], {} );
		await flush();
		await flush();
		expect( clicks ).toHaveBeenCalledWith( 'insert' );
	} );

	it( 're-highlights a step whose node was replaced by a re-render', () => {
		// Arrange.
		jest.useFakeTimers();
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( tour() );
		const driver = driverFactory.mock.results[ 0 ].value;
		const step = driver.config.steps[ 1 ];
		const stale = document.getElementById( 'typography' );
		stale.replaceWith( Object.assign( stale.cloneNode( true ), { id: 'typography' } ) );
		driver.getActiveStep = jest.fn( () => step );
		driver.getActiveElement = jest.fn( () => stale );
		driver.getActiveIndex = jest.fn( () => 1 );

		// Act.
		driver.config.onHighlighted( stale, step );
		jest.advanceTimersByTime( 200 );

		// Assert.
		expect( driver.moveTo ).toHaveBeenCalledWith( 1 );

		// Act: a node that is still on screen is left alone.
		driver.moveTo.mockClear();
		driver.getActiveElement = jest.fn( () => document.getElementById( 'typography' ) );
		driver.config.onHighlighted( null, step );
		jest.advanceTimersByTime( 2000 );

		// Assert.
		expect( driver.moveTo ).not.toHaveBeenCalled();

		// Act: the step now resolves to a different box than the one lit (a popover finished animating open).
		driver.getActiveElement = jest.fn( () => document.getElementById( 'typography' ).parentElement );
		driver.config.onHighlighted( null, step );
		jest.advanceTimersByTime( 200 );

		// Assert.
		expect( driver.moveTo ).toHaveBeenCalledWith( 1 );
		driver.moveTo.mockClear();
		driver.getActiveElement = jest.fn( () => document.getElementById( 'typography' ) );

		// Act: the same node grows (a section finished expanding).
		driver.refresh = jest.fn();
		const node = document.getElementById( 'typography' );
		node.getBoundingClientRect = jest.fn()
			.mockReturnValueOnce( { left: 0, top: 0, width: 10, height: 10 } )
			.mockReturnValue( { left: 0, top: 0, width: 10, height: 200 } );
		driver.config.onHighlighted( node, step );
		jest.advanceTimersByTime( 200 );

		// Assert.
		expect( driver.refresh ).toHaveBeenCalled();
		expect( driver.moveTo ).not.toHaveBeenCalled();
		jest.useRealTimers();
	} );

	it( 'pins the intro popover to the canvas corner and leaves other steps alone', () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( tour() );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];

		// Act.
		driverConfig.onPopoverRender( popover, { state: { activeStep: driverConfig.steps[ 0 ] } } );

		// Assert.
		expect( popover.wrapper.classList.contains( 'elementor-guided-tour--intro' ) ).toBe( true );
		expect( popover.wrapper.style.getPropertyValue( '--e-tour-canvas-top' ) ).toBe( '64px' );
		expect( popover.wrapper.querySelector( '.elementor-guided-tour__save' ) ).toBeNull();

		// Act.
		driverConfig.onPopoverRender( popover, { state: { activeStep: driverConfig.steps[ 1 ] } } );

		// Assert.
		expect( popover.wrapper.classList.contains( 'elementor-guided-tour--intro' ) ).toBe( false );
		expect( driverConfig.stagePadding ).toBe( 4 );
	} );

	it( 'does not click a section that is already open', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( { ...tour(), intro: undefined } );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		const driver = driverFactory.mock.results[ 0 ].value;
		const onClick = jest.fn();
		document.getElementById( 'typography' ).addEventListener( 'click', onClick );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( onClick ).not.toHaveBeenCalled();
		expect( driver.moveNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'still clicks a control that driver.js marked as expanded by highlighting it', async () => {
		// Arrange.
		const button = document.getElementById( 'loop' );
		button.setAttribute( 'aria-expanded', 'true' );
		button.setAttribute( 'aria-controls', 'driver-popover-content' );
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( { ...tour(), intro: undefined, steps: [
			{ id: 's0', title: 'Add', description: 'A.', clickBeforeNext: true, resolveTarget: () => button },
			{ id: 's1', title: 'Font', description: 'Font.', resolveTarget: () => document.getElementById( 'typography' ) },
		] } );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		const driver = driverFactory.mock.results[ 0 ].value;
		const onClick = jest.fn();
		button.addEventListener( 'click', onClick );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.pendingAction;

		// Assert.
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'clicks the control, not the highlighted row, when both are given', async () => {
		// Arrange.
		document.getElementById( 'typography' ).setAttribute( 'aria-expanded', 'false' );
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( { ...tour(), intro: undefined, steps: [
			{
				id: 's0',
				title: 'Open',
				description: 'Opens.',
				clickBeforeNext: true,
				resolveTarget: () => document.getElementById( 'elementor-panel' ),
				resolveClickTarget: () => document.getElementById( 'typography' ),
			},
			{ id: 's1', title: 'Font', description: 'Font.', resolveTarget: () => document.getElementById( 'loop' ) },
		] } );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		const driver = driverFactory.mock.results[ 0 ].value;
		const onClick = jest.fn();
		document.getElementById( 'typography' ).addEventListener( 'click', onClick );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.pendingAction;

		// Assert.
		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( driver.moveNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'opens the context menu of a rightClickBeforeNext step instead of clicking it', async () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( { ...tour(), intro: undefined, steps: [
			{ id: 's0', title: 'Container', description: 'C.', rightClickBeforeNext: true, resolveTarget: () => document.getElementById( 'loop' ) },
			{ id: 's1', title: 'Create', description: 'Cr.', resolveTarget: () => document.getElementById( 'create' ) },
		] } );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		const driver = driverFactory.mock.results[ 0 ].value;
		const onClick = jest.fn();
		const onContextMenu = jest.fn( ( event ) => {
			event.preventDefault();
			document.getElementById( 'elementor-panel' ).insertAdjacentHTML( 'beforeend', '<div id="create">Create component</div>' );
		} );
		document.getElementById( 'loop' ).addEventListener( 'click', onClick );
		document.getElementById( 'loop' ).addEventListener( 'contextmenu', onContextMenu );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( onClick ).not.toHaveBeenCalled();
		expect( onContextMenu ).toHaveBeenCalledTimes( 1 );
		expect( onContextMenu.mock.calls[ 0 ][ 0 ].button ).toBe( 2 );
		expect( driver.moveNext ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'hands generated text to driver.js escaped, never as markup', () => {
		// Arrange.
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();

		// Act.
		guidedTours.startGeneratedTour( { ...tour(), intro: 'Hi <b>there</b>', steps: [
			{ id: 's0', title: '<img src=x onerror=alert(1)>', description: 'a & b', resolveTarget: () => document.getElementById( 'loop' ) },
		] } );
		const steps = driverFactory.mock.calls[ 0 ][ 0 ].steps;

		// Assert.
		expect( steps[ 0 ].popover.description ).toBe( 'Hi &lt;b&gt;there&lt;/b&gt;' );
		expect( steps[ 1 ].popover.title ).toBe( '&lt;img src=x onerror=alert(1)&gt;' );
		expect( steps[ 1 ].popover.description ).toBe( 'a &amp; b' );
	} );

	it( 'pauses while an editor dialog blocks the next target and resumes when it closes', async () => {
		// Arrange.
		document.getElementById( 'typography' ).setAttribute( 'aria-expanded', 'false' );
		const guidedTours = new GuidedTours( config, driverFactory, jest.fn() );
		guidedTours.init();
		guidedTours.startGeneratedTour( { ...tour(), intro: undefined, steps: [
			{ id: 's0', title: 'Open', description: 'Opens.', clickBeforeNext: true, resolveTarget: () => document.getElementById( 'typography' ) },
			{ id: 's1', title: 'Manager', description: 'M.', resolveTarget: () => document.getElementById( 'manager' ) },
		] } );
		const driverConfig = driverFactory.mock.calls[ 0 ][ 0 ];
		const driver = driverFactory.mock.results[ 0 ].value;
		document.getElementById( 'typography' ).addEventListener( 'click', () => {
			document.body.insertAdjacentHTML( 'beforeend', '<div id="dialog" role="dialog">Unsaved changes</div>' );
		} );

		// Act.
		driverConfig.onNextClick( null, driverConfig.steps[ 0 ], { driver } );
		await new Promise( ( resolve ) => setTimeout( resolve, 3100 ) );

		// Assert.
		expect( document.body.classList.contains( 'elementor-guided-tour-paused' ) ).toBe( true );
		expect( driver.moveNext ).not.toHaveBeenCalled();

		// Act.
		document.getElementById( 'dialog' ).remove();
		document.getElementById( 'elementor-panel' ).insertAdjacentHTML( 'beforeend', '<button id="manager">Manager</button>' );
		await guidedTours.pendingAction;
		await flush();

		// Assert.
		expect( document.body.classList.contains( 'elementor-guided-tour-paused' ) ).toBe( false );
		expect( driver.moveNext ).toHaveBeenCalledTimes( 1 );
	}, 10000 );
} );
